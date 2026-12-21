# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Deleting GTM data under ``/gtm`` (ADR 0013): a preview and a delete of
a run or accounts, the deletion log, **Delete old records**, and a Space's
GTM data. The app deletes linked Sessions before calling the delete, and
the stored secrets after a Space delete."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Query
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.gtm.deletion import (
    MAX_DAYS,
    MIN_DAYS,
    Accounts,
    BlockCode,
    Counts,
    DeletionBlockedError,
    DeletionPage,
    Preview,
    Retention,
    RetentionDeleted,
    SpaceBusyError,
    SpaceDeleted,
    delete_space,
    get_gtm_deletions,
)
from app.gtm.store import SPACE_ID_PATTERN, RunNotFoundError

router = APIRouter()

MAX_ACCOUNTS = 20_000

SpacePath = Annotated[str, Path(pattern=SPACE_ID_PATTERN)]
SpaceId = Annotated[str, StringConstraints(pattern=SPACE_ID_PATTERN)]
Domain = Annotated[str, StringConstraints(min_length=1, max_length=253)]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]
Days = Annotated[int, Field(ge=MIN_DAYS, le=MAX_DAYS)]

BLOCK_MESSAGES: dict[BlockCode, str] = {
    "researching": "A run here is still researching.",
    "import_running": "A HubSpot import is running in this Space.",
    "saving": "A draft here is being saved to a mailbox.",
}


class Target(BaseModel):
    """One run, or accounts: listed websites in a Space or No Space, or
    every account of a Space as **Add to campaign** selects them."""

    run_id: str | None = Field(default=None, max_length=200)
    space_id: SpaceId | None = None
    no_space: bool = False
    domains: list[Domain] = Field(
        default_factory=list, max_length=MAX_ACCOUNTS
    )
    all_in_space: bool = False
    q: str | None = Field(default=None, max_length=200)
    except_domains: list[Domain] = Field(
        default_factory=list, max_length=MAX_ACCOUNTS
    )

    @model_validator(mode="after")
    def _one_target(self) -> Target:
        if self.run_id is not None:
            if (
                self.space_id
                or self.no_space
                or self.domains
                or self.all_in_space
                or self.q
                or self.except_domains
            ):
                raise ValueError("send run_id alone")
            return self
        if (self.space_id is None) == (not self.no_space):
            raise ValueError("send space_id or no_space=true")
        if self.all_in_space:
            if self.space_id is None:
                raise ValueError("all_in_space needs a space_id")
            if self.domains:
                raise ValueError("send domains or all_in_space, not both")
        elif self.q or self.except_domains:
            raise ValueError("q and except_domains go with all_in_space")
        elif not self.domains:
            raise ValueError("send domains, all_in_space or run_id")
        return self

    def accounts(self) -> Accounts:
        return Accounts(
            space_id=self.space_id,
            domains=self.domains,
            all_in_space=self.all_in_space,
            q=(self.q or "").strip() or None,
            except_domains=self.except_domains,
        )


class DeleteBody(Target):
    deleted_by: Name


class RetentionBody(BaseModel):
    days: Days | None = Field(description="Null turns Delete old records off.")


class RetentionSaved(RetentionDeleted):
    days: int | None


def _blocked(error: DeletionBlockedError) -> HTTPException:
    return HTTPException(
        409,
        {
            "code": error.code,
            "message": BLOCK_MESSAGES[error.code],
            "deleted": error.deleted.model_dump(),
        },
    )


def _run_not_found() -> HTTPException:
    return HTTPException(
        404, {"code": "not_found", "message": "Run not found"}
    )


@router.post("/deletions/preview", response_model=Preview)
async def preview_deletion(body: Target):
    """What a delete would remove, the Sessions linked to the accounts (the
    app deletes them first), and the block that stops it, if any."""
    deletions = get_gtm_deletions()
    try:
        if body.run_id is not None:
            return await run_in_threadpool(deletions.preview_run, body.run_id)
        return await run_in_threadpool(
            deletions.preview_accounts, body.accounts()
        )
    except RunNotFoundError as error:
        raise _run_not_found() from error


@router.post("/deletions", response_model=Counts)
async def delete(body: DeleteBody):
    """Delete a run (D-3) or accounts (D-1, D-2) and log each deletion.
    409 with a block's code; ``deleted`` holds what earlier batches of a
    long selection removed before the block."""
    deletions = get_gtm_deletions()
    try:
        if body.run_id is not None:
            return await run_in_threadpool(
                deletions.delete_run, body.run_id, body.deleted_by
            )
        return await run_in_threadpool(
            deletions.delete_accounts, body.accounts(), body.deleted_by
        )
    except RunNotFoundError as error:
        raise _run_not_found() from error
    except DeletionBlockedError as error:
        raise _blocked(error) from error


@router.get("/deletions", response_model=DeletionPage)
async def deletion_log(
    space_id: Annotated[str | None, Query(pattern=SPACE_ID_PATTERN)] = None,
    no_space: bool = False,
    after: str | None = Query(None, max_length=300),
    limit: int = Query(100, ge=1, le=100),
):
    """A Space's or No Space's deletion log, newest first (D-7)."""
    if (space_id is None) == (not no_space):
        raise HTTPException(422, "send space_id or no_space=true")
    return await run_in_threadpool(
        get_gtm_deletions().log, space_id, after, limit
    )


@router.get("/spaces/{space_id}/retention", response_model=Retention)
async def get_retention(space_id: SpacePath):
    """**Delete old records**: the age in days, or null when off."""
    return await run_in_threadpool(get_gtm_deletions().retention, space_id)


@router.get(
    "/spaces/{space_id}/retention/preview", response_model=RetentionDeleted
)
async def preview_retention(
    space_id: SpacePath,
    days: Annotated[int, Query(ge=MIN_DAYS, le=MAX_DAYS)],
):
    """The runs and drafts a pass with this age would delete now."""
    return await run_in_threadpool(
        get_gtm_deletions().preview_retention, space_id, days
    )


@router.put("/spaces/{space_id}/retention", response_model=RetentionSaved)
async def save_retention(space_id: SpacePath, body: RetentionBody):
    """Save **Delete old records**; when on, a pass runs at once and the
    answer counts what it deleted."""
    deleted = await run_in_threadpool(
        get_gtm_deletions().set_retention, space_id, body.days
    )
    return RetentionSaved(days=body.days, **deleted.model_dump())


@router.delete("/spaces/{space_id}", response_model=SpaceDeleted)
async def delete_space_data(space_id: SpacePath):
    """D-5: stop the Space's work, delete every GTM record of the Space,
    and return the mailbox and HubSpot secret references for the app to
    delete. A Space with no GTM data returns both null."""
    try:
        return await delete_space(space_id)
    except SpaceBusyError as error:
        raise HTTPException(
            503,
            {
                "code": "busy",
                "message": f"The {error} in this Space didn't stop in time.",
            },
        ) from error
