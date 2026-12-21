# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Paged account rows and review items, and global search, under ``/gtm``
(ADR 0012). Included at the end of ``gtm_controller``, whose review views
it reuses. ``/gtm/playbook-runs/page`` lives in ``gtm_controller``, before
the route it would otherwise be read as."""

from __future__ import annotations

from functools import partial
from typing import Literal

from fastapi import APIRouter, HTTPException, Query
from fastapi.concurrency import run_in_threadpool
from northgtm_gtm import ReviewStatus
from pydantic import BaseModel, Field

from app.controller.gtm_campaigns_controller import ReviewPage
from app.controller.gtm_controller import (
    NoSpaceQuery,
    SpaceQuery,
    build_review_views,
    parse_cursor,
)
from app.gtm.lists import MAX_PAGE, AccountRow, SearchResults
from app.gtm.service import get_gtm_service

router = APIRouter()


class AccountRowsPage(BaseModel):
    rows: list[AccountRow]
    total: int = Field(
        description="Accounts in the scope, or those the search finds."
    )
    next_after: str | None = Field(
        default=None, description="Cursor for the next page; null at the end."
    )


def _every(space_id: str | None, no_space: bool) -> bool:
    """A Space, No Space, or with neither every Space."""
    if space_id is not None and no_space:
        raise HTTPException(422, "send space_id or no_space=true, not both")
    return space_id is None and not no_space


def _text(q: str | None) -> str | None:
    return (q or "").strip() or None


@router.get("/account-rows", response_model=AccountRowsPage)
async def account_rows(
    space_id: SpaceQuery = None,
    no_space: NoSpaceQuery = False,
    q: str | None = Query(None, max_length=200),
    after: str | None = Query(None, max_length=600),
    limit: int = Query(100, ge=1, le=MAX_PAGE),
):
    """One row per account in a Space or No Space, newest event first: its
    latest run, or the import for an account never researched. With
    neither, one row per account researched in any Space. With ``q``, the
    accounts whose website or HubSpot company name contains it."""
    rows, total = await run_in_threadpool(
        partial(
            get_gtm_service().lists.account_rows,
            space_id,
            _text(q),
            parse_cursor(after),
            limit,
            every=_every(space_id, no_space),
        )
    )
    last = rows[-1] if len(rows) == limit else None
    return AccountRowsPage(
        rows=rows,
        total=total,
        next_after=f"{last.at.isoformat()}|{last.domain}" if last else None,
    )


@router.get("/review-items/page", response_model=ReviewPage)
async def review_items_page(
    status: Literal["pending", "approved", "rejected"] = "pending",
    space_id: SpaceQuery = None,
    no_space: NoSpaceQuery = False,
    after: str | None = Query(None, max_length=300),
    limit: int = Query(100, ge=1, le=MAX_PAGE),
):
    """Review items of a status newest first, a page at a time, and how
    many there are in all."""
    rows, total = await run_in_threadpool(
        get_gtm_service().lists.review_page,
        space_id,
        no_space,
        ReviewStatus(status),
        parse_cursor(after),
        limit,
    )
    views = await build_review_views(rows)
    last = rows[-1][0] if len(rows) == limit else None
    return ReviewPage(
        items=views,
        total=total,
        next_after=(
            f"{last.created_at.isoformat()}|{last.item.id}" if last else None
        ),
    )


@router.get("/search", response_model=SearchResults)
async def search(
    q: str = Query("", max_length=200),
    space_id: SpaceQuery = None,
    limit: int = Query(20, ge=1, le=50),
):
    """Accounts by website or company name, claims by text and drafts by
    subject or body, in one Space or, without ``space_id``, everywhere.
    Without ``q``, the newest of each."""
    return await run_in_threadpool(
        get_gtm_service().lists.search, space_id, q.strip(), limit
    )
