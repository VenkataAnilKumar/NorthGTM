# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Search rows for global search and the Accounts search box (ADR 0012).

``gtm_search_rows`` holds one row per account, per claim of each account's
newest brief and per draft, in each scope (a Space, or null for No Space).
``text`` is case-folded, so a case-folded query matches it with ``LIKE``
whatever the script. The store calls these helpers inside the transaction
of the change they follow, so a row never lags its source.
"""

from __future__ import annotations

import json
import sqlite3
import uuid

from northgtm_gtm import normalize_domain

SCHEMA = """
CREATE TABLE IF NOT EXISTS gtm_account_names (
    space_id TEXT NOT NULL,
    domain TEXT NOT NULL,
    name TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (space_id, domain)
);
CREATE TABLE IF NOT EXISTS gtm_search_rows (
    id TEXT PRIMARY KEY,
    space_id TEXT,
    kind TEXT NOT NULL,
    ref TEXT NOT NULL,
    domain TEXT,
    text TEXT NOT NULL,
    title TEXT NOT NULL,
    at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS gtm_search_rows_scope
    ON gtm_search_rows(space_id, kind, at);
CREATE INDEX IF NOT EXISTS gtm_search_rows_domain
    ON gtm_search_rows(domain, kind);
CREATE INDEX IF NOT EXISTS gtm_search_rows_ref ON gtm_search_rows(ref);
"""

INDEXES = """
CREATE INDEX IF NOT EXISTS playbook_runs_account
    ON playbook_runs(space_id, account_domain, created_at, id);
CREATE INDEX IF NOT EXISTS playbook_runs_page
    ON playbook_runs(space_id, created_at, id);
CREATE INDEX IF NOT EXISTS playbook_runs_domain
    ON playbook_runs(account_domain, created_at, id);
CREATE INDEX IF NOT EXISTS review_items_page
    ON review_items(space_id, status, created_at, id);
"""


def fold(text: str) -> str:
    return text.casefold()


def like_pattern(query: str) -> str:
    """A ``LIKE … ESCAPE '\\'`` pattern that matches ``query`` anywhere,
    case-folded, with ``%``, ``_`` and ``\\`` taken literally."""
    escaped = (
        fold(query)
        .replace("\\", "\\\\")
        .replace("%", "\\%")
        .replace("_", "\\_")
    )
    return f"%{escaped}%"


def matching_domains(
    db: sqlite3.Connection, space_id: str, query: str
) -> set[str]:
    """The Space's accounts whose website or name contains ``query``."""
    return {
        row["ref"]
        for row in db.execute(
            "SELECT ref FROM gtm_search_rows WHERE kind='account'"
            " AND space_id=? AND text LIKE ? ESCAPE '\\'",
            (space_id, like_pattern(query)),
        )
    }


def account_domain(request_json: str | None) -> str | None:
    """A run's normalised ``inputs.company_domain``; None without one."""
    try:
        inputs = json.loads(request_json or "{}").get("inputs") or {}
    except (ValueError, AttributeError):
        return None
    if not isinstance(inputs, dict):
        return None
    return normalize_domain(str(inputs.get("company_domain") or "")) or None


def draft_title(subject: str | None, body: str) -> str:
    """A draft's subject, else its first line, as global search shows it."""
    if subject and subject.strip():
        return subject.strip()
    return body.strip().split("\n")[0].strip()


def refresh_account(
    db: sqlite3.Connection, space_id: str | None, domain: str
) -> None:
    """Rebuild the account row and the claim rows of ``domain`` in one
    scope. An account exists there when a run in the scope names it or, in
    a Space, when it was imported; otherwise its rows are deleted."""
    db.execute(
        "DELETE FROM gtm_search_rows WHERE domain=? AND space_id IS ?"
        " AND kind IN ('account', 'claim')",
        (domain, space_id),
    )
    (run_at,) = db.execute(
        "SELECT MAX(created_at) FROM playbook_runs"
        " WHERE space_id IS ? AND account_domain=?",
        (space_id, domain),
    ).fetchone()
    imported_at = None
    name = ""
    if space_id is not None:
        row = db.execute(
            "SELECT created_at FROM accounts WHERE space_id=? AND domain=?",
            (space_id, domain),
        ).fetchone()
        imported_at = row["created_at"] if row else None
        named = db.execute(
            "SELECT name FROM gtm_account_names WHERE space_id=? AND domain=?",
            (space_id, domain),
        ).fetchone()
        name = named["name"] if named else ""
    at = run_at or imported_at
    if at is None:
        return
    _insert(
        db, space_id, "account", domain, domain, f"{domain}\n{name}", name, at
    )
    brief_run = db.execute(
        "SELECT id, created_at, json_extract(result_json, '$.brief.claims')"
        " AS claims FROM playbook_runs WHERE space_id IS ? AND account_domain=?"
        " AND json_type(result_json, '$.brief') = 'object'"
        " ORDER BY created_at DESC, id DESC LIMIT 1",
        (space_id, domain),
    ).fetchone()
    if brief_run is None:
        return
    for claim in json.loads(brief_run["claims"] or "[]"):
        text = str(claim.get("text") or "").strip()
        if text:
            _insert(
                db,
                space_id,
                "claim",
                f"{brief_run['id']}:{claim.get('id', '')}",
                domain,
                text,
                text,
                brief_run["created_at"],
            )


def refresh_draft(db: sqlite3.Connection, item_id: str) -> None:
    """Replace the draft row of a review item: its current draft (the edit
    when there is one), in the item's scope. Items without a draft (a
    sequence, battlecard, launch kit or digest) have none."""
    db.execute(
        "DELETE FROM gtm_search_rows WHERE kind='draft' AND ref=?", (item_id,)
    )
    row = db.execute(
        "SELECT i.space_id, i.created_at, r.result_json, r.account_domain"
        " FROM review_items i JOIN playbook_runs r ON r.id = i.run_id"
        " WHERE i.id=?",
        (item_id,),
    ).fetchone()
    if row is None or not row["result_json"]:
        return
    result = json.loads(row["result_json"])
    output = result.get("edit") or result
    draft = output.get("draft")
    if not draft:
        return
    subject = draft.get("subject")
    body = str(draft.get("body") or "")
    title = draft_title(subject, body)
    if not title:
        return
    brief = result.get("brief") or {}
    domain = row["account_domain"] or normalize_domain(
        str(brief.get("account_id") or draft.get("account_id") or "")
    )
    _insert(
        db,
        row["space_id"],
        "draft",
        item_id,
        domain or None,
        f"{subject or ''}\n{body}",
        title,
        row["created_at"],
    )


def _insert(
    db: sqlite3.Connection,
    space_id: str | None,
    kind: str,
    ref: str,
    domain: str | None,
    text: str,
    title: str,
    at: str,
) -> None:
    db.execute(
        "INSERT INTO gtm_search_rows(id, space_id, kind, ref, domain, text,"
        " title, at) VALUES (?,?,?,?,?,?,?,?)",
        (uuid.uuid4().hex, space_id, kind, ref, domain, fold(text), title, at),
    )


def backfill(db: sqlite3.Connection, *, runs: bool, rows: bool) -> None:
    """Fill ``account_domain`` on every run (``runs``) and the search rows
    for every account and item (``rows``), inside the caller's
    transaction. Each runs once: the first time a Brain with this code
    opens the file."""
    if runs:
        db.executemany(
            "UPDATE playbook_runs SET account_domain=? WHERE id=?",
            [
                (account_domain(row["request_json"]), row["id"])
                for row in db.execute(
                    "SELECT id, request_json FROM playbook_runs"
                )
            ],
        )
    if not rows:
        return
    db.execute("DELETE FROM gtm_search_rows")
    scopes = db.execute(
        "SELECT DISTINCT space_id, account_domain AS domain FROM playbook_runs"
        " WHERE account_domain IS NOT NULL"
        " UNION SELECT space_id, domain FROM accounts"
    ).fetchall()
    for scope in scopes:
        refresh_account(db, scope["space_id"], scope["domain"])
    for (item_id,) in db.execute("SELECT id FROM review_items").fetchall():
        refresh_draft(db, item_id)
