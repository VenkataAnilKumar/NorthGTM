# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Campaigns: named lists of accounts in a Space, and a playbook run over
every account on one (ADR 0009).

A campaign run is queued here, in the Brain. Each account still gets its own
playbook run, started through the same path as a run a person starts, and
its own review item. The model and search settings of a campaign run live in
this process's memory only; after a restart the run is paused until a person
resumes it with the model now selected in the app.
"""

from __future__ import annotations

import asyncio
import json
import logging
import sqlite3
import uuid
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Literal

from northgtm_gtm import (
    Contact,
    PlaybookRun,
    ReviewStatus,
    Seniority,
    normalize_domain,
)
from northgtm_gtm.campaigns import (
    match_contact,
    parse_title_words,
    raised_seniority,
)
from pydantic import BaseModel, Field

from app.gtm import search_index
from app.gtm.hubspot_store import StoredContact
from app.gtm.store import (
    CampaignAccountGoneError,
    GtmStore,
    ReviewItemRecord,
    RunNotRunningError,
    RunState,
    SpaceClosingError,
    TooManyRunsError,
)

if TYPE_CHECKING:
    from app.gtm.search_tool import SearchSettings
    from app.gtm.service import GtmService, ModelSettings

logger = logging.getLogger(__name__)

# The playbooks about one account (C-4).
CAMPAIGN_PLAYBOOKS = ("account-outreach", "outbound-sequence")
MAX_CAMPAIGN_ACCOUNTS = 1_000
PAGE_LIMIT = 100

CampaignRunState = Literal["running", "paused", "finished", "cancelled"]
PausedBy = Literal["person", "restart"]
Scope = Literal["all", "without_draft"]
AccountState = Literal[
    "waiting",
    "researching",
    "in_review",
    "approved",
    "rejected",
    "failed",
    "cancelled",
    "no_match",
    "not_run",
]


class CampaignNotFoundError(LookupError):
    pass


class CampaignRunNotFoundError(LookupError):
    pass


class CampaignNameTakenError(ValueError):
    pass


class CampaignFullError(ValueError):
    """Adding would pass 1,000 accounts; nothing was added."""

    def __init__(self, current: int, adding: int) -> None:
        super().__init__(f"{current} + {adding} > {MAX_CAMPAIGN_ACCOUNTS}")
        self.current = current
        self.adding = adding


class NotInSpaceError(ValueError):
    """A domain to add isn't an account in the campaign's Space."""


class CampaignRunActiveError(ValueError):
    """The campaign already has a running or paused run."""


class CampaignRunStateError(ValueError):
    """The campaign run isn't in a state that allows this."""


class NoMatchingContactError(ValueError):
    """No account in the run's scope has a matching contact."""


class MoreAccountsMatchError(ValueError):
    """More accounts match than the caller allowed for."""

    def __init__(self) -> None:
        super().__init__(
            "More accounts match now than a moment ago. Start the run again."
        )


class CampaignCounts(BaseModel):
    waiting: int = 0
    researching: int = 0
    in_review: int = 0
    approved: int = 0
    rejected: int = 0
    failed: int = 0
    cancelled: int = 0
    no_match: int = 0


class CampaignRun(BaseModel):
    id: str
    campaign_id: str
    campaign_name: str
    space_id: str
    playbook_id: str
    state: CampaignRunState
    paused_by: PausedBy | None = None
    model_platform: str
    model_type: str
    created_at: datetime
    updated_at: datetime
    ended_at: datetime | None = None
    counts: CampaignCounts
    done: int = Field(description="Accounts whose run ended.")
    total: int = Field(
        description="Accounts the run started with a matching contact."
    )
    schedule_name: str | None = Field(
        default=None,
        description="The schedule that started the run; null when a person "
        "started it.",
    )
    started_by_agent: bool = Field(
        default=False,
        description="True when an agent started the run over MCP.",
    )


class Campaign(BaseModel):
    id: str
    space_id: str
    name: str
    created_at: datetime
    updated_at: datetime
    accounts: int
    latest_run: CampaignRun | None = None


class CampaignContact(BaseModel):
    name: str
    title: str | None = None
    email: str | None = None
    seniority: Seniority


class CampaignAccount(BaseModel):
    domain: str
    added_at: datetime
    state: AccountState
    contact: CampaignContact | None = None
    run_id: str | None = None
    reason: str | None = None


class CampaignAccountPage(BaseModel):
    accounts: list[CampaignAccount]
    total: int
    next_after: int | None = Field(
        default=None, description="Cursor for the next page; null at the end."
    )


class Preview(BaseModel):
    total: int = Field(description="Accounts in the run's scope.")
    matched: int
    unmatched: int
    researched_before: int = Field(
        description="Accounts in scope with a completed run in the Space."
    )
    without_draft: int = Field(
        description="Accounts with no completed run from this campaign."
    )
    slots: int = Field(description="Runs the campaign starts at once.")


