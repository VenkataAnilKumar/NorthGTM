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

"""Authenticated local GTM API: playbook runs and the human review queue.

Nothing here sends anything. Approving a review item records a decision by a
named reviewer; items whose checks fail cannot be approved.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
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
)
from pydantic import BaseModel, StringConstraints

from app.auth import require_local_control_principal
from app.controller import gtm_session_links_controller
from app.gtm import StartRunRequest, get_gtm_service
from app.gtm.service import (
    TOO_MANY_RUNS_DETAIL,
    InvalidPlaybookError,
    UnknownPlaybookError,
)
from app.gtm.store import (
    ReviewItemNotFoundError,
    RunNotFoundError,
    RunNotRunningError,
    RunRecord,
    TooManyRunsError,
)

router = APIRouter(
    prefix="/gtm", dependencies=[Depends(require_local_control_principal)]
)
router.include_router(gtm_session_links_controller.router)


class ReviewItemView(BaseModel):
    """A review item with the draft and research a reviewer needs to judge it."""

    run_id: str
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
async def list_playbook_runs(limit: int = Query(100, ge=1, le=500)):
    return await run_in_threadpool(get_gtm_service().store.list_runs, limit)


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
):
    wanted = ReviewStatus(status) if status else None
    rows = await run_in_threadpool(get_gtm_service().review_views, wanted)
    return [
        ReviewItemView(
            run_id=record.run_id,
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
