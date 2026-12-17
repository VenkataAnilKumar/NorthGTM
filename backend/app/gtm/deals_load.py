# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Load a Space's deals from HubSpot into a deal export (ADR 0010).

A load runs in a thread and is held in Brain memory: the app polls its
progress, and nothing is stored until every deal is read. A Brain restart
drops a load in progress; the app shows it ended without an export.
"""

from __future__ import annotations

import logging
import threading
from typing import Literal

from northgtm_gtm.deals import (
    MAX_DEAL_ROWS,
    MAX_SHOWN_VALUE_CHARS,
    Deal,
    DealSkipReason,
    SkippedDeal,
    StageMark,
    hubspot_close_date,
    parse_amount,
)
from pydantic import BaseModel, Field

from app.gtm.deals_store import DealExport, DealStore
from app.gtm.hubspot import (
    DEALS_SCOPE,
    HubSpotClient,
    HubSpotDeal,
    HubSpotError,
    HubSpotErrorCode,
    HubSpotPipeline,
    ImportCancelled,
)
from app.gtm.hubspot_import import HubSpotService

logger = logging.getLogger(__name__)

HUBSPOT_EXPORT_NAME = "HubSpot"

LoadState = Literal["running", "finished", "cancelled", "failed"]
LoadCode = Literal[
    "missing_scope",
    "too_many_deals",
    "mixed_currency",
    "bad_key",
    "rate_limited",
    "failed",
]


class LoadRunningError(RuntimeError):
    """A HubSpot deals load is already running in the Space."""


class DealLoad(BaseModel):
    state: LoadState
    deals_read: int = 0
    export: DealExport | None = None
    skipped: list[SkippedDeal] = Field(default_factory=list)
    code: LoadCode | None = None
    message: str | None = None
    scope: str | None = Field(
        default=None, description="The missing scope, for missing_scope."
    )
    currencies: list[str] = Field(default_factory=list)


class _Refused(Exception):
    def __init__(self, code: LoadCode, message: str, **extra) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.extra = extra


class DealLoadService:
    def __init__(self, deals: DealStore, hubspot: HubSpotService) -> None:
        self._deals = deals
        self._hubspot = hubspot
        self._loads: dict[str, DealLoad] = {}
        self._cancel: dict[str, threading.Event] = {}
        self._threads: dict[str, threading.Thread] = {}
        self._lock = threading.Lock()

    def start(self, space_id: str, loaded_by: str) -> DealLoad:
        """Start reading the Space's deals. Raises LoadRunningError,
        NotConnectedError or KeyUnavailableError, before anything starts."""
        cancel = threading.Event()
        with self._lock:
            current = self._loads.get(space_id)
            if current is not None and current.state == "running":
                raise LoadRunningError(space_id)
            # Reserved before the key is read, so two starts can't both run.
            self._loads[space_id] = load = DealLoad(state="running")
            self._cancel[space_id] = cancel
        try:
            client = self._hubspot.open_for_space(space_id, cancel.is_set)
        except BaseException:
            with self._lock:
                self._loads.pop(space_id, None)
                self._cancel.pop(space_id, None)
            raise
        thread = threading.Thread(
            target=self._run,
            args=(space_id, loaded_by, client, load, cancel),
            name=f"hubspot-deals-{space_id}",
            daemon=True,
        )
        with self._lock:
            self._threads[space_id] = thread
            started = load.model_copy()
        thread.start()
        return started

    def get(self, space_id: str) -> DealLoad | None:
        with self._lock:
            load = self._loads.get(space_id)
            return load.model_copy() if load is not None else None

    def cancel(self, space_id: str) -> DealLoad | None:
        """Ask a running load to stop before its next request."""
        with self._lock:
            event = self._cancel.get(space_id)
            load = self._loads.get(space_id)
        if event is not None:
            event.set()
        return load.model_copy() if load is not None else None

    def wait(self, space_id: str, timeout: float | None = None) -> None:
        """Wait for a load's thread to end (tests)."""
        with self._lock:
            thread = self._threads.get(space_id)
        if thread is not None:
            thread.join(timeout)

    def _run(
        self,
        space_id: str,
        loaded_by: str,
        client: HubSpotClient,
        load: DealLoad,
        cancel: threading.Event,
    ) -> None:
        def progress(count: int) -> None:
            with self._lock:
                load.deals_read = count

        ended: dict = {"state": "failed", "code": "failed"}
        try:
            with client:
                deals, skipped, currency = _read(client, progress)
            if cancel.is_set():
                raise ImportCancelled
            export, _ = self._deals.add_export(
                space_id,
                "hubspot",
                HUBSPOT_EXPORT_NAME,
                loaded_by,
                deals,
                currency=currency,
                skipped=skipped,
            )
            ended = {"state": "finished", "export": export, "skipped": skipped}
        except ImportCancelled:
            ended = {"state": "cancelled"}
        except _Refused as refused:
            ended = {
                "state": "failed",
                "code": refused.code,
                "message": refused.message,
                **refused.extra,
            }
        except HubSpotError as error:
            ended = {
                "state": "failed",
                "code": error.code.value,
                "message": error.detail,
            }
            if error.code is HubSpotErrorCode.MISSING_SCOPE:
                ended["scope"] = error.scope or DEALS_SCOPE
        except Exception as error:  # the load must always end
            logger.exception("HubSpot deals load in %s failed", space_id)
            ended = {
                "state": "failed",
                "code": "failed",
                "message": type(error).__name__,
            }
        finally:
            with self._lock:
                for name, value in ended.items():
                    setattr(load, name, value)
                self._cancel.pop(space_id, None)
                self._threads.pop(space_id, None)


