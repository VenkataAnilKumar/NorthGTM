# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Schedule firings: GTM runs that a schedule on the local server started
(ADR 0011).

The app posts each firing it receives. The Brain decides its outcome and
keeps it until the app has reported it to the server. A digest firing stays
running while a Brain task waits for its HubSpot load and then its digest
run; that task alone holds the model key, in memory, as a campaign run does.
"""

from __future__ import annotations

import asyncio
import json
import logging
import threading
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Annotated, Literal

from northgtm_gtm import PlaybookInputError, Seniority
from northgtm_gtm.campaigns import parse_title_words
from pydantic import BaseModel, Field, StringConstraints, field_validator

from app.gtm.campaigns import (
    CampaignNotFoundError,
    CampaignRunActiveError,
    NoMatchingContactError,
    RunSettings,
    Scope,
)
from app.gtm.deals_load import (
    DealLoad,
    DealLoadService,
    LoadRunningError,
    get_deal_load_service,
)
from app.gtm.hubspot_import import KeyUnavailableError, NotConnectedError
from app.gtm.store import GtmStore, RunState, TooManyRunsError

if TYPE_CHECKING:
    from app.gtm.search_tool import SearchSettings
    from app.gtm.service import GtmService, ModelSettings

logger = logging.getLogger(__name__)

FiringKind = Literal["campaign_run", "hubspot_digest"]
FiringState = Literal["running", "started", "failed", "skipped", "interrupted"]

DIGEST_PLAYBOOK = "pipeline-digest"
LOAD_POLL_SECONDS = 0.5
# A digest that finds every run slot taken tries again this often (ADR 0011).
SLOT_WAIT_SECONDS = 5.0

Text = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=2000)
]


class FiringNotFoundError(LookupError):
    pass


class CampaignRunSpec(BaseModel):
    """What a campaign run schedule stores: the Run playbook choices."""

    playbook_id: Literal["account-outreach", "outbound-sequence"]
    persona: Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=1, max_length=2000
        ),
    ]
    angle: Text = ""
    title_words: Text = Field(description="Comma-separated, as typed.")
    seniority: Seniority
    scope: Scope

    @field_validator("title_words")
    @classmethod
    def _some_words(cls, value: str) -> str:
        if not parse_title_words(value):
            raise ValueError("at least one title word is needed")
        return value


class CampaignRunGtm(BaseModel):
    kind: Literal["campaign_run"]
    campaign_id: str
    run: CampaignRunSpec


class HubSpotDigestGtm(BaseModel):
    kind: Literal["hubspot_digest"]


GtmSpec = Annotated[
    CampaignRunGtm | HubSpotDigestGtm, Field(discriminator="kind")
]


class ScheduleFiring(BaseModel):
    execution_id: str
    trigger_id: int
    schedule_name: str
    space_id: str
    kind: FiringKind
    state: FiringState
    reason: str | None = None
    params: dict = Field(
        default_factory=dict,
        description='The reason\'s values; while a digest firing runs, "step"'
        ' is "loading" or "digest".',
    )
    campaign_run_id: str | None = None
    queued: int | None = Field(
        default=None, description="Accounts the campaign run queued."
    )
    run_id: str | None = None
    review_item_id: str | None = None
    run_deleted_at: datetime | None = Field(
        default=None,
        description="When the run this firing started was deleted; its "
        "run_id and review_item_id are then null.",
    )
    created_at: datetime
    ended_at: datetime | None = None
    reported_at: datetime | None = None


def _now() -> str:
    return datetime.now(UTC).isoformat()


class FiringStore:
    def __init__(self, store: GtmStore) -> None:
        self._store = store

    @staticmethod
    def _firing(row) -> ScheduleFiring:
        return ScheduleFiring(
            **{key: row[key] for key in row.keys() if key != "params_json"},
            params=json.loads(row["params_json"]),
        )

    def claim(
        self,
        execution_id: str,
        trigger_id: int,
        schedule_name: str,
        space_id: str,
        kind: FiringKind,
    ) -> tuple[ScheduleFiring, bool]:
        """The firing, stored as running unless it already was; and whether
        this call stored it."""
        with self._store._connect() as db:
            created = db.execute(
                "INSERT OR IGNORE INTO gtm_schedule_firings(execution_id,"
                " trigger_id, schedule_name, space_id, kind, state,"
                " params_json, created_at) VALUES (?,?,?,?,?,'running','{}',?)",
                (
                    execution_id,
                    trigger_id,
                    schedule_name,
                    space_id,
                    kind,
                    _now(),
                ),
            ).rowcount
            row = db.execute(
                "SELECT * FROM gtm_schedule_firings WHERE execution_id=?",
                (execution_id,),
            ).fetchone()
        return self._firing(row), created > 0

    def get(self, execution_id: str) -> ScheduleFiring:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT * FROM gtm_schedule_firings WHERE execution_id=?",
                (execution_id,),
            ).fetchone()
        if row is None:
            raise FiringNotFoundError(execution_id)
        return self._firing(row)

    def set_step(
        self, execution_id: str, step: str, run_id: str | None = None
    ) -> ScheduleFiring:
        with self._store._connect() as db:
            db.execute(
                "UPDATE gtm_schedule_firings SET params_json=?, run_id=?"
                " WHERE execution_id=? AND state='running'",
                (json.dumps({"step": step}), run_id, execution_id),
            )
        return self.get(execution_id)

    def end(
        self,
        execution_id: str,
        state: FiringState,
        reason: str | None,
        params: dict,
        *,
        campaign_run_id: str | None = None,
        queued: int | None = None,
        run_id: str | None = None,
        review_item_id: str | None = None,
    ) -> ScheduleFiring:
        """Settle a running firing; one that already ended keeps its
        outcome."""
        with self._store._connect() as db:
            db.execute(
                "UPDATE gtm_schedule_firings SET state=?, reason=?,"
                " params_json=?, campaign_run_id=?, queued=?,"
                " run_id=COALESCE(?, run_id), review_item_id=?, ended_at=?"
                " WHERE execution_id=? AND state='running'",
                (
                    state,
                    reason,
                    json.dumps(params),
                    campaign_run_id,
                    queued,
                    run_id,
                    review_item_id,
                    _now(),
                    execution_id,
                ),
            )
        return self.get(execution_id)

    def unreported(self) -> list[ScheduleFiring]:
        with self._store._connect() as db:
            rows = db.execute(
                "SELECT * FROM gtm_schedule_firings WHERE state != 'running'"
                " AND reported_at IS NULL ORDER BY created_at, execution_id"
            ).fetchall()
        return [self._firing(row) for row in rows]

    def mark_reported(self, execution_id: str) -> ScheduleFiring:
        """Mark an ended firing reported; a running one is left as it is."""
        with self._store._connect() as db:
            db.execute(
                "UPDATE gtm_schedule_firings SET reported_at=?"
                " WHERE execution_id=? AND state != 'running'"
                " AND reported_at IS NULL",
                (_now(), execution_id),
            )
        return self.get(execution_id)


def _load_failure(load: DealLoad) -> tuple[str, dict]:
    """A refused or failed HubSpot load's reason code and values."""
    if load.code == "missing_scope":
        return "missing_scope", {"scope": load.scope}
    if load.code == "mixed_currency":
        return "mixed_currency", {
            "count": len(load.currencies),
            "currencies": load.currencies,
        }
    if load.code in ("too_many_deals", "bad_key", "rate_limited"):
        return load.code, {}
    return "load_failed", {"message": load.message}


