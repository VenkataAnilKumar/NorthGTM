# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Schedule firings under ``/gtm`` (ADR 0011). The app posts each GTM
firing the local server sends it, then reads ended firings, reports them to
the server and marks them reported. A model key is accepted only in the body
that starts a firing, is kept in the Brain's memory, and is never stored or
returned."""

from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Path, Query
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, StringConstraints

from app.gtm.schedule_firings import (
    FiringNotFoundError,
    GtmSpec,
    ScheduleFiring,
    get_schedule_firings,
)
from app.gtm.search_tool import SearchSettings
from app.gtm.service import ModelSettings
from app.gtm.store import SPACE_ID_PATTERN

router = APIRouter()

SpacePath = Annotated[str, Path(pattern=SPACE_ID_PATTERN)]


class FiringBody(BaseModel):
    execution_id: Annotated[
        str, StringConstraints(min_length=1, max_length=100)
    ]
    trigger_id: int
    schedule_name: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=100),
    ]
    gtm: GtmSpec
    model: ModelSettings | None
    search: SearchSettings | None = None


def _firings():
    return get_schedule_firings()


def _not_found() -> HTTPException:
    return HTTPException(
        404, {"code": "not_found", "message": "Firing not found"}
    )


@router.post(
    "/spaces/{space_id}/schedule-firings", response_model=ScheduleFiring
)
async def fire_schedule(space_id: SpacePath, body: FiringBody):
    """Start the firing's run, or record why it didn't start. A repeat with
    the same ``execution_id`` returns the stored firing."""
    return await _firings().fire(
        space_id,
        body.execution_id,
        body.trigger_id,
        body.schedule_name,
        body.gtm,
        body.model,
        body.search,
    )


@router.get("/schedule-firings", response_model=list[ScheduleFiring])
async def unreported_firings(unreported: Literal["true"] = Query()):
    """Firings that ended and aren't reported to the local server yet."""
    return await run_in_threadpool(_firings().store.unreported)


@router.get("/schedule-firings/{execution_id}", response_model=ScheduleFiring)
async def get_firing(execution_id: str):
    try:
        return await run_in_threadpool(_firings().store.get, execution_id)
    except FiringNotFoundError as error:
        raise _not_found() from error


@router.post(
    "/schedule-firings/{execution_id}/reported", response_model=ScheduleFiring
)
async def mark_firing_reported(execution_id: str):
    try:
        return await run_in_threadpool(
            _firings().store.mark_reported, execution_id
        )
    except FiringNotFoundError as error:
        raise _not_found() from error
