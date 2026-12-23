# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""SQLite persistence for GTM playbook runs, review items, Space settings and
imported accounts.

One file, separate from the RunJournal. Review decisions are made inside a
single immediate transaction, so two reviewers cannot both decide an item,
and a decision is final (the libs ``approve``/``reject`` reject re-decisions).

Runs and their review items carry an optional ``space_id``. Rows stored
before Spaces scoped GTM data have none (the "No Space" group) until they are
moved into a Space. A pending item's checks always follow the send policy of
its Space: they are checked again when the run finishes, when the Space's
settings are saved and when the run is moved into a Space.

An account is a company domain in a Space. Researched accounts come from
runs; the ``accounts`` table holds the ones imported from a CSV file, at most
one row per domain in a Space. A run "names" a domain when its
``company_domain`` input normalizes to it.
"""

from __future__ import annotations

import json
import sqlite3
import uuid
from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from datetime import UTC, datetime
from enum import StrEnum
from pathlib import Path
from typing import Annotated, Literal

from northgtm_gtm import (
    Contact,
    ImportRow,
    PlaybookRun,
    ReviewError,
    ReviewItem,
    ReviewStatus,
    SendPolicy,
    SpaceSettings,
    recheck_output,
    require_revision,
)
from pydantic import BaseModel, Field, StringConstraints, ValidationError

from app.gtm import search_index, session_links

SCHEMA = """
CREATE TABLE IF NOT EXISTS playbook_runs (
    id TEXT PRIMARY KEY,
    playbook_id TEXT NOT NULL,
    state TEXT NOT NULL,
    request_json TEXT NOT NULL,
    result_json TEXT,
    error TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS review_items (
    id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL REFERENCES playbook_runs(id),
    status TEXT NOT NULL,
    item_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    decided_at TEXT
);
CREATE INDEX IF NOT EXISTS review_items_status ON review_items(status);
CREATE TABLE IF NOT EXISTS space_settings (
    space_id TEXT PRIMARY KEY,
    settings_json TEXT NOT NULL,
    revision INTEGER NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    space_id TEXT NOT NULL,
    domain TEXT NOT NULL,
    import_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(space_id, domain)
);
CREATE INDEX IF NOT EXISTS accounts_import ON accounts(import_id);
CREATE TABLE IF NOT EXISTS gtm_mailboxes (
    space_id TEXT PRIMARY KEY,
    host TEXT NOT NULL,
    port INTEGER NOT NULL,
    security TEXT NOT NULL,
    username TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    sender_address TEXT NOT NULL,
    drafts_folder TEXT NOT NULL,
    secret_ref TEXT NOT NULL,
    account_scope_digest TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gtm_suppressions (
    space_id TEXT NOT NULL,
    entry TEXT NOT NULL,
    added_at TEXT NOT NULL,
    PRIMARY KEY (space_id, entry)
);
CREATE INDEX IF NOT EXISTS gtm_suppressions_added
    ON gtm_suppressions(space_id, added_at);
CREATE TABLE IF NOT EXISTS gtm_draft_saves (
    id TEXT PRIMARY KEY,
    review_item_id TEXT NOT NULL REFERENCES review_items(id),
    space_id TEXT NOT NULL,
    day INTEGER,
    saved_by TEXT NOT NULL,
    approver TEXT NOT NULL,
    mailbox_address TEXT NOT NULL,
    recipient TEXT NOT NULL,
    folder TEXT NOT NULL,
    message_id TEXT,
    status TEXT NOT NULL,
    failed_step TEXT,
    detail TEXT,
    at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS gtm_draft_saves_item
    ON gtm_draft_saves(review_item_id, at);
CREATE TABLE IF NOT EXISTS gtm_hubspot_connections (
    space_id TEXT PRIMARY KEY,
    secret_ref TEXT NOT NULL,
    account_scope_digest TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gtm_hubspot_imports (
    id TEXT PRIMARY KEY,
    space_id TEXT NOT NULL,
    started_by TEXT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    state TEXT NOT NULL,
    companies_read INTEGER NOT NULL DEFAULT 0,
    added INTEGER NOT NULL DEFAULT 0,
    existing INTEGER NOT NULL DEFAULT 0,
    contacts INTEGER NOT NULL DEFAULT 0,
    skipped_json TEXT NOT NULL DEFAULT '[]',
    over_100 INTEGER NOT NULL DEFAULT 0,
    reason TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS gtm_hubspot_imports_running
    ON gtm_hubspot_imports(space_id) WHERE state = 'running';
CREATE INDEX IF NOT EXISTS gtm_hubspot_imports_space
    ON gtm_hubspot_imports(space_id, started_at);
CREATE TABLE IF NOT EXISTS gtm_contacts (
    id TEXT PRIMARY KEY,
    space_id TEXT NOT NULL,
    domain TEXT NOT NULL,
    hubspot_id TEXT NOT NULL,
    name TEXT NOT NULL,
    title TEXT,
    email TEXT,
    import_id TEXT NOT NULL,
    imported_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS gtm_contacts_domain ON gtm_contacts(space_id, domain);
CREATE TABLE IF NOT EXISTS gtm_campaigns (
    id TEXT PRIMARY KEY,
    space_id TEXT NOT NULL,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(space_id, name_key)
);
CREATE TABLE IF NOT EXISTS gtm_campaign_accounts (
    campaign_id TEXT NOT NULL REFERENCES gtm_campaigns(id) ON DELETE CASCADE,
    domain TEXT NOT NULL,
    added_at TEXT NOT NULL,
    seq INTEGER NOT NULL,
    PRIMARY KEY (campaign_id, domain)
);
CREATE INDEX IF NOT EXISTS gtm_campaign_accounts_domain
    ON gtm_campaign_accounts(domain);
CREATE TABLE IF NOT EXISTS gtm_campaign_runs (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL REFERENCES gtm_campaigns(id) ON DELETE CASCADE,
    space_id TEXT NOT NULL,
    playbook_id TEXT NOT NULL,
    state TEXT NOT NULL,
    paused_by TEXT,
    persona TEXT NOT NULL,
    angle TEXT NOT NULL,
    title_words_json TEXT NOT NULL,
    seniority TEXT NOT NULL,
    scope TEXT NOT NULL,
    model_platform TEXT NOT NULL,
    model_type TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    ended_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS gtm_campaign_runs_one_active
    ON gtm_campaign_runs(campaign_id) WHERE state IN ('running', 'paused');
CREATE TABLE IF NOT EXISTS gtm_campaign_run_accounts (
    campaign_run_id TEXT NOT NULL
        REFERENCES gtm_campaign_runs(id) ON DELETE CASCADE,
    domain TEXT NOT NULL,
    position INTEGER NOT NULL,
    state TEXT NOT NULL,
    contact_json TEXT,
    run_id TEXT,
    error TEXT,
    PRIMARY KEY (campaign_run_id, domain)
);
CREATE TABLE IF NOT EXISTS gtm_deal_exports (
    id TEXT PRIMARY KEY,
    space_id TEXT NOT NULL,
    source TEXT NOT NULL,
    name TEXT NOT NULL,
    loaded_at TEXT NOT NULL,
    loaded_by TEXT NOT NULL,
    currency TEXT,
    deal_count INTEGER NOT NULL,
    pipeline_count INTEGER NOT NULL,
    missing_amount INTEGER NOT NULL,
    missing_close_date INTEGER NOT NULL,
    skipped_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS gtm_deal_exports_space
    ON gtm_deal_exports(space_id, source, loaded_at);
CREATE TABLE IF NOT EXISTS gtm_deals (
    export_id TEXT NOT NULL REFERENCES gtm_deal_exports(id) ON DELETE CASCADE,
    row INTEGER,
    deal_id TEXT NOT NULL,
    name TEXT NOT NULL,
    pipeline TEXT NOT NULL,
    stage TEXT NOT NULL,
    amount TEXT,
    close_date TEXT,
    stage_mark TEXT,
    position INTEGER NOT NULL,
    PRIMARY KEY (export_id, deal_id)
);
CREATE TABLE IF NOT EXISTS gtm_deal_settings (
    space_id TEXT PRIMARY KEY,
    mapping_json TEXT,
    revision INTEGER NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gtm_deal_stages (
    space_id TEXT NOT NULL,
    pipeline TEXT NOT NULL,
    stage TEXT NOT NULL,
    mark TEXT NOT NULL,
    marked INTEGER NOT NULL,
    first_seen_at TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (space_id, pipeline, stage)
);
CREATE TABLE IF NOT EXISTS gtm_digest_deals (
    run_id TEXT NOT NULL REFERENCES playbook_runs(id),
    figure INTEGER NOT NULL,
    position INTEGER NOT NULL,
    deal_json TEXT NOT NULL,
    PRIMARY KEY (run_id, figure, position)
);
CREATE TABLE IF NOT EXISTS gtm_schedule_firings (
    execution_id TEXT PRIMARY KEY,
    trigger_id INTEGER NOT NULL,
    schedule_name TEXT NOT NULL,
    space_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    state TEXT NOT NULL,
    reason TEXT,
    params_json TEXT NOT NULL,
    campaign_run_id TEXT,
    queued INTEGER,
    run_id TEXT,
    review_item_id TEXT,
    created_at TEXT NOT NULL,
    ended_at TEXT,
    reported_at TEXT
);
"""

# Added after the first release: existing files gain the columns (as NULL,
# "No Space") the first time a Brain with this code opens them.
SPACE_COLUMNS = ("playbook_runs", "review_items")
# Added in Phase 7: the campaign and campaign run that started a run; null
# for runs started by hand. They stay when the campaign is deleted.
CAMPAIGN_COLUMNS = ("campaign_id", "campaign_run_id")
# Added in Phase 8: the name of a digest's export when the run started, so a
# digest that ended without a result, or whose export was deleted, keeps it.
EXPORT_NAME_COLUMN = "export_name"
# Added in Phase 9: the schedule that started a campaign run or a digest run;
# null for runs started by hand. Kept after the schedule is deleted.
SCHEDULE_NAME_COLUMN = "schedule_name"
# Added in Phase 10: the run's normalised company domain, so lists and counts
# by account don't parse each request (ADR 0012). Null without one.
ACCOUNT_DOMAIN_COLUMN = "account_domain"
# Added in Phase 12 (ADR 0014): 1 when an agent started the run or campaign
# run over MCP.
STARTED_BY_AGENT_COLUMN = "started_by_agent"
# Added in Phase 12 (ADR 0014): MCP server settings per signed-in account,
# the Spaces each lets agents use, the call log and the daily run count.
MCP_SCHEMA = """
CREATE TABLE IF NOT EXISTS gtm_mcp_settings (
    account_scope_digest TEXT PRIMARY KEY,
    enabled INTEGER NOT NULL DEFAULT 0,
    port INTEGER NOT NULL,
    daily_limit INTEGER NOT NULL,
    token_sha256 TEXT,
    token_last4 TEXT,
    token_created_at TEXT,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gtm_mcp_spaces (
    account_scope_digest TEXT NOT NULL,
    space_id TEXT NOT NULL,
    PRIMARY KEY (account_scope_digest, space_id)
);
CREATE TABLE IF NOT EXISTS gtm_mcp_calls (
    id TEXT PRIMARY KEY,
    account_scope_digest TEXT NOT NULL,
    at TEXT NOT NULL,
    tool TEXT NOT NULL,
    space_id TEXT,
    result TEXT NOT NULL,
    reason TEXT,
    run_id TEXT,
    campaign_run_id TEXT,
    campaign_id TEXT
);
CREATE INDEX IF NOT EXISTS gtm_mcp_calls_account
    ON gtm_mcp_calls(account_scope_digest, at);
CREATE TABLE IF NOT EXISTS gtm_mcp_usage (
    account_scope_digest TEXT NOT NULL,
    day TEXT NOT NULL,
    runs INTEGER NOT NULL,
    PRIMARY KEY (account_scope_digest, day)
);
"""
# Added in Phase 11 (ADR 0013): the deletion log, Delete old records, and
# when the run a schedule firing started was deleted.
DELETION_SCHEMA = """
CREATE TABLE IF NOT EXISTS gtm_deletions (
    id TEXT PRIMARY KEY,
    space_id TEXT,
    at TEXT NOT NULL,
    deleted_by TEXT,
    kind TEXT NOT NULL,
    domain TEXT,
    playbook_id TEXT,
    run_started_at TEXT,
    days INTEGER,
    runs INTEGER NOT NULL,
    drafts INTEGER NOT NULL,
    contacts INTEGER NOT NULL,
    sessions INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS gtm_deletions_scope
    ON gtm_deletions(space_id, at, id);
CREATE TABLE IF NOT EXISTS gtm_retention (
    space_id TEXT PRIMARY KEY,
    days INTEGER NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS review_items_run ON review_items(run_id);
CREATE INDEX IF NOT EXISTS gtm_campaign_run_accounts_run
    ON gtm_campaign_run_accounts(run_id);
CREATE INDEX IF NOT EXISTS gtm_schedule_firings_run
    ON gtm_schedule_firings(run_id);
"""
RUN_DELETED_COLUMN = "run_deleted_at"
# ``PRAGMA user_version`` once the file was vacuumed with secure deletion
# on, so text freed before Phase 11 is gone too (D-9).
VACUUMED_VERSION = 1
SPACE_INDEXES = """
CREATE INDEX IF NOT EXISTS playbook_runs_space ON playbook_runs(space_id);
CREATE INDEX IF NOT EXISTS review_items_space ON review_items(space_id);
CREATE INDEX IF NOT EXISTS playbook_runs_campaign ON playbook_runs(campaign_id);
CREATE INDEX IF NOT EXISTS playbook_runs_campaign_run
    ON playbook_runs(campaign_run_id);
"""

# Space ids are made by the app (``space_<id>``); the Brain does not know
# which Spaces exist, so it only checks the id is a plain token.
SPACE_ID_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$"
SpaceId = Annotated[str, StringConstraints(pattern=SPACE_ID_PATTERN)]


class RunState(StrEnum):
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


CANCELLED_ERROR = "Cancelled"


class RunRecord(BaseModel):
    """A stored run: what was asked, how it is going, and the result."""

    id: str
    playbook_id: str
    space_id: str | None = Field(
        default=None,
        description="The Space the run belongs to; null for No Space.",
    )
    state: RunState
    request: dict
    result: PlaybookRun | None = None
    error: str | None = Field(
        default=None,
        description=(
            "Why the run failed outside the playbook itself, or "
            '"Cancelled" for a cancelled run.'
        ),
    )
    created_at: datetime
    updated_at: datetime
    campaign_id: str | None = Field(
        default=None,
        description="The campaign that started the run; null when a "
        "person started it. Kept after the campaign is deleted.",
    )
    export_name: str | None = Field(
        default=None,
        description="For a pipeline digest, the export's name when the run "
        "started; kept after the export is deleted. Null for other runs.",
    )
    schedule_name: str | None = Field(
        default=None,
        description="The schedule that started the run; null when a person "
        "or a campaign started it.",
    )
    started_by_agent: bool = Field(
        default=False,
        description="True when an agent started the run over MCP, directly "
        "or through a campaign run.",
    )


class ReviewItemRecord(BaseModel):
    run_id: str
    space_id: str | None = None
    item: ReviewItem
    created_at: datetime
    campaign_id: str | None = None
    started_by_agent: bool = False


class ReviewItemNotFoundError(KeyError):
    pass


class RunNotFoundError(KeyError):
    pass


class RunNotRunningError(ValueError):
    """The run already ended, so it cannot be cancelled."""


class TooManyRunsError(RuntimeError):
    """The concurrent-run limit is reached; nothing was stored."""


class RunInOtherSpaceError(ValueError):
    """A run to move already belongs to another Space; nothing was moved."""


class SpaceClosingError(ValueError):
    """The run's Space is being deleted (D-5); nothing was stored."""

    def __init__(self) -> None:
        super().__init__("This Space is being deleted.")


class CampaignAccountGoneError(RuntimeError):
    """The account is no longer waiting in the campaign run: it was deleted
    or taken out, or the campaign run was cancelled. Nothing was stored."""


class SpaceSettingsRecord(SpaceSettings):
    """A Space's saved settings, or the defaults when nothing is saved."""

    space_id: str
    revision: int = Field(
        default=0,
        description="Increases on every save; 0 when nothing is saved.",
    )
    updated_at: datetime | None = None


class RunCounts(BaseModel):
    """Runs in a Space by state."""

    running: int = 0
    completed: int = 0
    failed: int = 0
    cancelled: int = 0
    total: int = 0


class DraftCounts(BaseModel):
    """Review items (one draft each) in a Space by status."""

    pending: int = 0
    approved: int = 0
    rejected: int = 0
    total: int = 0


class SpaceUsage(BaseModel):
    """What a Space, or No Space, has used, counted from this store. Model
    calls and tokens are not recorded for GTM runs, so they are not
    counted."""

    space_id: str | None = Field(
        description="The Space counted; null for the runs in No Space.",
    )
    accounts: int = Field(
        default=0,
        description="Distinct company domains among the counted runs.",
    )
    runs: RunCounts = Field(default_factory=RunCounts)
    drafts: DraftCounts = Field(default_factory=DraftCounts)


class AccountRecord(BaseModel):
    """An account imported into a Space."""

    id: str
    space_id: str
    domain: str
    import_id: str
    created_at: datetime
    source: Literal["csv", "hubspot"] = "csv"
    campaigns: int = Field(
        default=0, description="Campaigns that hold this account."
    )


class ImportResult(BaseModel):
    import_id: str
    added: int = Field(description="Accounts added to the Space.")
    existing: int = Field(
        description="Domains already in the Space, imported or researched."
    )


class AccountNotFoundError(KeyError):
    pass


class AccountHasRunsError(ValueError):
    """A run in the account's Space names its domain; it stays."""


def _space_filter(
    column: str, space_id: str | None, include_no_space: bool
) -> tuple[str, list[object]]:
    """SQL (with a leading ``AND``) for one Space, No Space, or both.
    Neither means every row, as before Spaces scoped GTM data."""
    if space_id is not None and include_no_space:
        return f" AND ({column}=? OR {column} IS NULL)", [space_id]
    if space_id is not None:
        return f" AND {column}=?", [space_id]
    if include_no_space:
        return f" AND {column} IS NULL", []
    return "", []


def _now() -> datetime:
    return datetime.now(UTC)


class GtmStore:
    def __init__(self, path: Path) -> None:
        self._path = path
        # Spaces being deleted: no run starts in them (ADR 0013, D-5).
        self.closing: set[str] = set()
        path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as db:
            db.executescript(SCHEMA)
            self._add_space_columns(db)
            self._add_account_source(db)
            for column in CAMPAIGN_COLUMNS:
                self._add_column(db, "playbook_runs", column, "TEXT")
            self._add_column(db, "playbook_runs", EXPORT_NAME_COLUMN, "TEXT")
            for table in ("playbook_runs", "gtm_campaign_runs"):
                self._add_column(db, table, SCHEDULE_NAME_COLUMN, "TEXT")
                self._add_column(
                    db,
                    table,
                    STARTED_BY_AGENT_COLUMN,
                    "INTEGER NOT NULL DEFAULT 0",
                )
            db.executescript(SPACE_INDEXES)
            self._add_long_lists(db)
            db.executescript(
                DELETION_SCHEMA + session_links.SCHEMA + MCP_SCHEMA
            )
            self._add_column(
                db, "gtm_schedule_firings", RUN_DELETED_COLUMN, "TEXT"
            )
            if db.execute("PRAGMA user_version").fetchone()[0] < (
                VACUUMED_VERSION
            ):
                db.execute("VACUUM")
                db.execute(f"PRAGMA user_version={VACUUMED_VERSION}")
            # Frames a delete's checkpoint couldn't clear leave the -wal file
            # here at the latest (D-9).
            db.execute("PRAGMA wal_checkpoint(TRUNCATE)")

    @classmethod
    def _add_long_lists(cls, db: sqlite3.Connection) -> None:
        """Phase 10's column, tables and indexes. A file opened for the
        first time by a Brain with this code gets them and is backfilled in
        one transaction (every run's ``account_domain``, then every search
        row), so a start stopped part way leaves the file as it was and the
        next start backfills it again."""
        had_column = ACCOUNT_DOMAIN_COLUMN in {
            row["name"]
            for row in db.execute("PRAGMA table_info(playbook_runs)")
        }
        had_rows = (
            db.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table'"
                " AND name='gtm_search_rows'"
            ).fetchone()
            is not None
        )
        schema = search_index.SCHEMA + search_index.INDEXES
        if had_column and had_rows:
            db.executescript(schema)
            return
        db.execute("BEGIN IMMEDIATE")
        try:
            cls._add_column(db, "playbook_runs", ACCOUNT_DOMAIN_COLUMN, "TEXT")
            # One statement at a time: executescript would commit first.
            for statement in schema.split(";"):
                if statement.strip():
                    db.execute(statement)
            search_index.backfill(db, runs=not had_column, rows=not had_rows)
        except BaseException:
            db.execute("ROLLBACK")
            raise
        db.execute("COMMIT")

    @staticmethod
    def _add_column(
        db: sqlite3.Connection, table: str, column: str, ddl: str
    ) -> None:
        columns = {
            row["name"] for row in db.execute(f"PRAGMA table_info({table})")
        }
        if column in columns:
            return
        try:
            db.execute(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}")
        except sqlite3.OperationalError as error:
            # Another process opened the same file and added it first.
            if "duplicate column" not in str(error):
                raise

    @classmethod
    def _add_space_columns(cls, db: sqlite3.Connection) -> None:
        for table in SPACE_COLUMNS:
            cls._add_column(db, table, "space_id", "TEXT")

    @classmethod
    def _add_account_source(cls, db: sqlite3.Connection) -> None:
        """Accounts imported before Phase 6 came from CSV files."""
        cls._add_column(
            db, "accounts", "source", "TEXT NOT NULL DEFAULT 'csv'"
        )

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        db = sqlite3.connect(self._path, timeout=10, isolation_level=None)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA journal_mode=WAL")
        db.execute("PRAGMA foreign_keys=ON")
        # Freed space is zeroed, so deleted text can't be read back (D-9).
        db.execute("PRAGMA secure_delete=ON")
        try:
            yield db
        finally:
            db.close()

    # -- runs ----------------------------------------------------------
    def create_run(
        self,
        run_id: str,
        playbook_id: str,
        request: dict,
        *,
        max_running: int | None = None,
        space_id: str | None = None,
        campaign_id: str | None = None,
        campaign_run_id: str | None = None,
        digest_deals: list[list[str]] | None = None,
        export_name: str | None = None,
        schedule_name: str | None = None,
        started_by_agent: bool = False,
    ) -> RunRecord:
        """Store a new running run. With ``max_running``, the count and the
        insert happen in one transaction, so two concurrent starts cannot
        both slip under the limit; at the limit TooManyRunsError is raised
        and nothing is stored. ``digest_deals`` holds, for each figure of a
        pipeline digest, every deal that makes it as JSON (ADR 0010).
        Raises SpaceClosingError in a Space being deleted, and, for a
        campaign run, CampaignAccountGoneError when the account no longer
        waits in it; both checks share the insert's transaction, so a
        delete committed first is always seen."""
        now = _now().isoformat()
        request_json = json.dumps(request)
        domain = search_index.account_domain(request_json)
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            if space_id is not None and space_id in self.closing:
                db.execute("ROLLBACK")
                raise SpaceClosingError()
            if (
                campaign_run_id is not None
                and not db.execute(
                    "SELECT 1 FROM gtm_campaign_run_accounts WHERE"
                    " campaign_run_id=? AND domain=? AND state='waiting'",
                    (campaign_run_id, domain),
                ).fetchone()
            ):
                db.execute("ROLLBACK")
                raise CampaignAccountGoneError(domain)
            if max_running is not None:
                (running,) = db.execute(
                    "SELECT COUNT(*) FROM playbook_runs WHERE state=?",
                    (RunState.RUNNING.value,),
                ).fetchone()
                if running >= max_running:
                    db.execute("ROLLBACK")
                    raise TooManyRunsError(running)
            db.execute(
                "INSERT INTO playbook_runs(id, playbook_id, state,"
                " request_json, created_at, updated_at, space_id,"
                " campaign_id, campaign_run_id, export_name, schedule_name,"
                " account_domain, started_by_agent)"
                " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (
                    run_id,
                    playbook_id,
                    RunState.RUNNING.value,
                    request_json,
                    now,
                    now,
                    space_id,
                    campaign_id,
                    campaign_run_id,
                    export_name,
                    schedule_name,
                    domain,
                    int(started_by_agent),
                ),
            )
            if domain is not None:
                search_index.refresh_account(db, space_id, domain)
            db.executemany(
                "INSERT INTO gtm_digest_deals(run_id, figure, position,"
                " deal_json) VALUES (?,?,?,?)",
                (
                    (run_id, figure, position, deal)
                    for figure, deals in enumerate(digest_deals or [])
                    for position, deal in enumerate(deals)
                ),
            )
            db.execute("COMMIT")
        return self.get_run(run_id)

    def count_running(self) -> int:
        with self._connect() as db:
            (running,) = db.execute(
                "SELECT COUNT(*) FROM playbook_runs WHERE state=?",
                (RunState.RUNNING.value,),
            ).fetchone()
        return running

    def finish_run(self, run_id: str, result: PlaybookRun) -> RunRecord:
        """Store a run result; a completed run also queues its pending item.

        Only a run that is still ``running`` changes: when the run was
        cancelled (or failed) first, the result and its item are dropped.
        A run in a Space is checked against the Space's send policy as it is
        now, in the same transaction, so a policy saved while the run was
        researching still applies to its draft."""
        now = _now().isoformat()
        state = (
            RunState.COMPLETED
            if result.status.value == "completed"
            else RunState.FAILED
        )
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute(
                "SELECT request_json, space_id, account_domain"
                " FROM playbook_runs WHERE id=? AND state=?",
                (run_id, RunState.RUNNING.value),
            ).fetchone()
            space_id = row["space_id"] if row is not None else None
            if space_id is not None and result.review_item is not None:
                # A battlecard or launch kit has no contact; recheck_output
                # leaves a draft or sequence without one unchanged.
                contact = _contact_of(row["request_json"])
                policy = self._space_settings(db, space_id).send_policy
                result = recheck_output(result, contact, policy)
            updated = db.execute(
                "UPDATE playbook_runs SET state=?, result_json=?, updated_at=?"
                " WHERE id=? AND state=?",
                (
                    state.value,
                    result.model_dump_json(),
                    now,
                    run_id,
                    RunState.RUNNING.value,
                ),
            ).rowcount
            if updated and result.review_item is not None:
                if result.review_item.status is not ReviewStatus.PENDING:
                    db.execute("ROLLBACK")
                    raise ValueError("a new review item must be pending")
                db.execute(
                    "INSERT OR IGNORE INTO review_items(id, run_id, status,"
                    " item_json, created_at, space_id) VALUES (?,?,?,?,?,?)",
                    (
                        result.review_item.id,
                        run_id,
                        ReviewStatus.PENDING.value,
                        result.review_item.model_dump_json(),
                        now,
                        space_id,
                    ),
                )
                search_index.refresh_draft(db, result.review_item.id)
            if updated and row["account_domain"] is not None:
                search_index.refresh_account(
                    db, space_id, row["account_domain"]
                )
            db.execute("COMMIT")
        return self.get_run(run_id)

    def fail_run(self, run_id: str, error: str) -> bool:
        """Mark a running run failed. Returns False (and changes nothing)
        when the run already ended."""
        with self._connect() as db:
            cursor = db.execute(
                "UPDATE playbook_runs SET state=?, error=?, updated_at=?"
                " WHERE id=? AND state=?",
                (
                    RunState.FAILED.value,
                    error,
                    _now().isoformat(),
                    run_id,
                    RunState.RUNNING.value,
                ),
            )
            return cursor.rowcount > 0

    def cancel_run(self, run_id: str) -> RunRecord:
        """Mark a running run cancelled, atomically.

        Raises RunNotFoundError for an unknown run and RunNotRunningError
        when the run already ended (whichever terminal state was written
        first wins)."""
        with self._connect() as db:
            cursor = db.execute(
                "UPDATE playbook_runs SET state=?, error=?, updated_at=?"
                " WHERE id=? AND state=?",
                (
                    RunState.CANCELLED.value,
                    CANCELLED_ERROR,
                    _now().isoformat(),
                    run_id,
                    RunState.RUNNING.value,
                ),
            )
            changed = cursor.rowcount > 0
        record = self.get_run(run_id)  # RunNotFoundError
        if not changed:
            raise RunNotRunningError(run_id)
        return record

    def fail_interrupted(self) -> int:
        """Runs still 'running' when the Brain starts were cut off by a restart."""
        with self._connect() as db:
            cursor = db.execute(
                "UPDATE playbook_runs SET state=?, error=?, updated_at=?"
                " WHERE state=?",
                (
                    RunState.FAILED.value,
                    "interrupted by a Brain restart",
                    _now().isoformat(),
                    RunState.RUNNING.value,
                ),
            )
            return cursor.rowcount

    def interrupt_firings(self) -> int:
        """Schedule firings still 'running' when the Brain starts: the task
        that waited for their run is gone (ADR 0011)."""
        with self._connect() as db:
            return db.execute(
                "UPDATE gtm_schedule_firings SET state='interrupted',"
                " ended_at=? WHERE state='running'",
                (_now().isoformat(),),
            ).rowcount

    @staticmethod
    def _run_from_row(row: sqlite3.Row) -> RunRecord:
        return RunRecord(
            id=row["id"],
            playbook_id=row["playbook_id"],
            space_id=row["space_id"],
            state=RunState(row["state"]),
            request=json.loads(row["request_json"]),
            result=(
                PlaybookRun.model_validate_json(row["result_json"])
                if row["result_json"]
                else None
            ),
            error=row["error"],
            created_at=datetime.fromisoformat(row["created_at"]),
            updated_at=datetime.fromisoformat(row["updated_at"]),
            campaign_id=row["campaign_id"],
            export_name=row["export_name"],
            schedule_name=row["schedule_name"],
            started_by_agent=bool(row["started_by_agent"]),
        )

    def get_run(self, run_id: str) -> RunRecord:
        with self._connect() as db:
            row = db.execute(
                "SELECT * FROM playbook_runs WHERE id=?", (run_id,)
            ).fetchone()
        if row is None:
            raise RunNotFoundError(run_id)
        return self._run_from_row(row)

    def list_runs(
        self,
        limit: int = 100,
        *,
        space_id: str | None = None,
        include_no_space: bool = False,
        playbook_id: str | None = None,
    ) -> list[RunRecord]:
        """Newest runs first. With ``space_id`` only that Space's runs, with
        ``include_no_space`` the runs that have no Space too (or alone), and
        with ``playbook_id`` only that playbook's runs."""
        where, args = _space_filter("space_id", space_id, include_no_space)
        if playbook_id is not None:
            where += " AND playbook_id=?"
            args = [*args, playbook_id]
        with self._connect() as db:
            rows = db.execute(
                f"SELECT * FROM playbook_runs WHERE 1=1{where}"  # nosec B608
                " ORDER BY created_at DESC, id LIMIT ?",
                (*args, limit),
            ).fetchall()
        return [self._run_from_row(row) for row in rows]

    # -- review items --------------------------------------------------
    @staticmethod
    def _item_from_row(row: sqlite3.Row) -> ReviewItemRecord:
        return ReviewItemRecord(
            run_id=row["run_id"],
            space_id=row["space_id"],
            item=ReviewItem.model_validate_json(row["item_json"]),
            created_at=datetime.fromisoformat(row["created_at"]),
            campaign_id=(
                row["campaign_id"] if "campaign_id" in row.keys() else None
            ),
            started_by_agent=bool(
                "started_by_agent" in row.keys() and row["started_by_agent"]
            ),
        )

    def get_review_item(self, item_id: str) -> ReviewItemRecord:
        with self._connect() as db:
            row = db.execute(
                "SELECT * FROM review_items WHERE id=?", (item_id,)
            ).fetchone()
        if row is None:
            raise ReviewItemNotFoundError(item_id)
        return self._item_from_row(row)

    def list_review_items(
        self,
        status: ReviewStatus | None = None,
        limit: int = 200,
        *,
        space_id: str | None = None,
        include_no_space: bool = False,
    ) -> list[ReviewItemRecord]:
        query = "SELECT * FROM review_items WHERE 1=1"
        args: list[object] = []
        if status is not None:
            query += " AND status=?"
            args.append(status.value)
        where, space_args = _space_filter(
            "space_id", space_id, include_no_space
        )
        query += where + " ORDER BY created_at DESC, id LIMIT ?"
        args.extend(space_args)
        args.append(limit)
        with self._connect() as db:
            rows = db.execute(query, args).fetchall()
        return [self._item_from_row(row) for row in rows]

    def list_review_views(
        self,
        status: ReviewStatus | None = None,
        limit: int = 200,
        *,
        space_id: str | None = None,
        include_no_space: bool = False,
        run_ids: Sequence[str] | None = None,
    ) -> list[tuple[ReviewItemRecord, PlaybookRun | None]]:
        """Review items with their run's result, in one query (no N+1).
        With ``run_ids``, every item of those runs: the limit doesn't
        apply."""
        query = (
            "SELECT i.run_id, i.space_id, i.item_json, i.created_at,"
            " r.result_json, r.campaign_id, r.started_by_agent"
            " FROM review_items i"
            " LEFT JOIN playbook_runs r ON r.id = i.run_id WHERE 1=1"
        )
        args: list[object] = []
        if status is not None:
            query += " AND i.status=?"
            args.append(status.value)
        where, space_args = _space_filter(
            "i.space_id", space_id, include_no_space
        )
        args.extend(space_args)
        if run_ids is not None:
            wanted = list(dict.fromkeys(run_ids))
            where += f" AND i.run_id IN ({','.join('?' * len(wanted))})"
            args.extend(wanted)
            limit = -1
        query += where + " ORDER BY i.created_at DESC, i.id LIMIT ?"
        args.append(limit)
        with self._connect() as db:
            rows = db.execute(query, args).fetchall()
        return [
            (
                self._item_from_row(row),
                PlaybookRun.model_validate_json(row["result_json"])
                if row["result_json"]
                else None,
            )
            for row in rows
        ]

    def decide(self, item_id: str, revision: int, decision) -> ReviewItem:
        """Apply ``decision(item) -> item`` atomically.

        ``decision`` is the libs ``approve``/``reject`` partially applied. It
        raises ReviewError for a decided item or a failing check, and the
        item must still be at ``revision`` (no edit saved or discarded since
        the caller loaded it); otherwise nothing is written.
        """
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                row = db.execute(
                    "SELECT * FROM review_items WHERE id=?", (item_id,)
                ).fetchone()
                if row is None:
                    raise ReviewItemNotFoundError(item_id)
                current = ReviewItem.model_validate_json(row["item_json"])
                if current.status is ReviewStatus.PENDING:
                    require_revision(current, revision)
                decided = decision(current)
                db.execute(
                    "UPDATE review_items SET status=?, item_json=?, decided_at=?"
                    " WHERE id=? AND status=?",
                    (
                        decided.status.value,
                        decided.model_dump_json(),
                        (decided.decided_at or _now()).isoformat(),
                        item_id,
                        ReviewStatus.PENDING.value,
                    ),
                )
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
        return decided

    def save_edit(self, item_id: str, revision: int, change) -> PlaybookRun:
        """Apply ``change(run, contact, policy) -> run`` to a pending item's
        run (the libs ``apply_edit`` or ``discard_edit`` partially applied)
        and write the run and its review item in one transaction.

        The policy is the Space's current send policy, or for a run without
        a Space the one it was started with. Raises ReviewItemNotFoundError,
        or ReviewError for a decided item, a stale ``revision`` or an edit
        the libs refuse; then nothing is written.
        """
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                row = db.execute(
                    "SELECT i.item_json, i.run_id, r.request_json, r.result_json,"
                    " r.space_id FROM review_items i"
                    " JOIN playbook_runs r ON r.id = i.run_id WHERE i.id=?",
                    (item_id,),
                ).fetchone()
                if row is None or not row["result_json"]:
                    raise ReviewItemNotFoundError(item_id)
                item = ReviewItem.model_validate_json(row["item_json"])
                if item.status is not ReviewStatus.PENDING:
                    raise ReviewError(
                        f"review item {item_id!r} is already {item.status.value}"
                    )
                require_revision(item, revision)
                run = PlaybookRun.model_validate_json(row["result_json"])
                run = run.model_copy(update={"review_item": item})
                if row["space_id"] is not None:
                    policy = self._space_settings(
                        db, row["space_id"]
                    ).send_policy
                else:
                    policy = _policy_of(row["request_json"])
                run = change(run, _contact_of(row["request_json"]), policy)
                assert run.review_item is not None
                db.execute(
                    "UPDATE review_items SET item_json=? WHERE id=? AND status=?",
                    (
                        run.review_item.model_dump_json(),
                        item_id,
                        ReviewStatus.PENDING.value,
                    ),
                )
                db.execute(
                    "UPDATE playbook_runs SET result_json=? WHERE id=?",
                    (run.model_dump_json(), row["run_id"]),
                )
                search_index.refresh_draft(db, item_id)
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
        return run

    # -- Space usage ---------------------------------------------------
    def space_usage(self, space_id: str) -> SpaceUsage:
        """Runs by state, drafts by status and distinct accounts in one
        Space, read in one transaction so the counts agree."""
        return self._usage(space_id)

    def no_space_usage(self) -> SpaceUsage:
        """The same counts for the runs that have no Space (No Space)."""
        return self._usage(None)

    def _usage(self, space_id: str | None) -> SpaceUsage:
        where, args = _space_filter(
            "space_id", space_id, include_no_space=space_id is None
        )
        with self._connect() as db:
            db.execute("BEGIN")
            try:
                run_counts = _counts(
                    db.execute(
                        "SELECT state AS key, COUNT(*) AS n FROM playbook_runs"
                        f" WHERE 1=1{where} GROUP BY state",  # nosec B608
                        args,
                    ),
                    {state.value for state in RunState},
                )
                draft_counts = _counts(
                    db.execute(
                        "SELECT status AS key, COUNT(*) AS n FROM review_items"
                        f" WHERE 1=1{where} GROUP BY status",  # nosec B608
                        args,
                    ),
                    {status.value for status in ReviewStatus},
                )
                (accounts,) = db.execute(
                    "SELECT COUNT(DISTINCT account_domain) FROM playbook_runs"
                    f" WHERE 1=1{where}",  # nosec B608
                    args,
                ).fetchone()
            finally:
                db.execute("COMMIT")
        return SpaceUsage(
            space_id=space_id,
            accounts=accounts,
            runs=RunCounts(**run_counts),
            drafts=DraftCounts(**draft_counts),
        )

    # -- imported accounts ---------------------------------------------
    @staticmethod
    def _run_domains(db: sqlite3.Connection, space_id: str) -> set[str]:
        """The domains the Space's runs name."""
        return {
            row["account_domain"]
            for row in db.execute(
                "SELECT DISTINCT account_domain FROM playbook_runs"
                " WHERE space_id=? AND account_domain IS NOT NULL",
                (space_id,),
            )
        }

    @staticmethod
    def _account_from_row(row: sqlite3.Row) -> AccountRecord:
        return AccountRecord(
            id=row["id"],
            space_id=row["space_id"],
            domain=row["domain"],
            import_id=row["import_id"],
            created_at=datetime.fromisoformat(row["created_at"]),
            source=row["source"],
            campaigns=row["campaigns"] if "campaigns" in row.keys() else 0,
        )

    def import_accounts(
        self, space_id: str, rows: Sequence[ImportRow]
    ) -> ImportResult:
        """Add each domain the Space doesn't have yet, imported or
        researched, in one transaction."""
        import_id = uuid.uuid4().hex[:12]
        now = _now().isoformat()
        added = 0
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                researched = self._run_domains(db, space_id)
                for row in rows:
                    if row.domain in researched:
                        continue
                    inserted = db.execute(
                        "INSERT OR IGNORE INTO accounts"
                        "(id, space_id, domain, import_id, created_at)"
                        " VALUES (?,?,?,?,?)",
                        (
                            uuid.uuid4().hex[:12],
                            space_id,
                            row.domain,
                            import_id,
                            now,
                        ),
                    ).rowcount
                    if inserted:
                        search_index.refresh_account(db, space_id, row.domain)
                    added += inserted
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
        return ImportResult(
            import_id=import_id, added=added, existing=len(rows) - added
        )

    def undo_import(self, import_id: str) -> tuple[int, int]:
        """Remove the accounts an import added, except those a run in their
        Space names. Returns how many were removed and kept."""
        removed = kept = 0
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                rows = db.execute(
                    "SELECT * FROM accounts WHERE import_id=?", (import_id,)
                ).fetchall()
                researched: dict[str, set[str]] = {}
                for row in rows:
                    space_id = row["space_id"]
                    if space_id not in researched:
                        researched[space_id] = self._run_domains(db, space_id)
                    if row["domain"] in researched[space_id]:
                        kept += 1
                        continue
                    db.execute("DELETE FROM accounts WHERE id=?", (row["id"],))
                    db.execute(
                        "DELETE FROM gtm_contacts WHERE space_id=? AND domain=?",
                        (space_id, row["domain"]),
                    )
                    self._drop_from_campaigns(db, space_id, row["domain"])
                    search_index.refresh_account(db, space_id, row["domain"])
                    removed += 1
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
        return removed, kept

    @staticmethod
    def _drop_from_campaigns(
        db: sqlite3.Connection, space_id: str, domain: str
    ) -> None:
        """An account leaving the Space leaves every campaign, and its
        waiting place in a campaign run (C-3)."""
        db.execute(
            "DELETE FROM gtm_campaign_accounts WHERE domain=? AND campaign_id"
            " IN (SELECT id FROM gtm_campaigns WHERE space_id=?)",
            (domain, space_id),
        )
        db.execute(
            "DELETE FROM gtm_campaign_run_accounts WHERE domain=?"
            " AND state='waiting' AND campaign_run_id IN"
            " (SELECT id FROM gtm_campaign_runs WHERE space_id=?)",
            (domain, space_id),
        )

    def list_accounts(
        self, space_id: str | None = None, domain: str | None = None
    ) -> list[AccountRecord]:
        """Imported accounts, newest first; every Space's without
        ``space_id``; with ``domain``, only that account's rows."""
        query = (
            "SELECT a.*, (SELECT COUNT(*) FROM gtm_campaign_accounts ca"
            " JOIN gtm_campaigns c ON c.id = ca.campaign_id"
            " WHERE c.space_id = a.space_id AND ca.domain = a.domain)"
            " AS campaigns FROM accounts a"
        )
        args: list[object] = []
        if space_id is not None:
            query += " WHERE a.space_id=?"
            args.append(space_id)
        if domain is not None:
            query += " AND a.domain=?" if args else " WHERE a.domain=?"
            args.append(domain)
        with self._connect() as db:
            rows = db.execute(
                query + " ORDER BY created_at DESC, domain", args
            ).fetchall()
        return [self._account_from_row(row) for row in rows]

    def remove_account(self, account_id: str) -> None:
        """Remove an imported account. Raises AccountNotFoundError, or
        AccountHasRunsError when a run in its Space names its domain."""
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                row = db.execute(
                    "SELECT * FROM accounts WHERE id=?", (account_id,)
                ).fetchone()
                if row is None:
                    raise AccountNotFoundError(account_id)
                if row["domain"] in self._run_domains(db, row["space_id"]):
                    raise AccountHasRunsError(account_id)
                db.execute("DELETE FROM accounts WHERE id=?", (account_id,))
                db.execute(
                    "DELETE FROM gtm_contacts WHERE space_id=? AND domain=?",
                    (row["space_id"], row["domain"]),
                )
                self._drop_from_campaigns(db, row["space_id"], row["domain"])
                search_index.refresh_account(
                    db, row["space_id"], row["domain"]
                )
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")

    # -- Space settings ------------------------------------------------
    @staticmethod
    def _space_settings(
        db: sqlite3.Connection, space_id: str
    ) -> SpaceSettingsRecord:
        row = db.execute(
            "SELECT * FROM space_settings WHERE space_id=?", (space_id,)
        ).fetchone()
        if row is None:
            record = SpaceSettingsRecord(space_id=space_id)
        else:
            record = SpaceSettingsRecord(
                **json.loads(row["settings_json"]),
                space_id=space_id,
                revision=row["revision"],
                updated_at=datetime.fromisoformat(row["updated_at"]),
            )
        # The suppression list lives in its own table; checks read it
        # through the policy, which never saves it with the settings.
        record.send_policy.suppressed = frozenset(
            entry
            for (entry,) in db.execute(
                "SELECT entry FROM gtm_suppressions WHERE space_id=?",
                (space_id,),
            )
        )
        return record

    def get_space_settings(self, space_id: str) -> SpaceSettingsRecord:
        """The Space's saved settings, or the defaults (revision 0)."""
        with self._connect() as db:
            return self._space_settings(db, space_id)

    def save_space_settings(
        self, space_id: str, settings: SpaceSettings
    ) -> tuple[SpaceSettingsRecord, int]:
        """Replace the Space's settings and check its pending items again
        against the new send policy, in one transaction. Returns the saved
        record and how many pending items were checked again."""
        now = _now().isoformat()
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                db.execute(
                    "INSERT INTO space_settings"
                    "(space_id, settings_json, revision, updated_at)"
                    " VALUES (?,?,1,?) ON CONFLICT(space_id) DO UPDATE SET"
                    " settings_json=excluded.settings_json,"
                    " revision=space_settings.revision+1,"
                    " updated_at=excluded.updated_at",
                    (space_id, settings.model_dump_json(), now),
                )
                rechecked = self._recheck_pending(
                    db,
                    "i.space_id=?",
                    [space_id],
                    self._space_settings(db, space_id).send_policy,
                )
                record = self._space_settings(db, space_id)
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
        return record, rechecked

    def move_runs(
        self,
        space_id: str,
        run_ids: Sequence[str] = (),
        *,
        domains: Sequence[str] | None = None,
        all_accounts: bool = False,
    ) -> tuple[int, int]:
        """Move runs that have no Space, with their review items, into a
        Space, and check their pending items against its send policy.

        The runs are ``run_ids``; or, with ``domains``, every No Space run
        of those accounts; or, with ``all_accounts``, every No Space run
        that names an account. The Brain resolves them in the move's
        transaction (L-4).

        All or nothing: an unknown run raises RunNotFoundError and a run in
        another Space raises RunInOtherSpaceError, and then nothing moves.
        Runs already in this Space are left as they are. Returns how many
        runs moved and how many pending items were checked again."""
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                if domains is not None or all_accounts:
                    run_ids = self._no_space_runs(db, domains)
                wanted = list(dict.fromkeys(run_ids))
                if not wanted:
                    db.execute("ROLLBACK")
                    return 0, 0
                # The ids go in a temporary table: Move all can name more
                # runs than SQLite takes as parameters.
                db.execute(
                    "CREATE TEMP TABLE IF NOT EXISTS gtm_moving"
                    " (id TEXT PRIMARY KEY)"
                )
                db.execute("DELETE FROM temp.gtm_moving")
                db.executemany(
                    "INSERT INTO temp.gtm_moving VALUES (?)",
                    [(run_id,) for run_id in wanted],
                )
                ids = "SELECT id FROM temp.gtm_moving"
                rows = db.execute(
                    f"SELECT id, space_id FROM playbook_runs WHERE id IN ({ids})"  # nosec B608
                ).fetchall()
                found = {row["id"]: row["space_id"] for row in rows}
                missing = [run_id for run_id in wanted if run_id not in found]
                if missing:
                    raise RunNotFoundError(missing[0])
                elsewhere = [
                    run_id
                    for run_id, current in found.items()
                    if current is not None and current != space_id
                ]
                if elsewhere:
                    raise RunInOtherSpaceError(elsewhere[0])
                # Runs already in this Space stay as they are.
                db.execute(
                    "DELETE FROM temp.gtm_moving WHERE id IN (SELECT id FROM"
                    " playbook_runs WHERE space_id IS NOT NULL)"
                )
                moved = sum(current is None for current in found.values())
                rechecked = 0
                if moved:
                    db.execute(
                        "UPDATE playbook_runs SET space_id=?"
                        f" WHERE id IN ({ids})",  # nosec B608
                        [space_id],
                    )
                    db.execute(
                        "UPDATE review_items SET space_id=?"
                        f" WHERE run_id IN ({ids})",  # nosec B608
                        [space_id],
                    )
                    db.execute(
                        "UPDATE gtm_search_rows SET space_id=?"
                        " WHERE kind='draft' AND ref IN (SELECT id FROM"
                        f" review_items WHERE run_id IN ({ids}))",  # nosec B608
                        [space_id],
                    )
                    for (domain,) in db.execute(
                        "SELECT DISTINCT account_domain FROM playbook_runs"
                        f" WHERE id IN ({ids})"  # nosec B608
                        " AND account_domain IS NOT NULL"
                    ).fetchall():
                        search_index.refresh_account(db, None, domain)
                        search_index.refresh_account(db, space_id, domain)
                    policy = self._space_settings(db, space_id).send_policy
                    rechecked = self._recheck_pending(
                        db, f"i.run_id IN ({ids})", [], policy
                    )
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
        return moved, rechecked

    @staticmethod
    def _no_space_runs(
        db: sqlite3.Connection, domains: Sequence[str] | None
    ) -> list[str]:
        """The No Space runs of ``domains``, or of every account."""
        query = (
            "SELECT id FROM playbook_runs WHERE space_id IS NULL"
            " AND account_domain IS NOT NULL"
        )
        args: list[object] = []
        if domains is not None:
            wanted = list(dict.fromkeys(domains))
            if not wanted:
                return []
            query += f" AND account_domain IN ({','.join('?' * len(wanted))})"
            args = list(wanted)
        return [row["id"] for row in db.execute(query, args)]

    @staticmethod
    def _recheck_pending(
        db: sqlite3.Connection,
        where: str,
        args: list[object],
        policy: SendPolicy,
    ) -> int:
        """Check the matching pending items again against ``policy``, inside
        the caller's transaction. Decided items keep the checks they were
        decided with. Returns how many items were checked."""
        rows = db.execute(
            "SELECT i.id, i.item_json, r.id AS run_id, r.request_json,"
            " r.result_json FROM review_items i"
            " JOIN playbook_runs r ON r.id = i.run_id"
            f" WHERE i.status=? AND r.result_json IS NOT NULL AND {where}",  # nosec B608
            [ReviewStatus.PENDING.value, *args],
        ).fetchall()
        checked = 0
        for row in rows:
            contact = _contact_of(row["request_json"])
            item = ReviewItem.model_validate_json(row["item_json"])
            result = PlaybookRun.model_validate_json(row["result_json"])
            personal = result.draft is not None or result.sequence is not None
            if personal and contact is None:
                continue
            before = result.model_copy(update={"review_item": item})
            result = recheck_output(before, contact, policy)
            # recheck_output returns the run itself when nothing could be
            # checked (no brief or no output); that item isn't counted.
            if result is before or result.review_item is None:
                continue
            db.execute(
                "UPDATE review_items SET item_json=? WHERE id=? AND status=?",
                (
                    result.review_item.model_dump_json(),
                    row["id"],
                    ReviewStatus.PENDING.value,
                ),
            )
            db.execute(
                "UPDATE playbook_runs SET result_json=? WHERE id=?",
                (result.model_dump_json(), row["run_id"]),
            )
            checked += 1
        return checked


def _counts(rows: Iterator[sqlite3.Row], known: set[str]) -> dict[str, int]:
    """``key``/``n`` rows to counts by key, with their ``total``. A key this
    code does not know counts toward the total only."""
    counts = {"total": 0}
    for row in rows:
        if row["key"] in known:
            counts[row["key"]] = row["n"]
        counts["total"] += row["n"]
    return counts


def _policy_of(request_json: str | None) -> SendPolicy:
    """The send policy a run without a Space was started with."""
    try:
        policy = json.loads(request_json or "{}").get("send_policy")
        return SendPolicy.model_validate(policy) if policy else SendPolicy()
    except (ValueError, ValidationError):
        return SendPolicy()


def _contact_of(request_json: str | None) -> Contact | None:
    """The contact a run was started for; None for rows without one."""
    try:
        contact = json.loads(request_json or "{}").get("contact")
        return Contact.model_validate(contact) if contact else None
    except (ValueError, ValidationError):
        return None
