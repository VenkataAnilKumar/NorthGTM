# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""A Space's mailbox settings, suppression list and the record of every save
to a drafts folder, in the GTM store's database.

No password is stored here: a mailbox row holds only the reference the
desktop app's encrypted secret store returned for it.
"""

from __future__ import annotations

import uuid
from collections.abc import Iterable
from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.gtm.store import GtmStore


def _now() -> str:
    return datetime.now(UTC).isoformat()


class MailboxSettings(BaseModel):
    host: str
    port: int
    security: Literal["tls", "starttls"]
    username: str
    sender_name: str
    sender_address: str
    drafts_folder: str = ""


class MailboxRecord(MailboxSettings):
    space_id: str
    secret_ref: str
    account_scope_digest: str
    updated_at: datetime


class SuppressionRecord(BaseModel):
    entry: str
    added_at: datetime


class SuppressionPage(BaseModel):
    entries: list[SuppressionRecord]
    total: int = Field(description="Entries in the whole list.")


class DraftSaveRecord(BaseModel):
    id: str
    review_item_id: str
    space_id: str
    day: int | None = Field(
        default=None, description="The sequence day; null for a draft."
    )
    saved_by: str
    approver: str
    mailbox_address: str
    recipient: str
    folder: str
    message_id: str | None = None
    status: Literal["saved", "failed"]
    failed_step: str | None = None
    detail: str | None = None
    at: datetime


class MailStore:
    """Mailbox, suppression and save rows. Changes to the suppression list
    check the Space's pending items again in the same transaction."""

    def __init__(self, store: GtmStore) -> None:
        self._store = store

    # -- mailbox -------------------------------------------------------
    def get_mailbox(self, space_id: str) -> MailboxRecord | None:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT * FROM gtm_mailboxes WHERE space_id=?", (space_id,)
            ).fetchone()
        return MailboxRecord(**dict(row)) if row is not None else None

    def save_mailbox(
        self,
        space_id: str,
        settings: MailboxSettings,
        secret_ref: str,
        account_scope_digest: str,
    ) -> tuple[MailboxRecord, str | None]:
        """Replace the Space's mailbox. Returns it and the secret reference
        it replaced, which the app deletes from the secret store."""
        now = _now()
        with self._store._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                old = db.execute(
                    "SELECT secret_ref FROM gtm_mailboxes WHERE space_id=?",
                    (space_id,),
                ).fetchone()
                db.execute(
                    "INSERT OR REPLACE INTO gtm_mailboxes(space_id, host, port,"
                    " security, username, sender_name, sender_address,"
                    " drafts_folder, secret_ref, account_scope_digest,"
                    " updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    (
                        space_id,
                        settings.host,
                        settings.port,
                        settings.security,
                        settings.username,
                        settings.sender_name,
                        settings.sender_address,
                        settings.drafts_folder,
                        secret_ref,
                        account_scope_digest,
                        now,
                    ),
                )
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
        replaced = old["secret_ref"] if old is not None else None
        record = MailboxRecord(
            **settings.model_dump(),
            space_id=space_id,
            secret_ref=secret_ref,
            account_scope_digest=account_scope_digest,
            updated_at=datetime.fromisoformat(now),
        )
        return record, (replaced if replaced != secret_ref else None)

    def delete_mailbox(self, space_id: str) -> MailboxRecord | None:
        """Delete the Space's mailbox; returns what was deleted, so the app
        can delete its password from the secret store."""
        with self._store._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                row = db.execute(
                    "SELECT * FROM gtm_mailboxes WHERE space_id=?", (space_id,)
                ).fetchone()
                db.execute(
                    "DELETE FROM gtm_mailboxes WHERE space_id=?", (space_id,)
                )
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
        return MailboxRecord(**dict(row)) if row is not None else None

    # -- suppression list ---------------------------------------------
    def list_suppressions(
        self, space_id: str, query: str = "", limit: int = 100
    ) -> SuppressionPage:
        """The newest ``limit`` entries containing ``query``, and the size
        of the whole list."""
        with self._store._connect() as db:
            total = db.execute(
                "SELECT COUNT(*) FROM gtm_suppressions WHERE space_id=?",
                (space_id,),
            ).fetchone()[0]
            pattern = (
                "%"
                + query.lower()
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_")
                + "%"
            )
            rows = db.execute(
                "SELECT entry, added_at FROM gtm_suppressions"
                " WHERE space_id=? AND entry LIKE ? ESCAPE '\\'"
                " ORDER BY added_at DESC, entry LIMIT ?",
                (space_id, pattern, limit),
            ).fetchall()
        return SuppressionPage(
            entries=[SuppressionRecord(**dict(row)) for row in rows],
            total=total,
        )

    def add_suppressions(
        self, space_id: str, entries: Iterable[str]
    ) -> tuple[int, int, int]:
        """Add normalized entries. Returns (added, already on the list,
        pending items checked again)."""
        now = _now()
        wanted = list(dict.fromkeys(entries))
        with self._store._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                added = 0
                for entry in wanted:
                    added += db.execute(
                        "INSERT OR IGNORE INTO gtm_suppressions"
                        "(space_id, entry, added_at) VALUES (?,?,?)",
                        (space_id, entry, now),
                    ).rowcount
                rechecked = self._recheck(db, space_id) if added else 0
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
        return added, len(wanted) - added, rechecked

    def remove_suppression(
        self, space_id: str, entry: str
    ) -> tuple[bool, int]:
        """Remove one entry. Returns whether it was there and how many
        pending items were checked again."""
        with self._store._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                removed = db.execute(
                    "DELETE FROM gtm_suppressions WHERE space_id=? AND entry=?",
                    (space_id, entry),
                ).rowcount
                rechecked = self._recheck(db, space_id) if removed else 0
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
        return bool(removed), rechecked

    def suppression_lists(
        self, space_ids: Iterable[str]
    ) -> dict[str, frozenset[str]]:
        """Each Space's whole suppression list."""
        wanted = list(space_ids)
        if not wanted:
            return {}
        marks = ",".join("?" * len(wanted))
        lists: dict[str, set[str]] = {space_id: set() for space_id in wanted}
        with self._store._connect() as db:
            for row in db.execute(
                "SELECT space_id, entry FROM gtm_suppressions"
                f" WHERE space_id IN ({marks})",  # nosec B608
                wanted,
            ):
                lists[row["space_id"]].add(row["entry"])
        return {
            space_id: frozenset(entries) for space_id, entries in lists.items()
        }

    def _recheck(self, db, space_id: str) -> int:
        policy = self._store._space_settings(db, space_id).send_policy
        return self._store._recheck_pending(
            db, "i.space_id=?", [space_id], policy
        )

    # -- saves -----------------------------------------------------------
    def record_save(self, **values: object) -> DraftSaveRecord:
        record = DraftSaveRecord(
            id=uuid.uuid4().hex[:12], at=datetime.now(UTC), **values
        )
        row = record.model_dump(mode="json")
        with self._store._connect() as db:
            db.execute(
                "INSERT INTO gtm_draft_saves(id, review_item_id, space_id, day,"
                " saved_by, approver, mailbox_address, recipient, folder,"
                " message_id, status, failed_step, detail, at)"
                " VALUES (:id, :review_item_id, :space_id, :day, :saved_by,"
                " :approver, :mailbox_address, :recipient, :folder,"
                " :message_id, :status, :failed_step, :detail, :at)",
                row,
            )
        return record

    def saves_for(
        self, item_ids: list[str]
    ) -> dict[str, list[DraftSaveRecord]]:
        """Every save of each item, oldest first."""
        if not item_ids:
            return {}
        marks = ",".join("?" * len(item_ids))
        with self._store._connect() as db:
            rows = db.execute(
                "SELECT * FROM gtm_draft_saves"
                f" WHERE review_item_id IN ({marks}) ORDER BY at, id",  # nosec B608
                item_ids,
            ).fetchall()
        saves: dict[str, list[DraftSaveRecord]] = {}
        for row in rows:
            record = DraftSaveRecord(**dict(row))
            saves.setdefault(record.review_item_id, []).append(record)
        return saves

    def contact_emails(self, run_ids: list[str]) -> dict[str, str | None]:
        """Each run's contact address as entered, for the save dialog."""
        if not run_ids:
            return {}
        marks = ",".join("?" * len(run_ids))
        with self._store._connect() as db:
            rows = db.execute(
                "SELECT id, json_extract(request_json, '$.contact.email')"
                f" AS email FROM playbook_runs WHERE id IN ({marks})",  # nosec B608
                run_ids,
            ).fetchall()
        return {row["id"]: row["email"] for row in rows}