def _stage(
    deal: HubSpotDeal, pipelines: dict[str, HubSpotPipeline]
) -> tuple[str, str, StageMark | None]:
    """The deal's pipeline and stage labels and the stage's mark; an id
    HubSpot didn't list is kept as it is, with no mark."""
    pipeline = pipelines.get(deal.pipeline)
    if pipeline is None:
        return deal.pipeline, deal.stage, None
    stage = pipeline.stages.get(deal.stage)
    if stage is None:
        return pipeline.label or deal.pipeline, deal.stage, None
    mark = (
        StageMark.WON
        if stage.won
        else StageMark.LOST
        if stage.lost
        else StageMark.OPEN
    )
    return pipeline.label or deal.pipeline, stage.label or deal.stage, mark


def _shown(value: str) -> str:
    return value[:MAX_SHOWN_VALUE_CHARS]


def _read(
    client: HubSpotClient, progress
) -> tuple[list[Deal], list[SkippedDeal], str | None]:
    """Every deal, with pipeline and stage labels. Pipelines are read first,
    so a missing scope stops the load before any deal is read. A skipped
    deal's row is its place in the order HubSpot gave the deals."""
    pipelines = client.deal_pipelines()
    zone = client.time_zone()
    deals: list[Deal] = []
    skipped: list[SkippedDeal] = []
    currencies: set[str] = set()
    seen: dict[str, int] = {}
    read = 0
    after: str | None = None
    while True:
        page, after = client.deals(after)
        for raw in page:
            read += 1
            if read > MAX_DEAL_ROWS:
                raise _Refused(
                    "too_many_deals",
                    f"HubSpot has more than {MAX_DEAL_ROWS:,} deals",
                )
            if not raw.id:
                skipped.append(
                    SkippedDeal(row=read, reason=DealSkipReason.NO_DEAL_ID)
                )
                continue
            if raw.id in seen:
                skipped.append(
                    SkippedDeal(
                        row=read,
                        reason=DealSkipReason.REPEAT,
                        value=_shown(raw.id),
                        repeats_row=seen[raw.id],
                    )
                )
                continue
            amount = parse_amount(raw.amount) if raw.amount else None
            if raw.amount and amount is None:
                skipped.append(
                    SkippedDeal(
                        row=read,
                        reason=DealSkipReason.BAD_AMOUNT,
                        value=_shown(raw.amount),
                    )
                )
                continue
            close = hubspot_close_date(raw.close_date, zone)
            if raw.close_date and close is None:
                skipped.append(
                    SkippedDeal(
                        row=read,
                        reason=DealSkipReason.BAD_CLOSE_DATE,
                        value=_shown(raw.close_date),
                    )
                )
                continue
            seen[raw.id] = read
            if raw.currency:
                currencies.add(raw.currency.upper())
            pipeline, stage, mark = _stage(raw, pipelines)
            deals.append(
                Deal(
                    deal_id=raw.id,
                    name=raw.name,
                    pipeline=pipeline,
                    stage=stage,
                    amount=amount,
                    close_date=close,
                    stage_mark=mark,
                )
            )
        progress(read)
        if after is None:
            break
    if len(currencies) > 1:
        found = sorted(currencies)
        raise _Refused(
            "mixed_currency",
            f"HubSpot has deals in {len(found)} currencies",
            currencies=found,
        )
    return deals, skipped, next(iter(currencies), None)


__all__ = [
    "DealLoad",
    "DealLoadService",
    "LoadRunningError",
    "get_deal_load_service",
]


_services: dict[int, DealLoadService] = {}
_services_lock = threading.Lock()


def get_deal_load_service() -> DealLoadService:
    """The service for the Brain's GTM store, made once: its loads must be
    shared by every request."""
    from app.gtm.hubspot_import import get_hubspot_service

    hubspot = get_hubspot_service()
    with _services_lock:
        service = _services.get(id(hubspot))
        if service is None or service._hubspot is not hubspot:
            service = DealLoadService(
                DealStore(hubspot.hubspot._store), hubspot
            )
            _services[id(hubspot)] = service
        return service
