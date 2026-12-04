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

"""SQLite persistence for GTM playbook runs and review items.

One file, separate from the RunJournal. Review decisions are made inside a
single immediate transaction, so two reviewers cannot both decide an item,
and a decision is final (the libs ``approve``/``reject`` reject re-decisions).
"""

from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from enum import StrEnum
from pathlib import Path

from northgtm_gtm import PlaybookRun, ReviewItem, ReviewStatus
from pydantic import BaseModel, Field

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
"""


class RunState(StrEnum):
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"


class RunRecord(BaseModel):
    """A stored run: what was asked, how it is going, and the result."""

    id: str
    playbook_id: str
    state: RunState
    request: dict
    result: PlaybookRun | None = None
    error: str | None = Field(
        default=None,
        description="Why the run failed outside the playbook itself.",
    )
    created_at: datetime
    updated_at: datetime


class ReviewItemRecord(BaseModel):
    run_id: str
    item: ReviewItem
    created_at: datetime


class ReviewItemNotFoundError(KeyError):
    pass


class RunNotFoundError(KeyError):
    pass


def _now() -> datetime:
    return datetime.now(UTC)


class GtmStore:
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
        db.execute("PRAGMA foreign_keys=ON")
        try:
            yield db
        finally:
            db.close()

    # -- runs ----------------------------------------------------------
    def create_run(
        self, run_id: str, playbook_id: str, request: dict
    ) -> RunRecord:
        import json

        now = _now().isoformat()
        with self._connect() as db:
            db.execute(
                "INSERT INTO playbook_runs"
                "(id, playbook_id, state, request_json, created_at, updated_at)"
                " VALUES (?,?,?,?,?,?)",
                (
                    run_id,
                    playbook_id,
                    RunState.RUNNING.value,
                    json.dumps(request),
                    now,
                    now,
                ),
            )
        return self.get_run(run_id)

    def finish_run(self, run_id: str, result: PlaybookRun) -> RunRecord:
        """Store a run result; a completed run also queues its pending item."""
        now = _now().isoformat()
        state = (
            RunState.COMPLETED
            if result.status.value == "completed"
            else RunState.FAILED
        )
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            db.execute(
                "UPDATE playbook_runs SET state=?, result_json=?, updated_at=?"
                " WHERE id=? AND state=?",
                (
                    state.value,
                    result.model_dump_json(),
                    now,
                    run_id,
                    RunState.RUNNING.value,
                ),
            )
            if result.review_item is not None:
                if result.review_item.status is not ReviewStatus.PENDING:
                    db.execute("ROLLBACK")
                    raise ValueError("a new review item must be pending")
                db.execute(
                    "INSERT OR IGNORE INTO review_items"
                    "(id, run_id, status, item_json, created_at) VALUES (?,?,?,?,?)",
                    (
                        result.review_item.id,
                        run_id,
                        ReviewStatus.PENDING.value,
                        result.review_item.model_dump_json(),
                        now,
                    ),
                )
            db.execute("COMMIT")
        return self.get_run(run_id)

    def fail_run(self, run_id: str, error: str) -> None:
        with self._connect() as db:
            db.execute(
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

    @staticmethod
    def _run_from_row(row: sqlite3.Row) -> RunRecord:
        import json

        return RunRecord(
            id=row["id"],
            playbook_id=row["playbook_id"],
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
        )

    def get_run(self, run_id: str) -> RunRecord:
        with self._connect() as db:
            row = db.execute(
                "SELECT * FROM playbook_runs WHERE id=?", (run_id,)
            ).fetchone()
        if row is None:
            raise RunNotFoundError(run_id)
        return self._run_from_row(row)

    def list_runs(self, limit: int = 100) -> list[RunRecord]:
        with self._connect() as db:
            rows = db.execute(
                "SELECT * FROM playbook_runs ORDER BY created_at DESC, id LIMIT ?",
                (limit,),
            ).fetchall()
        return [self._run_from_row(row) for row in rows]

    # -- review items --------------------------------------------------
    @staticmethod
    def _item_from_row(row: sqlite3.Row) -> ReviewItemRecord:
        return ReviewItemRecord(
            run_id=row["run_id"],
            item=ReviewItem.model_validate_json(row["item_json"]),
            created_at=datetime.fromisoformat(row["created_at"]),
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
        self, status: ReviewStatus | None = None, limit: int = 200
    ) -> list[ReviewItemRecord]:
        query = "SELECT * FROM review_items"
        args: list[object] = []
        if status is not None:
            query += " WHERE status=?"
            args.append(status.value)
        query += " ORDER BY created_at DESC, id LIMIT ?"
        args.append(limit)
        with self._connect() as db:
            rows = db.execute(query, args).fetchall()
        return [self._item_from_row(row) for row in rows]

    def list_review_views(
        self, status: ReviewStatus | None = None, limit: int = 200
    ) -> list[tuple[ReviewItemRecord, PlaybookRun | None]]:
        """Review items with their run's result, in one query (no N+1)."""
        query = (
            "SELECT i.run_id, i.item_json, i.created_at, r.result_json "
            "FROM review_items i LEFT JOIN playbook_runs r ON r.id = i.run_id"
        )
        args: list[object] = []
        if status is not None:
            query += " WHERE i.status=?"
            args.append(status.value)
        query += " ORDER BY i.created_at DESC, i.id LIMIT ?"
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

    def decide(self, item_id: str, decision) -> ReviewItem:
        """Apply ``decision(item) -> item`` atomically.

        ``decision`` is the libs ``approve``/``reject`` partially applied. It
        raises ReviewError for a decided item or a failing check, and then
        nothing is written.
        """
        with self._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                row = db.execute(
                    "SELECT * FROM review_items WHERE id=?", (item_id,)
                ).fetchone()
                if row is None:
                    raise ReviewItemNotFoundError(item_id)
                decided = decision(
                    ReviewItem.model_validate_json(row["item_json"])
                )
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
