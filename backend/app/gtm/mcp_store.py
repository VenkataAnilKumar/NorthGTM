# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""MCP server settings, allowed Spaces, call log and daily run count, per
signed-in account (ADR 0014). The token is kept only as its SHA-256 and
last 4 characters."""

from __future__ import annotations

import hashlib
import hmac
import secrets
import uuid
from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel

from app.gtm.store import GtmStore

DEFAULT_PORT = 5100
DEFAULT_DAILY_LIMIT = 20
MIN_PORT, MAX_PORT = 1024, 65535
MIN_DAILY_LIMIT, MAX_DAILY_LIMIT = 1, 500
CALLS_KEPT = 500

CallResult = Literal["ok", "refused", "failed"]


class McpSettings(BaseModel):
    enabled: bool = False
    port: int = DEFAULT_PORT
    daily_limit: int = DEFAULT_DAILY_LIMIT
    token_last4: str | None = None
    token_created_at: datetime | None = None
    has_token: bool = False


class McpCall(BaseModel):
    id: str
    at: datetime
    tool: str
    space_id: str | None = None
    result: CallResult
    reason: str | None = None
    run_id: str | None = None
    campaign_run_id: str | None = None
    campaign_id: str | None = None


class DailyLimitError(Exception):
    """Starting ``wanted`` runs would pass today's limit."""

    def __init__(self, limit: int, left: int, wanted: int) -> None:
        super().__init__(limit, left, wanted)
        self.limit = limit
        self.left = left
        self.wanted = wanted


def _now() -> datetime:
    return datetime.now(UTC)


