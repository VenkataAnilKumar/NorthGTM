# ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""Links from a Session (backend: Project) to the GTM thing it is about.

A link says "this Session in this Space is about account acme.example". It
lives in the GTM database, next to runs and review items; the Session itself
is never changed. ``project_id`` and ``space_id`` are stored exactly as given:
they are other stores' identifiers, so this module never rewrites them.
"""

from __future__ import annotations

import sqlite3
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints

SCHEMA = """
CREATE TABLE IF NOT EXISTS session_links (
    space_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    ref TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (space_id, project_id, kind, ref)
);
CREATE INDEX IF NOT EXISTS session_links_ref ON session_links(kind, ref);
"""

# Only accounts can be linked today; campaigns come later.
SessionLinkKind = Literal["account"]

# Identifiers are opaque: no stripping or case change, only a sane length.
Identifier = Annotated[str, StringConstraints(min_length=1, max_length=200)]
# An account ref is its company domain, which the UI already normalises.
AccountRef = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, min_length=1, max_length=253
    ),
]


class CreateSessionLinkRequest(BaseModel):
    space_id: Identifier
    project_id: Identifier
    kind: SessionLinkKind = "account"
    ref: AccountRef


class SessionLink(BaseModel):
    space_id: str
    project_id: str
    kind: SessionLinkKind
    ref: str
    created_at: datetime


class SessionLinkStore:
    def __init__(self, path: Path) -> None:
        self._path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as db:
            db.executescript(SCHEMA)

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        db = sqlite3.connect(self._path, timeout=10, isolation_level=None)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA journal_mode=WAL")
        try:
            yield db
        finally:
            db.close()

    @staticmethod
    def _from_row(row: sqlite3.Row) -> SessionLink:
        return SessionLink(
            space_id=row["space_id"],
            project_id=row["project_id"],
            kind=row["kind"],
            ref=row["ref"],
            created_at=datetime.fromisoformat(row["created_at"]),
        )

    def create(self, request: CreateSessionLinkRequest) -> SessionLink:
        """Store a link; storing the same link again returns the first one."""
        key = (request.space_id, request.project_id, request.kind, request.ref)
        with self._connect() as db:
            db.execute(
                "INSERT OR IGNORE INTO session_links"
                "(space_id, project_id, kind, ref, created_at)"
                " VALUES (?,?,?,?,?)",
                (*key, datetime.now(UTC).isoformat()),
            )
            row = db.execute(
                "SELECT * FROM session_links WHERE space_id=? AND project_id=?"
                " AND kind=? AND ref=?",
                key,
            ).fetchone()
        return self._from_row(row)

    def delete(self, request: CreateSessionLinkRequest) -> bool:
        """Remove one link, for a Session that was never created. Returns
        False when there was no such link."""
        with self._connect() as db:
            cursor = db.execute(
                "DELETE FROM session_links WHERE space_id=? AND project_id=?"
                " AND kind=? AND ref=?",
                (
                    request.space_id,
                    request.project_id,
                    request.kind,
                    request.ref,
                ),
            )
            return cursor.rowcount > 0

    def is_account_session(self, *, space_id: str, project_id: str) -> bool:
        """True when this Session is linked to at least one account."""
        with self._connect() as db:
            row = db.execute(
                "SELECT 1 FROM session_links WHERE space_id=? AND project_id=?"
                " AND kind='account' LIMIT 1",
                (space_id, project_id),
            ).fetchone()
        return row is not None

    def list_links(
        self,
        *,
        space_id: str | None = None,
        kind: SessionLinkKind | None = None,
        ref: str | None = None,
        limit: int = 500,
    ) -> list[SessionLink]:
        """Links, newest first, narrowed by any filter that is given."""
        clauses: list[str] = []
        args: list[object] = []
        for column, value in (("space_id", space_id), ("kind", kind)):
            if value is not None:
                clauses.append(f"{column}=?")
                args.append(value)
        if ref is not None:
            clauses.append("ref=?")
            args.append(ref.strip().lower())
        query = "SELECT * FROM session_links"
        if clauses:
            query += " WHERE " + " AND ".join(clauses)
        query += " ORDER BY created_at DESC, project_id LIMIT ?"
        args.append(limit)
        with self._connect() as db:
            rows = db.execute(query, args).fetchall()
        return [self._from_row(row) for row in rows]


_store: SessionLinkStore | None = None
_store_lock = threading.Lock()


def get_session_link_store() -> SessionLinkStore:
    """The link store, in the same database file as GTM runs."""
    global _store
    with _store_lock:
        if _store is None:
            from app.gtm.service import default_db_path

            _store = SessionLinkStore(default_db_path())
        return _store


def is_account_session(*, space_id: str, project_id: str) -> bool:
    """True when the Session (backend: Project) is about an account.

    The Brain's permission gate calls this for every tool call, so an
    account Session runs in **Ask me first** and its send-capable tools wait
    for a person. Errors propagate: the caller decides how to fail closed.
    """
    return get_session_link_store().is_account_session(
        space_id=space_id, project_id=project_id
    )