class RunSettings(BaseModel):
    """What a campaign run starts each account with, besides the model."""

    playbook_id: str
    persona: str
    angle: str
    title_words: list[str]
    seniority: Seniority
    scope: Scope


def _now() -> str:
    return datetime.now(UTC).isoformat()


def name_key(name: str) -> str:
    return name.strip().casefold()


def campaign_slots(cap: int) -> int:
    """Runs a campaign starts at once: one fewer than the cap, so a person
    can still start research by hand, but at least one (C-8)."""
    return max(1, cap - 1)


def _shown_state(row: sqlite3.Row) -> tuple[AccountState, str | None]:
    """An account's state in a campaign run, from its row and its run."""
    state = row["state"]
    if state in ("waiting", "no_match", "cancelled"):
        return state, None
    if state == "start_failed":
        return "failed", row["error"]
    run_state = row["run_state"]
    if run_state == RunState.RUNNING.value:
        return "researching", None
    if run_state == RunState.CANCELLED.value:
        return "cancelled", None
    item = row["item_status"]
    if run_state == RunState.COMPLETED.value and item is not None:
        return {
            ReviewStatus.PENDING.value: "in_review",
            ReviewStatus.APPROVED.value: "approved",
            ReviewStatus.REJECTED.value: "rejected",
        }[item], None
    reason = row["run_error"]
    if row["result_json"]:
        reason = (
            PlaybookRun.model_validate_json(row["result_json"]).reason
            or reason
        )
    return "failed", reason


_RUN_ROWS = (
    "SELECT ra.*, p.state AS run_state, p.error AS run_error,"
    " CASE WHEN p.state='failed' THEN p.result_json END AS result_json,"
    " i.status AS item_status FROM gtm_campaign_run_accounts ra"
    " LEFT JOIN playbook_runs p ON p.id = ra.run_id"
    " LEFT JOIN review_items i ON i.run_id = ra.run_id"
)