def local_day() -> str:
    """Today on this computer's clock, which is when the limit resets."""
    return datetime.now().astimezone().date().isoformat()


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class McpStore:
    def __init__(self, store: GtmStore) -> None:
        self._store = store

    # -- settings -------------------------------------------------------
    def settings(self, account: str) -> McpSettings:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT * FROM gtm_mcp_settings WHERE account_scope_digest=?",
                (account,),
            ).fetchone()
        if row is None:
            return McpSettings()
        return McpSettings(
            enabled=bool(row["enabled"]),
            port=row["port"],
            daily_limit=row["daily_limit"],
            token_last4=row["token_last4"],
            token_created_at=row["token_created_at"],
            has_token=row["token_sha256"] is not None,
        )

    def save_settings(
        self, account: str, enabled: bool, port: int, daily_limit: int
    ) -> McpSettings:
        with self._store._connect() as db:
            db.execute(
                "INSERT INTO gtm_mcp_settings(account_scope_digest, enabled,"
                " port, daily_limit, updated_at) VALUES (?,?,?,?,?)"
                " ON CONFLICT(account_scope_digest) DO UPDATE SET"
                " enabled=excluded.enabled, port=excluded.port,"
                " daily_limit=excluded.daily_limit,"
                " updated_at=excluded.updated_at",
                (account, int(enabled), port, daily_limit, _now().isoformat()),
            )
        return self.settings(account)

    def boot_port(self) -> tuple[str, int] | None:
        """The account and port of the most recently updated settings that
        are on: where the server listens before the app's first runtime."""
        with self._store._connect() as db:
            row = db.execute(
                "SELECT account_scope_digest, port FROM gtm_mcp_settings"
                " WHERE enabled=1 ORDER BY updated_at DESC LIMIT 1"
            ).fetchone()
        return (row["account_scope_digest"], row["port"]) if row else None

    # -- token ----------------------------------------------------------
    def new_token(self, account: str) -> tuple[str, McpSettings]:
        """A new token, replacing any earlier one. Returned only here."""
        token = secrets.token_urlsafe(32)
        now = _now().isoformat()
        with self._store._connect() as db:
            db.execute(
                "INSERT INTO gtm_mcp_settings(account_scope_digest, port,"
                " daily_limit, token_sha256, token_last4, token_created_at,"
                " updated_at) VALUES (?,?,?,?,?,?,?)"
                " ON CONFLICT(account_scope_digest) DO UPDATE SET"
                " token_sha256=excluded.token_sha256,"
                " token_last4=excluded.token_last4,"
                " token_created_at=excluded.token_created_at",
                (
                    account,
                    DEFAULT_PORT,
                    DEFAULT_DAILY_LIMIT,
                    _digest(token),
                    token[-4:],
                    now,
                    now,
                ),
            )
        return token, self.settings(account)

    def token_matches(self, account: str, token: str) -> bool:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT token_sha256 FROM gtm_mcp_settings"
                " WHERE account_scope_digest=?",
                (account,),
            ).fetchone()
        if row is None or row["token_sha256"] is None:
            return False
        return hmac.compare_digest(row["token_sha256"], _digest(token))

    # -- Spaces ---------------------------------------------------------
    def spaces(self, account: str) -> list[str]:
        with self._store._connect() as db:
            rows = db.execute(
                "SELECT space_id FROM gtm_mcp_spaces"
                " WHERE account_scope_digest=? ORDER BY space_id",
                (account,),
            ).fetchall()
        return [row["space_id"] for row in rows]

    def set_spaces(self, account: str, space_ids: list[str]) -> None:
        with self._store._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            db.execute(
                "DELETE FROM gtm_mcp_spaces WHERE account_scope_digest=?",
                (account,),
            )
            db.executemany(
                "INSERT INTO gtm_mcp_spaces(account_scope_digest, space_id)"
                " VALUES (?,?)",
                [(account, space_id) for space_id in dict.fromkeys(space_ids)],
            )
            db.execute("COMMIT")

    def keep_spaces(self, account: str, active: set[str]) -> None:
        """Untick Spaces no longer active (archived, legacy or deleted), so
        one unarchived comes back unticked."""
        gone = [s for s in self.spaces(account) if s not in active]
        if not gone:
            return
        with self._store._connect() as db:
            db.executemany(
                "DELETE FROM gtm_mcp_spaces"
                " WHERE account_scope_digest=? AND space_id=?",
                [(account, space_id) for space_id in gone],
            )

    # -- call log -------------------------------------------------------
    def log_call(
        self,
        account: str,
        tool: str,
        space_id: str | None,
        result: CallResult,
        reason: str | None = None,
        run_id: str | None = None,
        campaign_run_id: str | None = None,
        campaign_id: str | None = None,
    ) -> None:
        with self._store._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            db.execute(
                "INSERT INTO gtm_mcp_calls(id, account_scope_digest, at,"
                " tool, space_id, result, reason, run_id, campaign_run_id,"
                " campaign_id) VALUES (?,?,?,?,?,?,?,?,?,?)",
                (
                    uuid.uuid4().hex,
                    account,
                    _now().isoformat(),
                    tool,
                    space_id,
                    result,
                    reason,
                    run_id,
                    campaign_run_id,
                    campaign_id,
                ),
            )
            db.execute(
                "DELETE FROM gtm_mcp_calls WHERE account_scope_digest=?"
                " AND id NOT IN (SELECT id FROM gtm_mcp_calls"
                " WHERE account_scope_digest=? ORDER BY at DESC, rowid DESC"
                " LIMIT ?)",
                (account, account, CALLS_KEPT),
            )
            db.execute("COMMIT")

    def calls(
        self, account: str, after: tuple[str, str] | None, limit: int
    ) -> list[McpCall]:
        """Newest first; ``after`` is the (at, id) of the last call shown."""
        query = "SELECT * FROM gtm_mcp_calls WHERE account_scope_digest=?"
        args: list[object] = [account]
        if after is not None:
            query += " AND (at < ? OR (at = ? AND id < ?))"
            args += [after[0], after[0], after[1]]
        query += " ORDER BY at DESC, id DESC LIMIT ?"
        args.append(limit)
        with self._store._connect() as db:
            rows = db.execute(query, args).fetchall()
        return [McpCall.model_validate(dict(row)) for row in rows]

    # -- daily limit ----------------------------------------------------
    def used_today(self, account: str) -> int:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT runs FROM gtm_mcp_usage"
                " WHERE account_scope_digest=? AND day=?",
                (account, local_day()),
            ).fetchone()
        return row["runs"] if row else 0

    def reserve(self, account: str, wanted: int) -> str:
        """Count ``wanted`` runs against today's limit, or raise
        DailyLimitError counting nothing. Returns the day to release."""
        day = local_day()
        with self._store._connect() as db:
            db.execute("BEGIN IMMEDIATE")
            try:
                row = db.execute(
                    "SELECT daily_limit FROM gtm_mcp_settings"
                    " WHERE account_scope_digest=?",
                    (account,),
                ).fetchone()
                limit = row["daily_limit"] if row else DEFAULT_DAILY_LIMIT
                used = db.execute(
                    "SELECT runs FROM gtm_mcp_usage"
                    " WHERE account_scope_digest=? AND day=?",
                    (account, day),
                ).fetchone()
                left = limit - (used["runs"] if used else 0)
                if wanted > left:
                    raise DailyLimitError(limit, max(left, 0), wanted)
                db.execute(
                    "INSERT INTO gtm_mcp_usage(account_scope_digest, day,"
                    " runs) VALUES (?,?,?) ON CONFLICT(account_scope_digest,"
                    " day) DO UPDATE SET runs = runs + excluded.runs",
                    (account, day, wanted),
                )
            except BaseException:
                db.execute("ROLLBACK")
                raise
            db.execute("COMMIT")
        return day

    def release(self, account: str, day: str, count: int) -> None:
        """Give back runs reserved for a start that failed."""
        with self._store._connect() as db:
            db.execute(
                "UPDATE gtm_mcp_usage SET runs = MAX(runs - ?, 0)"
                " WHERE account_scope_digest=? AND day=?",
                (count, account, day),
            )
