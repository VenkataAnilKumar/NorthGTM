# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""Deleting GTM data (ADR 0013, Phase 11).

Deletes are explicit, table by table, in ``BEGIN IMMEDIATE`` transactions
of at most ``BATCH`` accounts or runs. Every connection has
``secure_delete`` on (``GtmStore._connect``), and each delete ends with a
``TRUNCATE`` checkpoint, so deleted text is gone from ``gtm.sqlite3`` and
its ``-wal`` file (D-9). The deletion log holds counts, never content.
"""

from __future__ import annotations

import asyncio
import logging
import sqlite3
import time
import uuid
from collections.abc import Callable, Iterable, Iterator, Sequence
from contextlib import AbstractContextManager, contextmanager
from datetime import UTC, datetime, timedelta
from typing import Literal

from northgtm_gtm import normalize_domain
from pydantic import BaseModel

from app.gtm import search_index
from app.gtm.store import GtmStore, RunNotFoundError

logger = logging.getLogger(__name__)

BATCH = 500
MIN_DAYS = 30
MAX_DAYS = 3650


BlockCode = Literal["researching", "import_running", "saving"]
DeletionKind = Literal["account", "run", "age"]
# Holds the drafts-folder save lock and yields the items being saved.
SavesHeld = Callable[[], AbstractContextManager[frozenset[str]]]


class DeletionBlockedError(RuntimeError):
    """A run researching, an import running or a save in progress (D-10).
    ``deleted`` counts what earlier batches of the same delete removed."""

    def __init__(self, code: BlockCode, deleted: Counts | None = None) -> None:
        super().__init__(code)
        self.code = code
        self.deleted = deleted or Counts()


class Counts(BaseModel):
    accounts: int = 0
    runs: int = 0
    drafts: int = 0
    contacts: int = 0
    sessions: int = 0

    def add(self, other: Counts) -> None:
        for name in Counts.model_fields:
            setattr(self, name, getattr(self, name) + getattr(other, name))


class Preview(BaseModel):
    runs: int
    drafts: int
    contacts: int
    session_ids: list[str]
    blocked: BlockCode | None


class Deletion(BaseModel):
    """One line of the deletion log (D-7)."""

    id: str
    space_id: str | None
    at: str
    deleted_by: str | None
    kind: DeletionKind
    domain: str | None
    playbook_id: str | None
    run_started_at: str | None
    days: int | None
    runs: int
    drafts: int
    contacts: int
    sessions: int


class DeletionPage(BaseModel):
    entries: list[Deletion]
    next_after: str | None


class SpaceSecretRef(BaseModel):
    secret_ref: str
    account_scope_digest: str


class SpaceDeleted(BaseModel):
    """What the app deletes from the secret store after a Space delete."""

    mailbox: SpaceSecretRef | None
    hubspot: SpaceSecretRef | None


class RetentionDeleted(BaseModel):
    runs: int
    drafts: int


class Retention(BaseModel):
    days: int | None


class Accounts(BaseModel):
    """Accounts to delete: listed websites in a Space (or No Space with
    ``space_id`` None), or every account of a Space, as **Add to campaign**
    selects them (``q`` and ``except_domains`` with ``all_in_space``)."""

    space_id: str | None
    domains: list[str] = []
    all_in_space: bool = False
    q: str | None = None
    except_domains: list[str] = []


def _now() -> str:
    return datetime.now(UTC).isoformat()


def _chunks(values: Sequence[str]) -> Iterator[list[str]]:
    for start in range(0, len(values), BATCH):
        yield list(values[start : start + BATCH])


def _marks(values: Sequence[object]) -> str:
    return ",".join("?" * len(values))


class GtmDeletions:
    def __init__(self, store: GtmStore, saves: SavesHeld) -> None:
        self._store = store
        self._saves = saves

    # -- transactions --------------------------------------------------
    @contextmanager
    def _write(self) -> Iterator[tuple[sqlite3.Connection, frozenset[str]]]:
        """One ``BEGIN IMMEDIATE`` transaction holding the save lock, so no
        save to a drafts folder starts until it ends; then a checkpoint
        that empties the ``-wal`` file (D-9)."""
        with self._saves() as saving, self._store._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                yield db, saving
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
            db.execute("PRAGMA wal_checkpoint(TRUNCATE)")

    # -- runs ----------------------------------------------------------
    @staticmethod
    def _check_runs(
        db: sqlite3.Connection, run_ids: Sequence[str], saving: frozenset[str]
    ) -> None:
        for chunk in _chunks(run_ids):
            if db.execute(
                f"SELECT 1 FROM playbook_runs WHERE id IN ({_marks(chunk)})"  # nosec B608
                " AND state='running' LIMIT 1",
                chunk,
            ).fetchone():
                raise DeletionBlockedError("researching")
            if saving and any(
                row["id"] in saving
                for row in db.execute(
                    f"SELECT id FROM review_items WHERE run_id IN"
                    f" ({_marks(chunk)})",  # nosec B608
                    chunk,
                )
            ):
                raise DeletionBlockedError("saving")

    @staticmethod
    def _delete_runs(
        db: sqlite3.Connection, run_ids: Sequence[str], at: str
    ) -> tuple[int, int]:
        """Delete runs with their drafts, decisions, saves, digest deals
        and draft search rows; references to them are cleared. Claim rows
        are the caller's to rebuild or delete. Returns (runs, drafts)."""
        runs = drafts = 0
        for chunk in _chunks(run_ids):
            marks = _marks(chunk)
            items = [
                row["id"]
                for row in db.execute(
                    f"SELECT id FROM review_items WHERE run_id IN ({marks})",  # nosec B608
                    chunk,
                )
            ]
            for item_chunk in _chunks(items):
                item_marks = _marks(item_chunk)
                db.execute(
                    "DELETE FROM gtm_draft_saves WHERE review_item_id IN"
                    f" ({item_marks})",  # nosec B608
                    item_chunk,
                )
                db.execute(
                    "DELETE FROM gtm_search_rows WHERE kind='draft' AND ref IN"
                    f" ({item_marks})",  # nosec B608
                    item_chunk,
                )
            drafts += db.execute(
                f"DELETE FROM review_items WHERE run_id IN ({marks})",  # nosec B608
                chunk,
            ).rowcount
            db.execute(
                f"DELETE FROM gtm_digest_deals WHERE run_id IN ({marks})",  # nosec B608
                chunk,
            )
            db.execute(
                "UPDATE gtm_campaign_run_accounts SET run_id=NULL"
                f" WHERE run_id IN ({marks})",  # nosec B608
                chunk,
            )
            db.execute(
                "UPDATE gtm_schedule_firings SET run_id=NULL,"
                f" review_item_id=NULL, run_deleted_at=? WHERE run_id IN"
                f" ({marks})",  # nosec B608
                [at, *chunk],
            )
            runs += db.execute(
                f"DELETE FROM playbook_runs WHERE id IN ({marks})",  # nosec B608
                chunk,
            ).rowcount
        return runs, drafts

    @staticmethod
    def _log(db: sqlite3.Connection, **line: object) -> None:
        line.setdefault("id", uuid.uuid4().hex)
        columns = list(line)
        db.execute(
            f"INSERT INTO gtm_deletions({', '.join(columns)})"  # nosec B608
            f" VALUES ({_marks(columns)})",
            [line[column] for column in columns],
        )

    def preview_run(self, run_id: str) -> Preview:
        with self._saves() as saving, self._store._connect() as db:
            self._run_row(db, run_id)
            drafts = db.execute(
                "SELECT COUNT(*) FROM review_items WHERE run_id=?", (run_id,)
            ).fetchone()[0]
            try:
                self._check_runs(db, [run_id], saving)
                blocked = None
            except DeletionBlockedError as error:
                blocked = error.code
        return Preview(
            runs=1, drafts=drafts, contacts=0, session_ids=[], blocked=blocked
        )

    @staticmethod
    def _run_row(db: sqlite3.Connection, run_id: str) -> sqlite3.Row:
        row = db.execute(
            "SELECT id, space_id, playbook_id, account_domain, created_at"
            " FROM playbook_runs WHERE id=?",
            (run_id,),
        ).fetchone()
        if row is None:
            raise RunNotFoundError(run_id)
        return row

    def delete_run(self, run_id: str, deleted_by: str) -> Counts:
        """D-3: one run of any playbook. The account's search rows are
        rebuilt from its newest remaining run."""
        with self._write() as (db, saving):
            row = self._run_row(db, run_id)
            self._check_runs(db, [run_id], saving)
            at = _now()
            runs, drafts = self._delete_runs(db, [run_id], at)
            if row["account_domain"] is not None:
                search_index.refresh_account(
                    db, row["space_id"], row["account_domain"]
                )
            self._log(
                db,
                space_id=row["space_id"],
                at=at,
                deleted_by=deleted_by,
                kind="run",
                domain=row["account_domain"],
                playbook_id=row["playbook_id"],
                run_started_at=row["created_at"],
                runs=runs,
                drafts=drafts,
                contacts=0,
                sessions=0,
            )
        return Counts(runs=runs, drafts=drafts)

    # -- accounts ------------------------------------------------------
    def _resolve(self, db: sqlite3.Connection, target: Accounts) -> list[str]:
        if target.all_in_space:
            from app.gtm.campaigns import CampaignStore

            assert target.space_id is not None
            domains = CampaignStore(self._store)._space_domains(
                db, target.space_id, target.q
            )
            left_out = {normalize_domain(d) for d in target.except_domains}
            return sorted(domains - left_out)
        seen: dict[str, None] = {}
        for domain in target.domains:
            normalized = normalize_domain(domain)
            if normalized:
                seen[normalized] = None
        return list(seen)

    @staticmethod
    def _account_runs(
        db: sqlite3.Connection, space_id: str | None, domains: Sequence[str]
    ) -> list[str]:
        ids: list[str] = []
        for chunk in _chunks(domains):
            ids += [
                row["id"]
                for row in db.execute(
                    "SELECT id FROM playbook_runs WHERE space_id IS ?"
                    f" AND account_domain IN ({_marks(chunk)})",  # nosec B608
                    [space_id, *chunk],
                )
            ]
        return ids

    @staticmethod
    def _check_import(db: sqlite3.Connection, space_id: str | None) -> None:
        if (
            space_id is not None
            and db.execute(
                "SELECT 1 FROM gtm_hubspot_imports WHERE space_id=?"
                " AND state='running'",
                (space_id,),
            ).fetchone()
        ):
            raise DeletionBlockedError("import_running")

    def _check_accounts(
        self,
        db: sqlite3.Connection,
        space_id: str | None,
        domains: Sequence[str],
        saving: frozenset[str],
    ) -> list[str]:
        """Raise the first block for these accounts; return their runs."""
        self._check_import(db, space_id)
        run_ids = self._account_runs(db, space_id, domains)
        self._check_runs(db, run_ids, saving)
        return run_ids

    def preview_accounts(self, target: Accounts) -> Preview:
        with self._saves() as saving, self._store._connect() as db:
            domains = self._resolve(db, target)
            run_ids = self._account_runs(db, target.space_id, domains)
            drafts = contacts = 0
            sessions: dict[str, None] = {}
            for chunk in _chunks(run_ids):
                drafts += db.execute(
                    "SELECT COUNT(*) FROM review_items WHERE run_id IN"
                    f" ({_marks(chunk)})",  # nosec B608
                    chunk,
                ).fetchone()[0]
            if target.space_id is not None:
                for chunk in _chunks(domains):
                    marks = _marks(chunk)
                    contacts += db.execute(
                        "SELECT COUNT(*) FROM gtm_contacts WHERE space_id=?"
                        f" AND domain IN ({marks})",  # nosec B608
                        [target.space_id, *chunk],
                    ).fetchone()[0]
                    for row in db.execute(
                        "SELECT DISTINCT project_id FROM session_links"
                        " WHERE space_id=? AND kind='account'"
                        f" AND ref IN ({marks}) ORDER BY project_id",  # nosec B608
                        [target.space_id, *chunk],
                    ):
                        sessions[row["project_id"]] = None
            try:
                self._check_import(db, target.space_id)
                self._check_runs(db, run_ids, saving)
                blocked = None
            except DeletionBlockedError as error:
                blocked = error.code
        return Preview(
            runs=len(run_ids),
            drafts=drafts,
            contacts=contacts,
            session_ids=list(sessions),
            blocked=blocked,
        )

    def delete_accounts(self, target: Accounts, deleted_by: str) -> Counts:
        """D-1 and D-2: everything the Brain holds for each website in the
        scope, ``BATCH`` accounts per transaction, one log line each.
        Every account is checked before the first batch; a block found by
        a later batch raises with what earlier batches deleted."""
        with self._saves() as saving, self._store._connect() as db:
            domains = self._resolve(db, target)
            self._check_accounts(db, target.space_id, domains, saving)
        total = Counts()
        for chunk in _chunks(domains):
            try:
                with self._write() as (db, saving):
                    self._check_accounts(db, target.space_id, chunk, saving)
                    for domain in chunk:
                        total.add(
                            self._delete_account(
                                db, target.space_id, domain, deleted_by
                            )
                        )
            except DeletionBlockedError as error:
                raise DeletionBlockedError(error.code, total) from error
        return total

    def _delete_account(
        self,
        db: sqlite3.Connection,
        space_id: str | None,
        domain: str,
        deleted_by: str,
    ) -> Counts:
        at = _now()
        runs, drafts = self._delete_runs(
            db, self._account_runs(db, space_id, [domain]), at
        )
        db.execute(
            "DELETE FROM gtm_search_rows WHERE space_id IS ? AND domain=?",
            (space_id, domain),
        )
        contacts = sessions = 0
        imported = False
        if space_id is not None:
            contacts = db.execute(
                "DELETE FROM gtm_contacts WHERE space_id=? AND domain=?",
                (space_id, domain),
            ).rowcount
            imported = (
                db.execute(
                    "DELETE FROM accounts WHERE space_id=? AND domain=?",
                    (space_id, domain),
                ).rowcount
                > 0
            )
            db.execute(
                "DELETE FROM gtm_account_names WHERE space_id=? AND domain=?",
                (space_id, domain),
            )
            db.execute(
                "DELETE FROM gtm_campaign_accounts WHERE domain=? AND"
                " campaign_id IN (SELECT id FROM gtm_campaigns WHERE space_id=?)",
                (domain, space_id),
            )
            db.execute(
                "DELETE FROM gtm_campaign_run_accounts WHERE domain=? AND"
                " campaign_run_id IN"
                " (SELECT id FROM gtm_campaign_runs WHERE space_id=?)",
                (domain, space_id),
            )
            sessions = db.execute(
                "DELETE FROM session_links WHERE space_id=? AND kind='account'"
                " AND ref=?",
                (space_id, domain),
            ).rowcount
        if not (runs or imported or contacts or sessions):
            return Counts()
        self._log(
            db,
            space_id=space_id,
            at=at,
            deleted_by=deleted_by,
            kind="account",
            domain=domain,
            runs=runs,
            drafts=drafts,
            contacts=contacts,
            sessions=sessions,
        )
        return Counts(
            accounts=1,
            runs=runs,
            drafts=drafts,
            contacts=contacts,
            sessions=sessions,
        )

    # -- the log -------------------------------------------------------
    def log(
        self, space_id: str | None, after: str | None, limit: int
    ) -> DeletionPage:
        """Newest first. ``after`` is the last line's ``at|id``."""
        query = "SELECT * FROM gtm_deletions WHERE space_id IS ?"
        params: list[object] = [space_id]
        if after:
            at, _, line_id = after.partition("|")
            query += " AND (at < ? OR (at = ? AND id < ?))"
            params += [at, at, line_id]
        query += " ORDER BY at DESC, id DESC LIMIT ?"
        params.append(limit + 1)
        with self._store._connect() as db:
            rows = db.execute(query, params).fetchall()
        entries = [Deletion(**dict(row)) for row in rows[:limit]]
        next_after = (
            f"{entries[-1].at}|{entries[-1].id}" if len(rows) > limit else None
        )
        return DeletionPage(entries=entries, next_after=next_after)

    # -- Delete old records (D-6) --------------------------------------
    def retention(self, space_id: str) -> Retention:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT days FROM gtm_retention WHERE space_id=?", (space_id,)
            ).fetchone()
        return Retention(days=row["days"] if row else None)

    @staticmethod
    def _old_runs(
        db: sqlite3.Connection,
        space_id: str,
        days: int,
        saving: frozenset[str],
    ) -> list[str]:
        """Runs started more than ``days`` days ago that may go: not
        running, no pending draft, not in a running or paused campaign
        run, and no draft being saved."""
        cutoff = (datetime.now(UTC) - timedelta(days=days)).isoformat()
        rows = db.execute(
            "SELECT r.id, (SELECT group_concat(i.id, ' ') FROM review_items i"
            " WHERE i.run_id = r.id) AS items FROM playbook_runs r"
            " WHERE r.space_id=? AND r.created_at < ? AND r.state != 'running'"
            " AND NOT EXISTS (SELECT 1 FROM review_items i"
            " WHERE i.run_id = r.id AND i.status='pending')"
            " AND (r.campaign_run_id IS NULL OR NOT EXISTS (SELECT 1"
            " FROM gtm_campaign_runs c WHERE c.id = r.campaign_run_id"
            " AND c.state IN ('running', 'paused')))"
            " ORDER BY r.created_at, r.id",
            (space_id, cutoff),
        ).fetchall()
        return [
            row["id"]
            for row in rows
            if not saving.intersection((row["items"] or "").split())
        ]

    def preview_retention(self, space_id: str, days: int) -> RetentionDeleted:
        with self._saves() as saving, self._store._connect() as db:
            run_ids = self._old_runs(db, space_id, days, saving)
            drafts = 0
            for chunk in _chunks(run_ids):
                drafts += db.execute(
                    "SELECT COUNT(*) FROM review_items WHERE run_id IN"
                    f" ({_marks(chunk)})",  # nosec B608
                    chunk,
                ).fetchone()[0]
        return RetentionDeleted(runs=len(run_ids), drafts=drafts)

    def set_retention(
        self, space_id: str, days: int | None
    ) -> RetentionDeleted:
        """Save the setting; when on, run a pass now (design addition to
        D-6). Returns what the pass deleted."""
        with self._store._connect() as db:
            if days is None:
                db.execute(
                    "DELETE FROM gtm_retention WHERE space_id=?", (space_id,)
                )
                return RetentionDeleted(runs=0, drafts=0)
            db.execute(
                "INSERT INTO gtm_retention(space_id, days, updated_at)"
                " VALUES (?,?,?) ON CONFLICT(space_id) DO UPDATE SET"
                " days=excluded.days, updated_at=excluded.updated_at",
                (space_id, days, _now()),
            )
        return self.retention_pass(space_id, days)

    def retention_pass(self, space_id: str, days: int) -> RetentionDeleted:
        """Delete the Space's old runs, ``BATCH`` per transaction; one log
        line with the totals, none when nothing was deleted."""
        runs = drafts = 0
        while True:
            with self._write() as (db, saving):
                batch = self._old_runs(db, space_id, days, saving)[:BATCH]
                if not batch:
                    if runs:
                        self._log(
                            db,
                            space_id=space_id,
                            at=_now(),
                            deleted_by=None,
                            kind="age",
                            days=days,
                            runs=runs,
                            drafts=drafts,
                            contacts=0,
                            sessions=0,
                        )
                    return RetentionDeleted(runs=runs, drafts=drafts)
                accounts = {
                    row["account_domain"]
                    for chunk in _chunks(batch)
                    for row in db.execute(
                        "SELECT DISTINCT account_domain FROM playbook_runs"
                        f" WHERE id IN ({_marks(chunk)})"  # nosec B608
                        " AND account_domain IS NOT NULL",
                        chunk,
                    )
                }
                deleted_runs, deleted_drafts = self._delete_runs(
                    db, batch, _now()
                )
                for domain in accounts:
                    search_index.refresh_account(db, space_id, domain)
                runs += deleted_runs
                drafts += deleted_drafts

    def retention_passes(self) -> int:
        """One pass for every Space with the setting on; returns the runs
        deleted. Run at Brain start and every 24 hours."""
        with self._store._connect() as db:
            spaces = db.execute(
                "SELECT space_id, days FROM gtm_retention"
            ).fetchall()
        return sum(
            self.retention_pass(row["space_id"], row["days"]).runs
            for row in spaces
        )

    # -- a Space (D-5) -------------------------------------------------
    @staticmethod
    def _space_busy(
        db: sqlite3.Connection, space_id: str, saving: frozenset[str]
    ) -> str | None:
        """What of the Space is still going: a run, or a save to a drafts
        folder; None when nothing is."""
        if db.execute(
            "SELECT 1 FROM playbook_runs WHERE space_id=? AND state='running'"
            " LIMIT 1",
            (space_id,),
        ).fetchone():
            return "run"
        if saving and any(
            row["id"] in saving
            for row in db.execute(
                "SELECT id FROM review_items WHERE space_id=?", (space_id,)
            )
        ):
            return "save to a drafts folder"
        return None

    def wait_for_saves(self, space_id: str, timeout: float) -> None:
        """Wait for saves of the Space's drafts to a drafts folder to end.
        Raises SpaceBusyError when one is still going after ``timeout``."""
        deadline = time.monotonic() + timeout
        while True:
            with self._saves() as saving, self._store._connect() as db:
                busy = self._space_busy(db, space_id, saving)
            if busy != "save to a drafts folder":
                return
            if time.monotonic() >= deadline:
                raise SpaceBusyError(busy)
            time.sleep(SAVE_POLL_SECONDS)

    def delete_space_rows(self, space_id: str) -> SpaceDeleted:
        """Delete every row of the Space in every table with a
        ``space_id`` column, found from ``sqlite_master``, plus its runs'
        digest deals; campaign and deal rows go by cascade. The caller has
        stopped the Space's work first; a run or a save still going raises
        SpaceBusyError and nothing is deleted. Returns the secret
        references the app deletes from the secret store."""
        with self._write() as (db, saving):
            busy = self._space_busy(db, space_id, saving)
            if busy is not None:
                raise SpaceBusyError(busy)
            secrets = {
                table: db.execute(
                    f"SELECT secret_ref, account_scope_digest FROM {table}"  # nosec B608
                    " WHERE space_id=?",
                    (space_id,),
                ).fetchone()
                for table in ("gtm_mailboxes", "gtm_hubspot_connections")
            }
            db.execute("PRAGMA defer_foreign_keys=ON")
            db.execute(
                "DELETE FROM gtm_digest_deals WHERE run_id IN"
                " (SELECT id FROM playbook_runs WHERE space_id=?)",
                (space_id,),
            )
            for table in _space_tables(db):
                db.execute(
                    f"DELETE FROM {table} WHERE space_id=?",  # nosec B608
                    (space_id,),
                )
        return SpaceDeleted(
            mailbox=_secret(secrets["gtm_mailboxes"]),
            hubspot=_secret(secrets["gtm_hubspot_connections"]),
        )


