# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""HubSpot connections, imports and stored contacts in the GTM store.

The key itself is never here: a connection holds only its reference in the
desktop secret store (ADR 0008).
"""

from __future__ import annotations

import json
import sqlite3
import uuid
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.gtm import search_index
from app.gtm.store import GtmStore

ImportState = Literal[
    "running",
    "finished",
    "company_limit",
    "contact_limit",
    "rate_limited",
    "cancelled",
    "key_rejected",
    "failed",
    "interrupted",
]


class ImportRunningError(RuntimeError):
    """An import is already running in the Space."""


class ImportNotFoundError(LookupError):
    pass


class HubSpotConnection(BaseModel):
    space_id: str
    secret_ref: str
    account_scope_digest: str
    updated_at: datetime


class SkippedCompany(BaseModel):
    hubspot_id: str
    name: str
    reason: Literal["empty", "not_domain", "ip_or_localhost"]
    value: str | None = None


class HubSpotImport(BaseModel):
    id: str
    space_id: str
    started_by: str
    started_at: datetime
    ended_at: datetime | None = None
    state: ImportState
    companies_read: int = 0
    added: int = 0
    existing: int = 0
    contacts: int = 0
    skipped: list[SkippedCompany] = Field(default_factory=list)
    over_100: int = Field(
        default=0, description="Companies with more than 100 contacts."
    )
    reason: str | None = None


class StoredContact(BaseModel):
    id: str
    domain: str
    hubspot_id: str
    name: str
    title: str | None = None
    email: str | None = None
    import_id: str
    imported_at: datetime


class NewContact(BaseModel):
    hubspot_id: str
    name: str
    title: str | None = None
    email: str | None = None


def _now() -> str:
    return datetime.now(UTC).isoformat()


class HubSpotStore:
    def __init__(self, store: GtmStore) -> None:
        self._store = store

    def _write(self):
        return _Transaction(self._store)

    # -- connection ----------------------------------------------------
    def get_connection(self, space_id: str) -> HubSpotConnection | None:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT * FROM gtm_hubspot_connections WHERE space_id=?",
                (space_id,),
            ).fetchone()
        return HubSpotConnection(**dict(row)) if row is not None else None

    def save_connection(
        self, space_id: str, secret_ref: str, digest: str
    ) -> tuple[HubSpotConnection, str | None]:
        """Replace the Space's connection. Returns it and the secret
        reference it replaced, which the app deletes."""
        now = _now()
        with self._write() as db:
            old = db.execute(
                "SELECT secret_ref FROM gtm_hubspot_connections"
                " WHERE space_id=?",
                (space_id,),
            ).fetchone()
            db.execute(
                "INSERT OR REPLACE INTO gtm_hubspot_connections"
                "(space_id, secret_ref, account_scope_digest, updated_at)"
                " VALUES (?,?,?,?)",
                (space_id, secret_ref, digest, now),
            )
        replaced = old["secret_ref"] if old is not None else None
        return (
            HubSpotConnection(
                space_id=space_id,
                secret_ref=secret_ref,
                account_scope_digest=digest,
                updated_at=datetime.fromisoformat(now),
            ),
            replaced if replaced != secret_ref else None,
        )

    def delete_connection(self, space_id: str) -> HubSpotConnection | None:
        """Delete the connection; returns it so the app deletes the key."""
        with self._write() as db:
            row = db.execute(
                "SELECT * FROM gtm_hubspot_connections WHERE space_id=?",
                (space_id,),
            ).fetchone()
            db.execute(
                "DELETE FROM gtm_hubspot_connections WHERE space_id=?",
                (space_id,),
            )
        return HubSpotConnection(**dict(row)) if row is not None else None

    # -- imports -------------------------------------------------------
    @staticmethod
    def _import_from_row(row: sqlite3.Row) -> HubSpotImport:
        data = dict(row)
        skipped = json.loads(data.pop("skipped_json"))
        return HubSpotImport(**data, skipped=skipped)

    def start_import(self, space_id: str, started_by: str) -> HubSpotImport:
        """Record a running import. Raises ImportRunningError when the Space
        has one."""
        import_id = uuid.uuid4().hex[:12]
        try:
            with self._write() as db:
                db.execute(
                    "INSERT INTO gtm_hubspot_imports"
                    "(id, space_id, started_by, started_at, state)"
                    " VALUES (?,?,?,?,'running')",
                    (import_id, space_id, started_by, _now()),
                )
        except sqlite3.IntegrityError as error:
            raise ImportRunningError(space_id) from error
        return self.get_import(import_id)

    def get_import(self, import_id: str) -> HubSpotImport:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT * FROM gtm_hubspot_imports WHERE id=?", (import_id,)
            ).fetchone()
        if row is None:
            raise ImportNotFoundError(import_id)
        return self._import_from_row(row)

    def last_import(self, space_id: str) -> HubSpotImport | None:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT * FROM gtm_hubspot_imports WHERE space_id=?"
                " ORDER BY started_at DESC LIMIT 1",
                (space_id,),
            ).fetchone()
        return self._import_from_row(row) if row is not None else None

    def save_progress(self, record: HubSpotImport) -> None:
        """Write the running import's counts."""
        with self._write() as db:
            db.execute(
                "UPDATE gtm_hubspot_imports SET companies_read=?, added=?,"
                " existing=?, contacts=?, skipped_json=?, over_100=?"
                " WHERE id=?",
                (
                    record.companies_read,
                    record.added,
                    record.existing,
                    record.contacts,
                    json.dumps([s.model_dump() for s in record.skipped]),
                    record.over_100,
                    record.id,
                ),
            )

    def finish_import(
        self, record: HubSpotImport, state: ImportState, reason: str | None
    ) -> HubSpotImport:
        record.state = state
        record.reason = reason
        self.save_progress(record)
        with self._write() as db:
            db.execute(
                "UPDATE gtm_hubspot_imports SET state=?, reason=?, ended_at=?"
                " WHERE id=? AND state='running'",
                (state, reason, _now(), record.id),
            )
        return self.get_import(record.id)

    def interrupt_running(self) -> int:
        """Imports still running when the Brain starts were cut off."""
        with self._write() as db:
            return db.execute(
                "UPDATE gtm_hubspot_imports SET state='interrupted',"
                " reason='interrupted by a Brain restart', ended_at=?"
                " WHERE state='running'",
                (_now(),),
            ).rowcount

    # -- accounts and contacts ----------------------------------------
    def add_accounts(
        self, space_id: str, import_id: str, domains: Sequence[str]
    ) -> tuple[int, int]:
        """Add each domain the Space doesn't have, imported or researched,
        as a HubSpot account. Returns how many were added and how many
        were already there."""
        added = 0
        now = _now()
        with self._write() as db:
            researched = self._store._run_domains(db, space_id)
            for domain in domains:
                if domain in researched:
                    continue
                inserted = db.execute(
                    "INSERT OR IGNORE INTO accounts"
                    "(id, space_id, domain, import_id, created_at, source)"
                    " VALUES (?,?,?,?,?,'hubspot')",
                    (uuid.uuid4().hex[:12], space_id, domain, import_id, now),
                ).rowcount
                if inserted:
                    search_index.refresh_account(db, space_id, domain)
                added += inserted
        return added, len(domains) - added

    def save_names(self, space_id: str, names: dict[str, str]) -> None:
        """Store each domain's HubSpot company name, whichever import added
        the account and whether or not it was researched (L-13). A name
        that didn't change isn't written again."""
        now = _now()
        with self._write() as db:
            for domain, name in names.items():
                changed = db.execute(
                    "INSERT INTO gtm_account_names(space_id, domain, name,"
                    " updated_at) VALUES (?,?,?,?) ON CONFLICT(space_id, domain)"
                    " DO UPDATE SET name=excluded.name,"
                    " updated_at=excluded.updated_at"
                    " WHERE gtm_account_names.name <> excluded.name",
                    (space_id, domain, name, now),
                ).rowcount
                if changed:
                    search_index.refresh_account(db, space_id, domain)

    def write_contacts(
        self,
        space_id: str,
        import_id: str,
        contacts: dict[str, list[NewContact]],
    ) -> int:
        """Store contacts by domain. A domain's contacts from earlier imports
        are deleted the first time this import writes it; later writes in the
        same import only add (ADR 0008). A contact this import already stored
        for the domain, through another company with the same domain, isn't
        stored again. A domain that is no longer an account in the Space
        (removed while the import ran) is skipped. Returns how many were
        stored."""
        now = _now()
        stored = 0
        with self._write() as db:
            researched = self._store._run_domains(db, space_id)
            for domain, new in contacts.items():
                listed = db.execute(
                    "SELECT 1 FROM accounts WHERE space_id=? AND domain=?",
                    (space_id, domain),
                ).fetchone()
                if listed is None and domain not in researched:
                    continue
                db.execute(
                    "DELETE FROM gtm_contacts WHERE space_id=? AND domain=?"
                    " AND import_id<>?",
                    (space_id, domain, import_id),
                )
                seen = {
                    row[0]
                    for row in db.execute(
                        "SELECT hubspot_id FROM gtm_contacts"
                        " WHERE space_id=? AND domain=? AND import_id=?",
                        (space_id, domain, import_id),
                    )
                }
                for contact in new:
                    if contact.hubspot_id in seen:
                        continue
                    seen.add(contact.hubspot_id)
                    db.execute(
                        "INSERT INTO gtm_contacts(id, space_id, domain,"
                        " hubspot_id, name, title, email, import_id,"
                        " imported_at) VALUES (?,?,?,?,?,?,?,?,?)",
                        (
                            uuid.uuid4().hex[:12],
                            space_id,
                            domain,
                            contact.hubspot_id,
                            contact.name,
                            contact.title,
                            contact.email,
                            import_id,
                            now,
                        ),
                    )
                    stored += 1
        return stored

    def list_contacts(self, space_id: str, domain: str) -> list[StoredContact]:
        with self._store._connect() as db:
            rows = db.execute(
                "SELECT * FROM gtm_contacts WHERE space_id=? AND domain=?"
                " ORDER BY name, id",
                (space_id, domain),
            ).fetchall()
        return [
            StoredContact(
                **{key: row[key] for key in row.keys() if key != "space_id"}
            )
            for row in rows
        ]

    def delete_contacts(self, space_id: str, domain: str) -> int:
        """Delete an account's contacts. Raises ImportRunningError while an
        import runs in the Space, so it can't write them back."""
        with self._write() as db:
            running = db.execute(
                "SELECT 1 FROM gtm_hubspot_imports"
                " WHERE space_id=? AND state='running'",
                (space_id,),
            ).fetchone()
            if running is not None:
                raise ImportRunningError(space_id)
            # A campaign run waiting to write to one of them won't (H-16).
            db.execute(
                "UPDATE gtm_campaign_run_accounts SET state='no_match',"
                " contact_json=NULL WHERE domain=? AND state='waiting'"
                " AND campaign_run_id IN"
                " (SELECT id FROM gtm_campaign_runs WHERE space_id=?)",
                (domain, space_id),
            )
            return db.execute(
                "DELETE FROM gtm_contacts WHERE space_id=? AND domain=?",
                (space_id, domain),
            ).rowcount


class _Transaction:
    """``BEGIN IMMEDIATE`` ... ``COMMIT``, rolled back on any error."""

    def __init__(self, store: GtmStore) -> None:
        self._context = store._connect()

    def __enter__(self) -> sqlite3.Connection:
        self._db = self._context.__enter__()
        self._db.execute("BEGIN IMMEDIATE")
        return self._db

    def __exit__(self, kind, error, trace) -> None:
        try:
            self._db.execute("ROLLBACK" if kind else "COMMIT")
        finally:
            self._context.__exit__(kind, error, trace)


__all__ = [
    "HubSpotConnection",
    "HubSpotImport",
    "HubSpotStore",
    "ImportNotFoundError",
    "ImportRunningError",
    "ImportState",
    "NewContact",
    "SkippedCompany",
    "StoredContact",
]