class CampaignStore:
    def __init__(self, store: GtmStore) -> None:
        self._store = store

    def _write(self):
        from app.gtm.hubspot_store import _Transaction

        return _Transaction(self._store)

    # -- accounts in a Space -------------------------------------------
    def _space_domains(
        self, db: sqlite3.Connection, space_id: str, q: str | None = None
    ) -> set[str]:
        """The Space's accounts, imported or researched; with ``q``, only
        those whose website or HubSpot company name contains it (L-3)."""
        imported = {
            row["domain"]
            for row in db.execute(
                "SELECT domain FROM accounts WHERE space_id=?", (space_id,)
            )
        }
        domains = imported | self._store._run_domains(db, space_id)
        if q:
            domains &= search_index.matching_domains(db, space_id, q)
        return domains

    def count_space_accounts(self, space_id: str, q: str | None = None) -> int:
        with self._store._connect() as db:
            return len(self._space_domains(db, space_id, q))

    # -- campaigns -----------------------------------------------------
    def _campaign_row(self, db: sqlite3.Connection, campaign_id: str):
        row = db.execute(
            "SELECT c.*, (SELECT COUNT(*) FROM gtm_campaign_accounts a"
            " WHERE a.campaign_id = c.id) AS accounts"
            " FROM gtm_campaigns c WHERE c.id=?",
            (campaign_id,),
        ).fetchone()
        if row is None:
            raise CampaignNotFoundError(campaign_id)
        return row

    def _campaign(self, db: sqlite3.Connection, row: sqlite3.Row) -> Campaign:
        latest = db.execute(
            "SELECT id FROM gtm_campaign_runs WHERE campaign_id=?"
            " ORDER BY created_at DESC, id DESC LIMIT 1",
            (row["id"],),
        ).fetchone()
        return Campaign(
            id=row["id"],
            space_id=row["space_id"],
            name=row["name"],
            created_at=row["created_at"],
            updated_at=row["updated_at"],
            accounts=row["accounts"],
            latest_run=self._run(db, latest["id"]) if latest else None,
        )

    def get(self, campaign_id: str) -> Campaign:
        with self._store._connect() as db:
            return self._campaign(db, self._campaign_row(db, campaign_id))

    def list(self, space_id: str) -> list[Campaign]:
        with self._store._connect() as db:
            rows = db.execute(
                "SELECT c.*, (SELECT COUNT(*) FROM gtm_campaign_accounts a"
                " WHERE a.campaign_id = c.id) AS accounts"
                " FROM gtm_campaigns c WHERE c.space_id=?"
                " ORDER BY c.created_at DESC, c.id DESC",
                (space_id,),
            ).fetchall()
            return [self._campaign(db, row) for row in rows]

    def create(
        self,
        space_id: str,
        name: str,
        domains: Sequence[str] = (),
        all_in_space: bool = False,
        q: str | None = None,
        except_domains: Sequence[str] = (),
    ) -> tuple[Campaign, int, int]:
        """Create a campaign and add accounts to it in one transaction.
        Returns it, how many were added and how many were already in it."""
        campaign_id = uuid.uuid4().hex[:12]
        now = _now()
        with self._write() as db:
            try:
                db.execute(
                    "INSERT INTO gtm_campaigns(id, space_id, name, name_key,"
                    " created_at, updated_at) VALUES (?,?,?,?,?,?)",
                    (
                        campaign_id,
                        space_id,
                        name.strip(),
                        name_key(name),
                        now,
                        now,
                    ),
                )
            except sqlite3.IntegrityError as error:
                raise CampaignNameTakenError(name) from error
            added, already = self._add(
                db,
                campaign_id,
                space_id,
                domains,
                all_in_space,
                q,
                except_domains,
            )
        return self.get(campaign_id), added, already

    def rename(self, campaign_id: str, name: str) -> Campaign:
        with self._write() as db:
            self._campaign_row(db, campaign_id)
            try:
                db.execute(
                    "UPDATE gtm_campaigns SET name=?, name_key=?, updated_at=?"
                    " WHERE id=?",
                    (name.strip(), name_key(name), _now(), campaign_id),
                )
            except sqlite3.IntegrityError as error:
                raise CampaignNameTakenError(name) from error
        return self.get(campaign_id)

    def delete(self, campaign_id: str) -> None:
        """Delete the campaign, its account list and its runs' rows; the
        playbook runs and their review items stay (C-13)."""
        with self._write() as db:
            self._campaign_row(db, campaign_id)
            db.execute("DELETE FROM gtm_campaigns WHERE id=?", (campaign_id,))

    def _add(
        self,
        db: sqlite3.Connection,
        campaign_id: str,
        space_id: str,
        domains: Sequence[str],
        all_in_space: bool,
        q: str | None = None,
        except_domains: Sequence[str] = (),
    ) -> tuple[int, int]:
        in_space = self._space_domains(db, space_id)
        if all_in_space:
            # Select all, then unticking some, leaves every other account.
            left_out = {normalize_domain(d) for d in except_domains}
            wanted = sorted(
                (self._space_domains(db, space_id, q) if q else in_space)
                - left_out
            )
        else:
            wanted = list(dict.fromkeys(normalize_domain(d) for d in domains))
            missing = [domain for domain in wanted if domain not in in_space]
            if missing:
                raise NotInSpaceError(", ".join(missing[:5]))
        held = {
            row["domain"]
            for row in db.execute(
                "SELECT domain FROM gtm_campaign_accounts WHERE campaign_id=?",
                (campaign_id,),
            )
        }
        new = [domain for domain in wanted if domain not in held]
        if len(held) + len(new) > MAX_CAMPAIGN_ACCOUNTS:
            raise CampaignFullError(len(held), len(new))
        (seq,) = db.execute(
            "SELECT COALESCE(MAX(seq), 0) FROM gtm_campaign_accounts"
            " WHERE campaign_id=?",
            (campaign_id,),
        ).fetchone()
        now = _now()
        for offset, domain in enumerate(new, start=1):
            db.execute(
                "INSERT INTO gtm_campaign_accounts(campaign_id, domain,"
                " added_at, seq) VALUES (?,?,?,?)",
                (campaign_id, domain, now, seq + offset),
            )
        return len(new), len(wanted) - len(new)

    def add_accounts(
        self,
        campaign_id: str,
        domains: Sequence[str],
        all_in_space: bool,
        q: str | None = None,
        except_domains: Sequence[str] = (),
    ) -> tuple[int, int]:
        with self._write() as db:
            row = self._campaign_row(db, campaign_id)
            return self._add(
                db,
                campaign_id,
                row["space_id"],
                domains,
                all_in_space,
                q,
                except_domains,
            )

    def remove_account(self, campaign_id: str, domain: str) -> bool:
        """Remove an account from the campaign, and its waiting place in
        the campaign's run (C-3). Returns whether it was in the campaign."""
        with self._write() as db:
            self._campaign_row(db, campaign_id)
            removed = db.execute(
                "DELETE FROM gtm_campaign_accounts WHERE campaign_id=? AND domain=?",
                (campaign_id, domain),
            ).rowcount
            db.execute(
                "DELETE FROM gtm_campaign_run_accounts WHERE domain=?"
                " AND state='waiting' AND campaign_run_id IN"
                " (SELECT id FROM gtm_campaign_runs WHERE campaign_id=?)",
                (domain, campaign_id),
            )
        return removed > 0

    def accounts(
        self, campaign_id: str, after: int = 0, limit: int = PAGE_LIMIT
    ) -> CampaignAccountPage:
        """The campaign's accounts in the order added, with their state in
        the latest run, ``limit`` after the ``after`` cursor."""
        with self._store._connect() as db:
            self._campaign_row(db, campaign_id)
            (total,) = db.execute(
                "SELECT COUNT(*) FROM gtm_campaign_accounts WHERE campaign_id=?",
                (campaign_id,),
            ).fetchone()
            latest = db.execute(
                "SELECT id FROM gtm_campaign_runs WHERE campaign_id=?"
                " ORDER BY created_at DESC, id DESC LIMIT 1",
                (campaign_id,),
            ).fetchone()
            members = db.execute(
                "SELECT domain, added_at, seq FROM gtm_campaign_accounts"
                " WHERE campaign_id=? AND seq>? ORDER BY seq LIMIT ?",
                (campaign_id, after, limit + 1),
            ).fetchall()
            more = len(members) > limit
            members = members[:limit]
            rows: dict[str, sqlite3.Row] = {}
            if latest is not None and members:
                marks = ",".join("?" * len(members))
                rows = {
                    row["domain"]: row
                    for row in db.execute(
                        _RUN_ROWS + " WHERE ra.campaign_run_id=?"
                        f" AND ra.domain IN ({marks})",
                        (latest["id"], *(m["domain"] for m in members)),
                    )
                }
        accounts = []
        for member in members:
            row = rows.get(member["domain"])
            if row is None:
                accounts.append(
                    CampaignAccount(
                        domain=member["domain"],
                        added_at=member["added_at"],
                        state="not_run",
                    )
                )
                continue
            state, reason = _shown_state(row)
            accounts.append(
                CampaignAccount(
                    domain=member["domain"],
                    added_at=member["added_at"],
                    state=state,
                    contact=(
                        CampaignContact.model_validate_json(
                            row["contact_json"]
                        )
                        if row["contact_json"] and row["state"] != "waiting"
                        else None
                    ),
                    run_id=row["run_id"],
                    reason=reason,
                )
            )
        return CampaignAccountPage(
            accounts=accounts,
            total=total,
            next_after=members[-1]["seq"] if more else None,
        )

    # -- review items --------------------------------------------------
    def review_page(
        self,
        campaign_id: str,
        status: ReviewStatus,
        after: tuple[str, str] | None,
        limit: int = PAGE_LIMIT,
    ) -> tuple[list[tuple[ReviewItemRecord, PlaybookRun | None]], int]:
        """The campaign's items of a status, newest first, after the
        ``(created_at, id)`` cursor, and how many there are in all."""
        base = (
            " FROM review_items i JOIN playbook_runs r ON r.id = i.run_id"
            " WHERE r.campaign_id=? AND i.status=?"
        )
        args: list[object] = [campaign_id, status.value]
        with self._store._connect() as db:
            (total,) = db.execute("SELECT COUNT(*)" + base, args).fetchone()
            query = (
                "SELECT i.run_id, i.space_id, i.item_json, i.created_at,"
                " r.result_json, r.campaign_id, r.started_by_agent" + base
            )
            if after is not None:
                query += " AND (i.created_at < ? OR (i.created_at = ? AND i.id < ?))"
                args += [after[0], after[0], after[1]]
            rows = db.execute(
                query + " ORDER BY i.created_at DESC, i.id DESC LIMIT ?",
                (*args, limit),
            ).fetchall()
        return [
            (
                GtmStore._item_from_row(row),
                PlaybookRun.model_validate_json(row["result_json"])
                if row["result_json"]
                else None,
            )
            for row in rows
        ], total

    # -- campaign runs -------------------------------------------------
    def _run(self, db: sqlite3.Connection, run_id: str) -> CampaignRun:
        row = db.execute(
            "SELECT r.*, c.name AS campaign_name FROM gtm_campaign_runs r"
            " JOIN gtm_campaigns c ON c.id = r.campaign_id WHERE r.id=?",
            (run_id,),
        ).fetchone()
        if row is None:
            raise CampaignRunNotFoundError(run_id)
        counts = CampaignCounts()
        done = total = 0
        for account in db.execute(
            _RUN_ROWS + " WHERE ra.campaign_run_id=?", (run_id,)
        ):
            state, _ = _shown_state(account)
            setattr(counts, state, getattr(counts, state) + 1)
            if state != "no_match":
                total += 1
                if state not in ("waiting", "researching"):
                    done += 1
        return CampaignRun(
            id=row["id"],
            campaign_id=row["campaign_id"],
            campaign_name=row["campaign_name"],
            space_id=row["space_id"],
            playbook_id=row["playbook_id"],
            state=row["state"],
            paused_by=row["paused_by"],
            model_platform=row["model_platform"],
            model_type=row["model_type"],
            created_at=row["created_at"],
            updated_at=row["updated_at"],
            ended_at=row["ended_at"],
            counts=counts,
            done=done,
            total=total,
            schedule_name=row["schedule_name"],
            started_by_agent=bool(row["started_by_agent"]),
        )

    def get_run(self, run_id: str) -> CampaignRun:
        with self._store._connect() as db:
            return self._run(db, run_id)

    def latest_runs(self, limit: int) -> list[CampaignRun]:
        """The newest campaign runs in every Space, for the app's notices."""
        with self._store._connect() as db:
            ids = [
                row["id"]
                for row in db.execute(
                    "SELECT id FROM gtm_campaign_runs"
                    " ORDER BY updated_at DESC, id DESC LIMIT ?",
                    (limit,),
                )
            ]
            return [self._run(db, run_id) for run_id in ids]

    def _scope(
        self, db: sqlite3.Connection, campaign_id: str, scope: Scope
    ) -> list[str]:
        domains = [
            row["domain"]
            for row in db.execute(
                "SELECT domain FROM gtm_campaign_accounts WHERE campaign_id=?"
                " ORDER BY seq",
                (campaign_id,),
            )
        ]
        if scope == "all":
            return domains
        drafted = self._completed_domains(db, "campaign_id", campaign_id)
        return [domain for domain in domains if domain not in drafted]

    def scope_size(self, campaign_id: str, scope: Scope) -> int:
        with self._store._connect() as db:
            self._campaign_row(db, campaign_id)
            return len(self._scope(db, campaign_id, scope))

    @staticmethod
    def _completed_domains(
        db: sqlite3.Connection, column: str, value: str
    ) -> set[str]:
        return {
            normalize_domain(str(row["domain"] or ""))
            for row in db.execute(
                "SELECT DISTINCT json_extract(request_json,"
                " '$.inputs.company_domain') AS domain FROM playbook_runs"
                f" WHERE {column}=? AND state=?",  # nosec B608
                (value, RunState.COMPLETED.value),
            )
        } - {""}

    def _matches(
        self,
        db: sqlite3.Connection,
        space_id: str,
        domains: Sequence[str],
        words: Sequence[str],
        seniority: Seniority,
    ) -> dict[str, CampaignContact | None]:
        suppressed = frozenset(
            row["entry"]
            for row in db.execute(
                "SELECT entry FROM gtm_suppressions WHERE space_id=?",
                (space_id,),
            )
        )
        contacts: dict[str, list[StoredContact]] = {}
        for row in db.execute(
            "SELECT * FROM gtm_contacts WHERE space_id=?", (space_id,)
        ):
            contacts.setdefault(row["domain"], []).append(
                StoredContact(
                    **{
                        key: row[key]
                        for key in row.keys()
                        if key != "space_id"
                    }
                )
            )
        matched: dict[str, CampaignContact | None] = {}
        for domain in domains:
            found = match_contact(contacts.get(domain, []), words, suppressed)
            matched[domain] = (
                CampaignContact(
                    name=found.name,
                    title=found.title,
                    email=found.email,
                    seniority=raised_seniority(found.title, seniority),
                )
                if found is not None
                else None
            )
        return matched

    def preview(
        self, campaign_id: str, title_words: str, scope: Scope, cap: int
    ) -> Preview:
        words = parse_title_words(title_words)
        with self._store._connect() as db:
            row = self._campaign_row(db, campaign_id)
            domains = self._scope(db, campaign_id, scope)
            matched = self._matches(
                db, row["space_id"], domains, words, Seniority.INDIVIDUAL
            )
            researched = self._completed_domains(
                db, "space_id", row["space_id"]
            )
            without_draft = len(self._scope(db, campaign_id, "without_draft"))
        hits = sum(contact is not None for contact in matched.values())
        return Preview(
            total=len(domains),
            matched=hits,
            unmatched=len(domains) - hits,
            researched_before=sum(domain in researched for domain in domains),
            without_draft=without_draft,
            slots=campaign_slots(cap),
        )

    def create_run(
        self,
        campaign_id: str,
        settings: RunSettings,
        model_platform: str,
        model_type: str,
        schedule_name: str | None = None,
        started_by_agent: bool = False,
        at_most: int | None = None,
    ) -> str:
        """Store a running campaign run with every account in its scope:
        waiting with its matched contact, or no matching contact. Stores
        nothing when more than ``at_most`` accounts match."""
        run_id = uuid.uuid4().hex[:12]
        now = _now()
        with self._write() as db:
            row = self._campaign_row(db, campaign_id)
            domains = self._scope(db, campaign_id, settings.scope)
            matched = self._matches(
                db,
                row["space_id"],
                domains,
                settings.title_words,
                settings.seniority,
            )
            hits = sum(contact is not None for contact in matched.values())
            if hits == 0:
                raise NoMatchingContactError(campaign_id)
            if at_most is not None and hits > at_most:
                raise MoreAccountsMatchError
            try:
                db.execute(
                    "INSERT INTO gtm_campaign_runs(id, campaign_id, space_id,"
                    " playbook_id, state, persona, angle, title_words_json,"
                    " seniority, scope, model_platform, model_type,"
                    " created_at, updated_at, schedule_name, started_by_agent)"
                    " VALUES (?,?,?,?,'running',?,?,?,?,?,?,?,?,?,?,?)",
                    (
                        run_id,
                        campaign_id,
                        row["space_id"],
                        settings.playbook_id,
                        settings.persona,
                        settings.angle,
                        json.dumps(settings.title_words),
                        settings.seniority.value,
                        settings.scope,
                        model_platform,
                        model_type,
                        now,
                        now,
                        schedule_name,
                        int(started_by_agent),
                    ),
                )
            except sqlite3.IntegrityError as error:
                raise CampaignRunActiveError(campaign_id) from error
            for position, domain in enumerate(domains):
                contact = matched[domain]
                db.execute(
                    "INSERT INTO gtm_campaign_run_accounts(campaign_run_id,"
                    " domain, position, state, contact_json)"
                    " VALUES (?,?,?,?,?)",
                    (
                        run_id,
                        domain,
                        position,
                        "waiting" if contact else "no_match",
                        contact.model_dump_json() if contact else None,
                    ),
                )
        return run_id

    def run_settings(self, run_id: str) -> tuple[str, str, RunSettings]:
        """The campaign, Space and settings of a campaign run."""
        with self._store._connect() as db:
            row = db.execute(
                "SELECT * FROM gtm_campaign_runs WHERE id=?", (run_id,)
            ).fetchone()
        if row is None:
            raise CampaignRunNotFoundError(run_id)
        return (
            row["campaign_id"],
            row["space_id"],
            RunSettings(
                playbook_id=row["playbook_id"],
                persona=row["persona"],
                angle=row["angle"],
                title_words=json.loads(row["title_words_json"]),
                seniority=row["seniority"],
                scope=row["scope"],
            ),
        )

    def started_by_agent(self, run_id: str) -> bool:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT started_by_agent FROM gtm_campaign_runs WHERE id=?",
                (run_id,),
            ).fetchone()
        return bool(row and row["started_by_agent"])

    def active_run_id(self, campaign_id: str) -> str | None:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT id FROM gtm_campaign_runs WHERE campaign_id=?"
                " AND state IN ('running', 'paused')",
                (campaign_id,),
            ).fetchone()
        return row["id"] if row else None

    def running_ids(self) -> list[str]:
        with self._store._connect() as db:
            return [
                row["id"]
                for row in db.execute(
                    "SELECT id FROM gtm_campaign_runs WHERE state='running'"
                    " ORDER BY created_at, id"
                )
            ]

    def going(self, run_id: str) -> list[str]:
        """Playbook runs of the campaign run still in progress."""
        with self._store._connect() as db:
            return [
                row["id"]
                for row in db.execute(
                    "SELECT id FROM playbook_runs WHERE campaign_run_id=?"
                    " AND state=?",
                    (run_id, RunState.RUNNING.value),
                )
            ]

    def going_count(self) -> int:
        """Playbook runs in progress started by any campaign run."""
        with self._store._connect() as db:
            return db.execute(
                "SELECT COUNT(*) FROM playbook_runs WHERE campaign_run_id"
                " IS NOT NULL AND state=?",
                (RunState.RUNNING.value,),
            ).fetchone()[0]

    def next_waiting(self, run_id: str) -> tuple[str, CampaignContact] | None:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT domain, contact_json FROM gtm_campaign_run_accounts"
                " WHERE campaign_run_id=? AND state='waiting'"
                " ORDER BY position LIMIT 1",
                (run_id,),
            ).fetchone()
        if row is None:
            return None
        return row["domain"], CampaignContact.model_validate_json(
            row["contact_json"]
        )

    def mark(
        self,
        run_id: str,
        domain: str,
        state: Literal["started", "start_failed"],
        *,
        playbook_run_id: str | None = None,
        error: str | None = None,
    ) -> None:
        with self._write() as db:
            db.execute(
                "UPDATE gtm_campaign_run_accounts SET state=?, run_id=?, error=?"
                " WHERE campaign_run_id=? AND domain=?",
                (state, playbook_run_id, error, run_id, domain),
            )
            db.execute(
                "UPDATE gtm_campaign_runs SET updated_at=? WHERE id=?",
                (_now(), run_id),
            )

    def set_state(
        self,
        run_id: str,
        allowed: Sequence[CampaignRunState],
        state: CampaignRunState,
        paused_by: PausedBy | None = None,
        model: tuple[str, str] | None = None,
    ) -> None:
        """Move a campaign run to ``state`` from one of ``allowed``. Raises
        CampaignRunNotFoundError or CampaignRunStateError."""
        now = _now()
        ended = now if state in ("finished", "cancelled") else None
        with self._write() as db:
            row = db.execute(
                "SELECT state, model_platform, model_type FROM gtm_campaign_runs"
                " WHERE id=?",
                (run_id,),
            ).fetchone()
            if row is None:
                raise CampaignRunNotFoundError(run_id)
            if row["state"] not in allowed:
                raise CampaignRunStateError(row["state"])
            platform, kind = model or (
                row["model_platform"],
                row["model_type"],
            )
            db.execute(
                "UPDATE gtm_campaign_runs SET state=?, paused_by=?,"
                " model_platform=?, model_type=?, updated_at=?, ended_at=?"
                " WHERE id=?",
                (state, paused_by, platform, kind, now, ended, run_id),
            )
            if state == "cancelled":
                db.execute(
                    "UPDATE gtm_campaign_run_accounts SET state='cancelled'"
                    " WHERE campaign_run_id=? AND state='waiting'",
                    (run_id,),
                )

    def has_waiting(self, run_id: str) -> bool:
        with self._store._connect() as db:
            return (
                db.execute(
                    "SELECT 1 FROM gtm_campaign_run_accounts"
                    " WHERE campaign_run_id=? AND state='waiting' LIMIT 1",
                    (run_id,),
                ).fetchone()
                is not None
            )

    def settle_after_restart(self) -> int:
        """Runs left running by the last Brain: paused when accounts still
        wait, since their model key is gone (C-8); otherwise finished."""
        now = _now()
        with self._write() as db:
            paused = db.execute(
                "UPDATE gtm_campaign_runs SET state='paused',"
                " paused_by='restart', updated_at=? WHERE state='running'"
                " AND EXISTS (SELECT 1 FROM gtm_campaign_run_accounts a"
                " WHERE a.campaign_run_id = gtm_campaign_runs.id"
                " AND a.state='waiting')",
                (now,),
            ).rowcount
            db.execute(
                "UPDATE gtm_campaign_runs SET state='finished', updated_at=?,"
                " ended_at=? WHERE state='running'",
                (now, now),
            )
        return paused


