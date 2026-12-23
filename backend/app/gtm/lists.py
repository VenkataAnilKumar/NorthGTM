# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Paged and counted lists, and global search, over a Space or No Space
(ADR 0012).

Every page is newest first after a cursor, ``(created_at, id)`` for runs
and items and ``(at, domain)`` for accounts, so a record added between two
requests doesn't repeat a row or push one out. A scope is a Space id, or
None for No Space.
"""

from __future__ import annotations

import sqlite3
from collections.abc import Sequence
from datetime import datetime

from northgtm_gtm import PlaybookRun, ReviewStatus
from pydantic import BaseModel, Field

from app.gtm.search_index import fold, like_pattern
from app.gtm.store import (
    AccountRecord,
    GtmStore,
    ReviewItemRecord,
    RunRecord,
    RunState,
    _space_filter,
)

MAX_PAGE = 1000


class RunSummary(BaseModel):
    """An account's latest run, with its brief's counts."""

    id: str
    state: RunState
    playbook_id: str
    campaign_id: str | None = None
    started_by_agent: bool = False
    created_at: datetime
    error: str | None = None
    signals: int = 0
    sources: int = 0
    claims: int = 0
    unknowns: int = 0


class AccountRow(BaseModel):
    """One account in a scope: researched, imported, or both."""

    domain: str
    name: str | None = Field(
        default=None, description="The HubSpot company name, when stored."
    )
    at: datetime = Field(
        description="The latest run's start, or the import for an account "
        "never researched."
    )
    run_count: int
    latest: RunSummary | None = None
    imported: AccountRecord | None = None


class SearchAccount(BaseModel):
    domain: str
    name: str | None = None
    space_id: str | None = None
    at: datetime


class SearchClaim(BaseModel):
    run_id: str
    claim_id: str
    domain: str
    text: str
    space_id: str | None = None
    at: datetime


class SearchDraft(BaseModel):
    item_id: str
    domain: str | None = None
    title: str
    status: ReviewStatus
    space_id: str | None = None
    at: datetime


class SearchResults(BaseModel):
    accounts: list[SearchAccount]
    claims: list[SearchClaim]
    drafts: list[SearchDraft]


def _listed(q: str | None, every: bool) -> str:
    """The scope's accounts as ``(domain, at, runs)`` rows: every domain a
    run names, and every imported domain without a run. With ``every``, the
    accounts researched in any Space or No Space, one row per domain, as
    **Accounts** lists them when no Space is set up. With ``q``, only those
    whose account search row contains ``:pattern``. Named parameters:
    ``:scope`` and ``:pattern``."""
    scope = "1=1" if every else "space_id IS :scope"
    sql = (
        "WITH listed AS ("
        " SELECT account_domain AS domain, MAX(created_at) AS at,"
        " COUNT(*) AS runs FROM playbook_runs"
        f" WHERE {scope} AND account_domain IS NOT NULL"  # nosec B608
        " GROUP BY account_domain"
    )
    if not every:
        sql += (
            " UNION ALL"
            " SELECT domain, created_at, 0 FROM accounts"
            " WHERE space_id IS :scope AND domain NOT IN (SELECT"
            " account_domain FROM playbook_runs WHERE space_id IS :scope"
            " AND account_domain IS NOT NULL)"
        )
    sql += ") SELECT domain, at, runs FROM listed WHERE 1=1"
    if q:
        sql += (
            " AND domain IN (SELECT ref FROM gtm_search_rows"
            f" WHERE kind='account' AND {scope}"  # nosec B608
            " AND text LIKE :pattern ESCAPE '\\')"
        )
    return sql


class ListStore:
    def __init__(self, store: GtmStore) -> None:
        self._store = store

    # -- accounts ------------------------------------------------------
    def account_rows(
        self,
        space_id: str | None,
        q: str | None,
        after: tuple[str, str] | None,
        limit: int,
        *,
        every: bool = False,
    ) -> tuple[list[AccountRow], int]:
        """A page of the scope's accounts, newest event first, and how many
        there are (matching ``q``) in all. ``every`` lists every Space's
        researched accounts and ignores ``space_id``."""
        listed = _listed(q, every)
        args: dict[str, object] = {
            "scope": space_id,
            "pattern": like_pattern(q) if q else None,
            "limit": limit,
        }
        page = listed
        if after is not None:
            page += " AND (at < :at OR (at = :at AND domain < :domain))"
            args["at"], args["domain"] = after
        with self._store._connect() as db:
            db.execute("BEGIN")
            try:
                (total,) = db.execute(
                    f"SELECT COUNT(*) FROM ({listed})",  # nosec B608
                    args,
                ).fetchone()
                rows = db.execute(
                    page + " ORDER BY at DESC, domain DESC LIMIT :limit", args
                ).fetchall()
                result = self._account_rows(db, space_id, rows, every)
            finally:
                db.execute("COMMIT")
        return result, total

    def _account_rows(
        self,
        db: sqlite3.Connection,
        space_id: str | None,
        rows: Sequence[sqlite3.Row],
        every: bool,
    ) -> list[AccountRow]:
        domains = [row["domain"] for row in rows]
        imported: dict[str, AccountRecord] = {}
        names: dict[str, str] = {}
        if space_id is not None and domains:
            marks = ",".join("?" * len(domains))
            for account in db.execute(
                "SELECT a.*, (SELECT COUNT(*) FROM gtm_campaign_accounts ca"
                " JOIN gtm_campaigns c ON c.id = ca.campaign_id"
                " WHERE c.space_id = a.space_id AND ca.domain = a.domain)"
                f" AS campaigns FROM accounts a WHERE a.space_id=?"
                f" AND a.domain IN ({marks})",  # nosec B608
                [space_id, *domains],
            ):
                imported[account["domain"]] = GtmStore._account_from_row(
                    account
                )
            names = {
                named["domain"]: named["name"]
                for named in db.execute(
                    "SELECT domain, name FROM gtm_account_names"
                    f" WHERE space_id=? AND domain IN ({marks})",  # nosec B608
                    [space_id, *domains],
                )
            }
        out: list[AccountRow] = []
        for row in rows:
            latest = None
            if row["runs"]:
                latest = self._latest(db, space_id, row["domain"], every)
            out.append(
                AccountRow(
                    domain=row["domain"],
                    name=names.get(row["domain"]),
                    at=datetime.fromisoformat(row["at"]),
                    run_count=row["runs"],
                    latest=latest,
                    imported=imported.get(row["domain"]),
                )
            )
        return out

    @staticmethod
    def _latest(
        db: sqlite3.Connection, space_id: str | None, domain: str, every: bool
    ) -> RunSummary | None:
        # Two forms, not "(? OR space_id IS ?)": that OR keeps SQLite off
        # the playbook_runs_account index and scans every run per row.
        scope, args = (
            ("1=1", (domain,))
            if every
            else ("space_id IS ?", (space_id, domain))
        )
        run = db.execute(
            "SELECT id, state, playbook_id, campaign_id, started_by_agent,"
            " created_at, error,"
            " json_array_length(result_json, '$.brief.signals') AS signals,"
            " json_array_length(result_json, '$.brief.sources') AS sources,"
            " json_array_length(result_json, '$.brief.claims') AS claims,"
            " json_array_length(result_json, '$.brief.unknowns') AS unknowns"
            f" FROM playbook_runs WHERE {scope} AND account_domain=?"  # nosec B608
            " ORDER BY created_at DESC, id DESC LIMIT 1",
            args,
        ).fetchone()
        if run is None:
            return None
        return RunSummary(
            id=run["id"],
            state=RunState(run["state"]),
            playbook_id=run["playbook_id"],
            campaign_id=run["campaign_id"],
            started_by_agent=bool(run["started_by_agent"]),
            created_at=datetime.fromisoformat(run["created_at"]),
            error=run["error"],
            signals=run["signals"] or 0,
            sources=run["sources"] or 0,
            claims=run["claims"] or 0,
            unknowns=run["unknowns"] or 0,
        )

    # -- runs ----------------------------------------------------------
    def runs_page(
        self,
        space_id: str | None,
        include_no_space: bool,
        *,
        playbook_id: str | None,
        account_domain: str | None,
        after: tuple[str, str] | None,
        limit: int,
    ) -> tuple[list[RunRecord], int]:
        where, args = _space_filter("space_id", space_id, include_no_space)
        if playbook_id is not None:
            where += " AND playbook_id=?"
            args.append(playbook_id)
        if account_domain is not None:
            where += " AND account_domain=?"
            args.append(account_domain)
        base = f" FROM playbook_runs WHERE 1=1{where}"
        page_where, page_args = _after_sql("created_at", "id", after)
        with self._store._connect() as db:
            db.execute("BEGIN")
            try:
                (total,) = db.execute(
                    "SELECT COUNT(*)" + base, args
                ).fetchone()
                rows = db.execute(
                    "SELECT *"
                    + base
                    + page_where
                    + " ORDER BY created_at DESC, id DESC LIMIT ?",
                    [*args, *page_args, limit],
                ).fetchall()
            finally:
                db.execute("COMMIT")
        return [GtmStore._run_from_row(row) for row in rows], total

    # -- review items --------------------------------------------------
    def review_page(
        self,
        space_id: str | None,
        include_no_space: bool,
        status: ReviewStatus,
        after: tuple[str, str] | None,
        limit: int,
    ) -> tuple[list[tuple[ReviewItemRecord, PlaybookRun | None]], int]:
        where, args = _space_filter("i.space_id", space_id, include_no_space)
        base = (
            " FROM review_items i LEFT JOIN playbook_runs r ON r.id = i.run_id"
            f" WHERE i.status=?{where}"
        )
        args = [status.value, *args]
        page_where, page_args = _after_sql("i.created_at", "i.id", after)
        with self._store._connect() as db:
            db.execute("BEGIN")
            try:
                (total,) = db.execute(
                    "SELECT COUNT(*)" + base, args
                ).fetchone()
                rows = db.execute(
                    "SELECT i.run_id, i.space_id, i.item_json, i.created_at,"
                    " r.result_json, r.campaign_id, r.started_by_agent"
                    + base
                    + page_where
                    + " ORDER BY i.created_at DESC, i.id DESC LIMIT ?",
                    [*args, *page_args, limit],
                ).fetchall()
            finally:
                db.execute("COMMIT")
        return [
            (
                GtmStore._item_from_row(row),
                PlaybookRun.model_validate_json(row["result_json"])
                if row["result_json"]
                else None,
            )
            for row in rows
        ], total

    # -- global search -------------------------------------------------
    def search(
        self, space_id: str | None, q: str, limit: int
    ) -> SearchResults:
        """Accounts, claims and drafts containing ``q`` in one Space, or in
        every Space and No Space without ``space_id``. Accounts whose
        website or name starts with ``q`` come first; then newest first. An
        empty ``q`` gives the newest of each. An account in several scopes
        is listed once, from its newest."""
        pattern = like_pattern(q)
        start = fold(q)
        scope = " AND s.space_id=?" if space_id is not None else ""
        named_scope = " AND s.space_id=:scope" if space_id is not None else ""
        scope_args: list[object] = [space_id] if space_id is not None else []
        with self._store._connect() as db:
            db.execute("BEGIN")
            try:
                accounts = db.execute(
                    # SQLite takes the bare columns from the row with the
                    # MAX, so each account comes from its newest scope.
                    "SELECT s.ref, s.title, s.space_id, s.text, MAX(s.at) AS at"  # nosec B608
                    " FROM gtm_search_rows s WHERE s.kind='account'"
                    + named_scope
                    + " AND s.text LIKE :pattern ESCAPE '\\' GROUP BY s.ref"
                    # The text is the folded domain, a line break and the
                    # folded name: a match at either start comes first.
                    " ORDER BY (substr(text, 1, :n) = :start"
                    " OR substr(text, length(ref) + 2, :n) = :start) DESC,"
                    " at DESC, ref LIMIT :limit",
                    {
                        "scope": space_id,
                        "pattern": pattern,
                        "n": len(start),
                        "start": start,
                        "limit": limit,
                    },
                ).fetchall()
                claims = db.execute(
                    "SELECT s.ref, s.domain, s.title, s.space_id, s.at FROM"  # nosec B608
                    " gtm_search_rows s WHERE s.kind='claim'"
                    + scope
                    + " AND s.text LIKE ? ESCAPE '\\'"
                    " ORDER BY s.at DESC, s.ref LIMIT ?",
                    [*scope_args, pattern, limit],
                ).fetchall()
                drafts = db.execute(
                    "SELECT s.ref, s.domain, s.title, s.space_id, s.at,"  # nosec B608
                    " i.status FROM gtm_search_rows s"
                    " JOIN review_items i ON i.id = s.ref"
                    " WHERE s.kind='draft'"
                    + scope
                    + " AND s.text LIKE ? ESCAPE '\\'"
                    " ORDER BY s.at DESC, s.ref LIMIT ?",
                    [*scope_args, pattern, limit],
                ).fetchall()
            finally:
                db.execute("COMMIT")
        return SearchResults(
            accounts=[
                SearchAccount(
                    domain=row["ref"],
                    name=row["title"] or None,
                    space_id=row["space_id"],
                    at=datetime.fromisoformat(row["at"]),
                )
                for row in accounts
            ],
            claims=[
                SearchClaim(
                    run_id=row["ref"].partition(":")[0],
                    claim_id=row["ref"].partition(":")[2],
                    domain=row["domain"],
                    text=row["title"],
                    space_id=row["space_id"],
                    at=datetime.fromisoformat(row["at"]),
                )
                for row in claims
            ],
            drafts=[
                SearchDraft(
                    item_id=row["ref"],
                    domain=row["domain"],
                    title=row["title"],
                    status=ReviewStatus(row["status"]),
                    space_id=row["space_id"],
                    at=datetime.fromisoformat(row["at"]),
                )
                for row in drafts
            ],
        )


def _after_sql(
    at_column: str, id_column: str, after: tuple[str, str] | None
) -> tuple[str, list[object]]:
    if after is None:
        return "", []
    return (
        f" AND ({at_column} < ? OR ({at_column} = ? AND {id_column} < ?))",
        [after[0], after[0], after[1]],
    )