class ScheduleFirings:
    def __init__(self, service: GtmService) -> None:
        self._service = service
        self.store = FiringStore(service.store)
        # Each digest firing's waiting task, with its Space.
        self._tasks: dict[asyncio.Task, str] = {}

    async def wait_space(self, space_id: str, timeout: float) -> bool:
        """Wait for the Space's digest firings to end; False when one is
        still going after ``timeout`` seconds. Each ends by itself, and
        records how, once the Space's deals load and runs are cancelled
        and no run can start in it (D-5)."""
        tasks = [t for t, space in self._tasks.items() if space == space_id]
        if not tasks:
            return True
        _done, pending = await asyncio.wait(tasks, timeout=timeout)
        return not pending

    async def fire(
        self,
        space_id: str,
        execution_id: str,
        trigger_id: int,
        schedule_name: str,
        gtm: CampaignRunGtm | HubSpotDigestGtm,
        model: ModelSettings | None,
        search: SearchSettings | None,
    ) -> ScheduleFiring:
        """Start the firing's run, or settle why it can't start. A repeat
        of an execution returns the firing as it is."""
        firing, created = await asyncio.to_thread(
            self.store.claim,
            execution_id,
            trigger_id,
            schedule_name,
            space_id,
            gtm.kind,
        )
        if not created:
            return firing
        if model is None or not self._usable(model):
            return await self._end(firing, "failed", "no_model")
        if isinstance(gtm, CampaignRunGtm):
            return await self._campaign_run(firing, gtm, model, search)
        return await self._digest(firing, model)

    def _usable(self, model: ModelSettings) -> bool:
        try:
            self._service._model_builder(model)
        except ValueError:
            return False
        return True

    async def _end(
        self,
        firing: ScheduleFiring,
        state: FiringState,
        reason: str | None = None,
        params: dict | None = None,
        **ids,
    ) -> ScheduleFiring:
        return await asyncio.to_thread(
            self.store.end,
            firing.execution_id,
            state,
            reason,
            params or {},
            **ids,
        )

    async def _campaign_run(
        self,
        firing: ScheduleFiring,
        gtm: CampaignRunGtm,
        model: ModelSettings,
        search: SearchSettings | None,
    ) -> ScheduleFiring:
        queue = self._service.campaigns
        spec = gtm.run
        try:
            campaign = await asyncio.to_thread(
                queue.store.get, gtm.campaign_id
            )
            in_scope = await asyncio.to_thread(
                queue.store.scope_size, gtm.campaign_id, spec.scope
            )
        except CampaignNotFoundError:
            return await self._end(firing, "failed", "campaign_empty")
        if campaign.space_id != firing.space_id or campaign.accounts == 0:
            return await self._end(firing, "failed", "campaign_empty")
        named = {"campaign": campaign.name}
        latest = campaign.latest_run
        if latest is not None and latest.state == "running":
            return await self._end(
                firing, "skipped", "campaign_running", named
            )
        if latest is not None and latest.state == "paused":
            return await self._end(firing, "skipped", "campaign_paused", named)
        if in_scope == 0:  # every account has a draft from this campaign
            return await self._end(firing, "skipped", "no_new_accounts")
        settings = RunSettings(
            playbook_id=spec.playbook_id,
            persona=spec.persona,
            angle=spec.angle,
            title_words=parse_title_words(spec.title_words),
            seniority=spec.seniority,
            scope=spec.scope,
        )
        try:
            run = await queue.start(
                campaign.id,
                settings,
                model,
                search,
                schedule_name=firing.schedule_name,
            )
        except CampaignNotFoundError:
            return await self._end(firing, "failed", "campaign_empty")
        except CampaignRunActiveError:  # a person started one first
            return await self._end(
                firing, "skipped", "campaign_running", named
            )
        except NoMatchingContactError:
            return await self._end(firing, "failed", "no_match")
        return await self._end(
            firing, "started", campaign_run_id=run.id, queued=run.total
        )

    async def _digest(
        self, firing: ScheduleFiring, model: ModelSettings
    ) -> ScheduleFiring:
        loads = get_deal_load_service()
        try:
            await asyncio.to_thread(
                loads.start, firing.space_id, firing.schedule_name
            )
        except LoadRunningError:
            return await self._end(firing, "skipped", "load_running")
        except NotConnectedError:
            return await self._end(firing, "failed", "hubspot_not_connected")
        except KeyUnavailableError:
            return await self._end(firing, "failed", "key_unavailable")
        firing = await asyncio.to_thread(
            self.store.set_step, firing.execution_id, "loading"
        )
        task = asyncio.get_running_loop().create_task(
            self._load_then_digest(firing, loads, model)
        )
        self._tasks[task] = firing.space_id
        task.add_done_callback(lambda done: self._tasks.pop(done, None))
        return firing

    async def _load_then_digest(
        self,
        firing: ScheduleFiring,
        loads: DealLoadService,
        model: ModelSettings,
    ) -> None:
        step = "load_failed"
        try:
            load = loads.get(firing.space_id)
            while load is not None and load.state == "running":
                await asyncio.sleep(LOAD_POLL_SECONDS)
                load = loads.get(firing.space_id)
            if load is None:
                raise RuntimeError("the HubSpot load is gone")
            if load.state == "cancelled":  # by a person: not a failure
                await self._end(firing, "started")
                return
            if load.state == "failed" or load.export is None:
                await self._end(firing, "failed", *_load_failure(load))
                return
            step = "digest_failed"
            await self._run_digest(firing, load.export.id, model)
        except Exception as error:  # the firing must always end
            logger.exception("schedule firing %s failed", firing.execution_id)
            await self._end(
                firing, "failed", step, {"message": type(error).__name__}
            )

    async def _run_digest(
        self, firing: ScheduleFiring, export_id: str, model: ModelSettings
    ) -> None:
        from app.gtm.service import StartRunRequest

        await asyncio.to_thread(
            self.store.set_step, firing.execution_id, "digest"
        )
        request = StartRunRequest(
            playbook_id=DIGEST_PLAYBOOK,
            inputs={"export": export_id},
            space_id=firing.space_id,
            model=model,
        )
        while True:
            try:
                record, launch = await asyncio.to_thread(
                    self._service._prepare_run,
                    request,
                    schedule_name=firing.schedule_name,
                )
                break
            except TooManyRunsError:
                await asyncio.sleep(SLOT_WAIT_SECONDS)
            except (PlaybookInputError, ValueError) as error:
                await self._end(
                    firing,
                    "failed",
                    "digest_failed",
                    {"message": str(error)},
                )
                return
        launch()
        await asyncio.to_thread(
            self.store.set_step, firing.execution_id, "digest", record.id
        )
        task = self._service._run_tasks.get(record.id)
        if task is not None:
            await asyncio.wait({task})
        run = await asyncio.to_thread(self._service.store.get_run, record.id)
        if run.state is RunState.FAILED:
            reason = run.result.reason if run.result is not None else None
            await self._end(
                firing,
                "failed",
                "digest_failed",
                {"message": reason or run.error},
                run_id=run.id,
            )
            return
        item = (
            run.result.review_item
            if run.state is RunState.COMPLETED and run.result is not None
            else None
        )
        await self._end(
            firing,
            "started",
            run_id=run.id,
            review_item_id=item.id if item is not None else None,
        )


__all__ = [
    "CampaignRunGtm",
    "FiringNotFoundError",
    "GtmSpec",
    "HubSpotDigestGtm",
    "ScheduleFiring",
    "ScheduleFirings",
    "get_schedule_firings",
]


_services: dict[int, ScheduleFirings] = {}
_services_lock = threading.Lock()


def get_schedule_firings() -> ScheduleFirings:
    """The firings of the Brain's GTM service, made once: their waiting
    tasks must be shared by every request. Not made by GtmService, which
    must not import the HubSpot code (the Brain's import layers)."""
    from app.gtm.service import get_gtm_service

    service = get_gtm_service()
    with _services_lock:
        firings = _services.get(id(service))
        if firings is None or firings._service is not service:
            firings = ScheduleFirings(service)
            _services[id(service)] = firings
        return firings
