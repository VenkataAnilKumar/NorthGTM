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

"""Authenticated local GTM API: playbook runs, the human review queue and
each Space's GTM settings.

Nothing here sends anything. Approving a review item records a decision by a
named reviewer; items whose checks fail cannot be approved.
"""

from __future__ import annotations

from datetime import datetime
from functools import partial
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from fastapi.concurrency import run_in_threadpool
from northgtm_gtm import (
    CheckResult,
    Draft,
    Playbook,
    PlaybookInputError,
    ResearchBrief,
    ReviewError,
    ReviewItem,
    ReviewStatus,
    SpaceSettings,
)
from pydantic import BaseModel, Field, StringConstraints

from app.auth import require_local_control_principal
from app.controller import gtm_session_links_controller
from app.gtm import StartRunRequest, get_gtm_service
from app.gtm.service import (
    TOO_MANY_RUNS_DETAIL,
    InvalidPlaybookError,
    UnknownPlaybookError,
)
from app.gtm.store import (
    SPACE_ID_PATTERN,
    ReviewItemNotFoundError,
    RunInOtherSpaceError,
    RunNotFoundError,
    RunNotRunningError,
    RunRecord,
    SpaceSettingsRecord,
    SpaceUsage,
    TooManyRunsError,
)

router = APIRouter(
    prefix="/gtm", dependencies=[Depends(require_local_control_principal)]
)
router.include_router(gtm_session_links_controller.router)


class ReviewItemView(BaseModel):
    """A review item with the draft and research a reviewer needs to judge it."""

    run_id: str
    space_id: str | None = None
    item: ReviewItem
    draft: Draft | None = None
    brief: ResearchBrief | None = None
    created_at: datetime


# Surrounding whitespace is stripped before the length check, so a name or
# reason of only spaces is a request validation error, not a review conflict.
ReviewerName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]
RejectReason = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=2000),
]


class ApproveBody(BaseModel):
    reviewer: ReviewerName


class RejectBody(ApproveBody):
    reason: RejectReason


SpacePath = Annotated[str, Path(pattern=SPACE_ID_PATTERN)]
SpaceQuery = Annotated[
    str | None,
    Query(
        pattern=SPACE_ID_PATTERN,
        description="Only this Space's items.",
    ),
]
NoSpaceQuery = Annotated[
    bool,
    Query(
        description=(
            "Include items that have no Space (alone, or with space_id). "
            "With neither parameter every item is listed."
        ),
    ),
]


class SpaceSettingsSaved(SpaceSettingsRecord):
    rechecked: int = Field(
        description="Pending drafts in the Space checked again on save."
    )


class MoveRunsBody(BaseModel):
    run_ids: list[Annotated[str, StringConstraints(min_length=1)]] = Field(
        min_length=1, max_length=500
    )


class MoveRunsResult(BaseModel):
    space_id: str
    moved: int = Field(description="Runs moved from No Space into the Space.")
    rechecked: int = Field(
        description="Pending drafts checked against the Space's send policy."
    )


@router.get("/playbooks", response_model=list[Playbook])
async def list_playbooks():
    return await run_in_threadpool(get_gtm_service().playbooks)


@router.post("/playbook-runs", status_code=202, response_model=RunRecord)
async def start_playbook_run(body: StartRunRequest):
    try:
        return await get_gtm_service().start_run_async(body)
    except UnknownPlaybookError as error:
        raise HTTPException(
            404, f"unknown playbook {error.args[0]!r}"
        ) from error
    except TooManyRunsError as error:
        raise HTTPException(429, TOO_MANY_RUNS_DETAIL) from error
    except InvalidPlaybookError as error:
        raise HTTPException(422, str(error)) from error
    except (PlaybookInputError, ValueError) as error:
        raise HTTPException(422, str(error)) from error


@router.get("/playbook-runs", response_model=list[RunRecord])
async def list_playbook_runs(
    limit: int = Query(100, ge=1, le=500),
    space_id: SpaceQuery = None,
    no_space: NoSpaceQuery = False,
):
    return await run_in_threadpool(
        partial(
            get_gtm_service().store.list_runs,
            limit,
            space_id=space_id,
            include_no_space=no_space,
        )
    )


@router.get("/playbook-runs/{run_id}", response_model=RunRecord)
async def get_playbook_run(run_id: str):
    try:
        return await run_in_threadpool(get_gtm_service().store.get_run, run_id)
    except RunNotFoundError as error:
        raise HTTPException(404, "run not found") from error