class CampaignQueue:
    """Starts each campaign run's accounts as run slots free (ADR 0009)."""

    def __init__(self, service: GtmService) -> None:
        self._service = service
        self.store = CampaignStore(service.store)
        self._settings: dict[
            str, tuple[ModelSettings, SearchSettings | None]
        ] = {}
        self._lock: asyncio.Lock | None = None
        self._tasks: set[asyncio.Task] = set()
        paused = self.store.settle_after_restart()
        if paused:
            logger.warning("paused %d campaign run(s) after a restart", paused)

    def _check_model(self, model: ModelSettings) -> None:
        self._service._model_builder(model)  # ValueError for a bad platform

    async def start(
        self,
        campaign_id: str,
        settings: RunSettings,
        model: ModelSettings,
        search: SearchSettings | None,
        schedule_name: str | None = None,
        started_by_agent: bool = False,
        at_most: int | None = None,
    ) -> CampaignRun:
        if settings.playbook_id not in CAMPAIGN_PLAYBOOKS:
            raise ValueError(
                f"playbook {settings.playbook_id!r} can't run on a campaign"
            )
        if not settings.title_words:
            raise ValueError("at least one title word is needed")
        self._check_model(model)
        # Under the lock, so a pump never sees the run without its settings.
        async with self._get_lock():
            run_id = await asyncio.to_thread(
                self.store.create_run,
                campaign_id,
                settings,
                model.model_platform,
                model.model_type,
                schedule_name,
                started_by_agent,
                at_most,
            )
            self._settings[run_id] = (model, search)
        await self.pump()
        return await asyncio.to_thread(self.store.get_run, run_id)

    async def pause(self, run_id: str) -> CampaignRun:
        async with self._get_lock():  # no account starts after this returns
            await asyncio.to_thread(
                self.store.set_state, run_id, ("running",), "paused", "person"
            )
            self._settings.pop(run_id, None)
        return await asyncio.to_thread(self.store.get_run, run_id)

    async def resume(
        self, run_id: str, model: ModelSettings, search: SearchSettings | None
    ) -> CampaignRun:
        self._check_model(model)
        async with self._get_lock():
            await asyncio.to_thread(
                self.store.set_state,
                run_id,
                ("paused",),
                "running",
                None,
                (model.model_platform, model.model_type),
            )
            self._settings[run_id] = (model, search)
        await self.pump()
        return await asyncio.to_thread(self.store.get_run, run_id)

    async def cancel(self, run_id: str) -> CampaignRun:
        async with self._get_lock():
            await asyncio.to_thread(
                self.store.set_state,
                run_id,
                ("running", "paused"),
                "cancelled",
            )
            self._settings.pop(run_id, None)
            for playbook_run in await asyncio.to_thread(
                self.store.going, run_id
            ):
                try:
                    await self._service.cancel_run(playbook_run)
                except RunNotRunningError:
                    pass
        return await asyncio.to_thread(self.store.get_run, run_id)

    async def delete_campaign(self, campaign_id: str) -> None:
        active = await asyncio.to_thread(self.store.active_run_id, campaign_id)
        if active is not None:
            await self.cancel(active)
        await asyncio.to_thread(self.store.delete, campaign_id)

    def _get_lock(self) -> asyncio.Lock:
        if self._lock is None:
            self._lock = asyncio.Lock()
        return self._lock

    def schedule_pump(self) -> None:
        """Called when any run ends: its slot may start a waiting account."""
        task = asyncio.get_running_loop().create_task(self.pump())
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)

    async def pump(self) -> None:
        from app.gtm.service import StartRunRequest, gtm_max_concurrent_runs

        async with self._get_lock():
            limit = campaign_slots(gtm_max_concurrent_runs())
            for run_id in await asyncio.to_thread(self.store.running_ids):
                held = self._settings.get(run_id)
                if held is None:  # no key in memory: only after a restart
                    await asyncio.to_thread(
                        self.store.set_state,
                        run_id,
                        ("running",),
                        "paused",
                        "restart",
                    )
                    continue
                model, search = held
                campaign_id, space_id, settings = await asyncio.to_thread(
                    self.store.run_settings, run_id
                )
                by_agent = await asyncio.to_thread(
                    self.store.started_by_agent, run_id
                )
                while True:
                    going = await asyncio.to_thread(self.store.going, run_id)
                    # The limit is for all campaign runs together, so one
                    # slot stays free for research started by hand (C-8).
                    at_limit = (
                        await asyncio.to_thread(self.store.going_count)
                        >= limit
                    )
                    waiting = (
                        None
                        if at_limit
                        else await asyncio.to_thread(
                            self.store.next_waiting, run_id
                        )
                    )
                    if waiting is None:
                        if not going and not (
                            at_limit
                            and await asyncio.to_thread(
                                self.store.has_waiting, run_id
                            )
                        ):
                            await asyncio.to_thread(
                                self.store.set_state,
                                run_id,
                                ("running",),
                                "finished",
                            )
                            self._settings.pop(run_id, None)
                        break
                    domain, contact = waiting
                    request = StartRunRequest(
                        playbook_id=settings.playbook_id,
                        inputs={
                            "company_domain": domain,
                            "persona": settings.persona,
                            **(
                                {"angle": settings.angle}
                                if settings.angle
                                else {}
                            ),
                        },
                        contact=Contact(
                            id=uuid.uuid4().hex,
                            account_id=domain,
                            **contact.model_dump(),
                        ),
                        space_id=space_id,
                        model=model,
                        search=search,
                    )
                    try:
                        record, launch = await asyncio.to_thread(
                            self._service._prepare_run,
                            request,
                            campaign=(campaign_id, run_id),
                            started_by_agent=by_agent,
                        )
                    except TooManyRunsError:
                        return  # every slot is taken; a run ending pumps again
                    except CampaignAccountGoneError:
                        continue  # deleted since next_waiting read it
                    except SpaceClosingError:
                        # The Space is being deleted; if that fails, the
                        # delete pumps again (ADR 0013).
                        break
                    except Exception as error:  # this account only (C-10)
                        await asyncio.to_thread(
                            self.store.mark,
                            run_id,
                            domain,
                            "start_failed",
                            error=str(error),
                        )
                        continue
                    await asyncio.to_thread(
                        self.store.mark,
                        run_id,
                        domain,
                        "started",
                        playbook_run_id=record.id,
                    )
                    launch()


__all__ = [
    "CAMPAIGN_PLAYBOOKS",
    "MAX_CAMPAIGN_ACCOUNTS",
    "Campaign",
    "CampaignAccount",
    "CampaignAccountPage",
    "CampaignCounts",
    "CampaignFullError",
    "CampaignNameTakenError",
    "CampaignNotFoundError",
    "CampaignQueue",
    "CampaignRun",
    "CampaignRunActiveError",
    "CampaignRunNotFoundError",
    "CampaignRunStateError",
    "CampaignStore",
    "MoreAccountsMatchError",
    "NoMatchingContactError",
    "NotInSpaceError",
    "Preview",
    "RunSettings",
    "campaign_slots",
]