_deletions: dict[int, GtmDeletions] = {}


def get_gtm_deletions() -> GtmDeletions:
    """Deletes for the Brain's GTM store, sharing the drafts-folder save
    lock with the save service."""
    from app.gtm.drafts_folder import get_drafts_folder_service

    drafts = get_drafts_folder_service()
    store = drafts._store
    deletions = _deletions.get(id(store))
    if deletions is None or deletions._store is not store:
        deletions = GtmDeletions(store, drafts.saves_held)
        _deletions[id(store)] = deletions
    return deletions


def _space_tables(db: sqlite3.Connection) -> Iterable[str]:
    for (table,) in db.execute(
        "SELECT name FROM sqlite_master WHERE type='table'"
        " AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).fetchall():
        columns = {row[1] for row in db.execute(f"PRAGMA table_info({table})")}
        if "space_id" in columns:
            yield table


def _secret(row: sqlite3.Row | None) -> SpaceSecretRef | None:
    if row is None:
        return None
    return SpaceSecretRef(
        secret_ref=row["secret_ref"],
        account_scope_digest=row["account_scope_digest"],
    )


STOP_TIMEOUT_SECONDS = 30.0
SAVE_POLL_SECONDS = 0.2


class SpaceBusyError(RuntimeError):
    """Work of the Space didn't stop in time: an import, a deals load, a
    scheduled digest, a run or a save to a drafts folder."""


def _space_ids(store: GtmStore, query: str, space_id: str) -> list[str]:
    with store._connect() as db:
        return [row["id"] for row in db.execute(query, (space_id,))]


async def delete_space(space_id: str) -> SpaceDeleted:
    """D-5: no run starts in the Space from here on. Stop its HubSpot import
    and deals load, then its campaign runs and runs, wait for its digest
    firings and its saves to a drafts folder to end, then delete every GTM
    row of the Space. Raises SpaceBusyError when something doesn't stop in
    time; nothing is deleted then, and the Space can start runs again."""
    from app.gtm.campaigns import (
        CampaignRunNotFoundError,
        CampaignRunStateError,
    )
    from app.gtm.deals_load import get_deal_load_service
    from app.gtm.hubspot_import import get_hubspot_service
    from app.gtm.schedule_firings import get_schedule_firings
    from app.gtm.service import get_gtm_service
    from app.gtm.store import RunNotRunningError

    service = get_gtm_service()
    deletions = get_gtm_deletions()
    # Checked by create_run in its transaction, so a run that slipped in
    # before this is seen by delete_space_rows and nothing after it starts.
    service.store.closing.add(space_id)
    try:
        hubspot = get_hubspot_service()
        running = await asyncio.to_thread(
            hubspot.hubspot.last_import, space_id
        )
        if running is not None and running.state == "running":
            hubspot.cancel(running.id)
            await asyncio.to_thread(
                hubspot.wait, running.id, STOP_TIMEOUT_SECONDS
            )
            if hubspot.hubspot.get_import(running.id).state == "running":
                raise SpaceBusyError("HubSpot import")
        loads = get_deal_load_service()
        if loads.cancel(space_id) is not None:
            await asyncio.to_thread(loads.wait, space_id, STOP_TIMEOUT_SECONDS)
            load = loads.get(space_id)
            if load is not None and load.state == "running":
                raise SpaceBusyError("HubSpot deals load")

        for campaign_run in await asyncio.to_thread(
            _space_ids,
            service.store,
            "SELECT id FROM gtm_campaign_runs WHERE space_id=?"
            " AND state IN ('running', 'paused')",
            space_id,
        ):
            try:
                await service.campaigns.cancel(campaign_run)
            except (CampaignRunNotFoundError, CampaignRunStateError):
                pass  # it ended first
        tasks = []
        for run_id in await asyncio.to_thread(
            _space_ids,
            service.store,
            "SELECT id FROM playbook_runs WHERE space_id=? AND state='running'",
            space_id,
        ):
            try:
                await service.cancel_run(run_id)
            except (RunNotFoundError, RunNotRunningError):
                pass
            task = service._run_tasks.get(run_id)
            if task is not None:
                tasks.append(task)
        await asyncio.gather(*tasks, return_exceptions=True)
        if not await get_schedule_firings().wait_space(
            space_id, STOP_TIMEOUT_SECONDS
        ):
            raise SpaceBusyError("scheduled digest")
        await asyncio.to_thread(
            deletions.wait_for_saves, space_id, STOP_TIMEOUT_SECONDS
        )
        deleted = await asyncio.to_thread(
            deletions.delete_space_rows, space_id
        )
    except BaseException:
        service.store.closing.discard(space_id)
        # Campaign runs that stopped starting runs here go on (ADR 0013).
        service.campaigns.schedule_pump()
        raise
    service.store.closing.discard(space_id)
    return deleted


RETENTION_INTERVAL_SECONDS = 24 * 60 * 60


async def retention_loop() -> None:
    """**Delete old records** for every Space with it on: at Brain start,
    then every 24 hours (D-6). A failed pass is logged and retried at the
    next interval."""
    while True:
        try:
            deleted = await asyncio.to_thread(
                lambda: get_gtm_deletions().retention_passes()
            )
            if deleted:
                logger.info("Delete old records removed %d run(s)", deleted)
        except Exception:
            logger.exception("Delete old records failed")
        await asyncio.sleep(RETENTION_INTERVAL_SECONDS)


__all__ = [
    "BATCH",
    "MAX_DAYS",
    "MIN_DAYS",
    "Accounts",
    "BlockCode",
    "Counts",
    "Deletion",
    "DeletionBlockedError",
    "DeletionPage",
    "GtmDeletions",
    "Preview",
    "Retention",
    "RetentionDeleted",
    "SpaceBusyError",
    "SpaceDeleted",
    "SpaceSecretRef",
    "delete_space",
    "retention_loop",
    "get_gtm_deletions",
]