@router.post("/playbook-runs/{run_id}/cancel", response_model=RunRecord)
async def cancel_playbook_run(run_id: str):
    """Stop a running run. It ends ``cancelled`` and queues no review item."""
    try:
        return await get_gtm_service().cancel_run(run_id)
    except RunNotFoundError as error:
        raise HTTPException(404, "run not found") from error
    except RunNotRunningError as error:
        raise HTTPException(409, "Run is not running") from error


@router.get("/review-items", response_model=list[ReviewItemView])
async def list_review_items(
    status: Literal["pending", "approved", "rejected"] | None = None,
    space_id: SpaceQuery = None,
    no_space: NoSpaceQuery = False,
):
    wanted = ReviewStatus(status) if status else None
    rows = await run_in_threadpool(
        partial(
            get_gtm_service().review_views,
            wanted,
            space_id=space_id,
            include_no_space=no_space,
        )
    )
    return [
        ReviewItemView(
            run_id=record.run_id,
            space_id=record.space_id,
            item=record.item,
            draft=result.draft if result else None,
            brief=result.brief if result else None,
            created_at=record.created_at,
        )
        for record, result in rows
    ]


def _failed_checks(
    item_id: str,
) -> list[CheckResult]:  # sync: call in a thread
    try:
        item = get_gtm_service().store.get_review_item(item_id).item
    except ReviewItemNotFoundError:
        return []
    return [check for check in item.checks if not check.passed]


async def _conflict(item_id: str, error: ReviewError) -> HTTPException:
    failed = await run_in_threadpool(_failed_checks, item_id)
    return HTTPException(
        409,
        {
            "message": str(error),
            "failed_checks": [
                check.model_dump(mode="json") for check in failed
            ],
        },
    )


@router.post("/review-items/{item_id}/approve", response_model=ReviewItem)
async def approve_review_item(item_id: str, body: ApproveBody):
    try:
        return await run_in_threadpool(
            get_gtm_service().approve, item_id, body.reviewer
        )
    except ReviewItemNotFoundError as error:
        raise HTTPException(404, "review item not found") from error
    except ReviewError as error:
        raise await _conflict(item_id, error) from error


@router.post("/review-items/{item_id}/reject", response_model=ReviewItem)
async def reject_review_item(item_id: str, body: RejectBody):
    try:
        return await run_in_threadpool(
            get_gtm_service().reject, item_id, body.reviewer, body.reason
        )
    except ReviewItemNotFoundError as error:
        raise HTTPException(404, "review item not found") from error
    except ReviewError as error:
        raise await _conflict(item_id, error) from error


@router.get("/spaces/{space_id}/settings", response_model=SpaceSettingsRecord)
async def get_space_settings(space_id: SpacePath):
    """The Space's GTM settings; the defaults (revision 0) when none are
    saved. The Brain does not check that the Space exists."""
    return await run_in_threadpool(get_gtm_service().space_settings, space_id)


@router.put("/spaces/{space_id}/settings", response_model=SpaceSettingsSaved)
async def put_space_settings(space_id: SpacePath, body: SpaceSettings):
    """Replace the Space's GTM settings. Pending drafts in the Space are
    checked again against the new send policy in the same transaction;
    approved and rejected items keep the checks they were decided with."""
    record, rechecked = await run_in_threadpool(
        get_gtm_service().save_space_settings, space_id, body
    )
    return SpaceSettingsSaved(**record.model_dump(), rechecked=rechecked)


@router.get("/spaces/{space_id}/usage", response_model=SpaceUsage)
async def get_space_usage(space_id: SpacePath):
    """What the Space has used, counted from the local GTM store: runs by
    state, drafts by review status and distinct accounts. Read-only; a
    Space with no runs reads as zeros. Model calls and tokens are not
    recorded for GTM runs, so they are not part of the reply."""
    return await run_in_threadpool(get_gtm_service().space_usage, space_id)


@router.get("/usage/no-space", response_model=SpaceUsage)
async def get_no_space_usage():
    """The same counts as Space usage for the runs that have no Space (No
    Space); ``space_id`` is null. Read-only; no such runs read as zeros."""
    return await run_in_threadpool(get_gtm_service().no_space_usage)


@router.post("/spaces/{space_id}/runs/move", response_model=MoveRunsResult)
async def move_runs_into_space(space_id: SpacePath, body: MoveRunsBody):
    """Move runs from No Space, with their review items, into this Space.
    All or nothing: 404 for an unknown run, 409 for a run in another Space."""
    try:
        moved, rechecked = await run_in_threadpool(
            get_gtm_service().move_runs, space_id, body.run_ids
        )
    except RunNotFoundError as error:
        raise HTTPException(404, "run not found") from error
    except RunInOtherSpaceError as error:
        raise HTTPException(409, "Run belongs to another Space") from error
    return MoveRunsResult(space_id=space_id, moved=moved, rechecked=rechecked)
