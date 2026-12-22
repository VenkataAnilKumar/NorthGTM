# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Campaigns and campaign runs under ``/gtm`` (ADR 0009), included at the
end of ``gtm_controller``, whose review views it reuses. A model key is
accepted only in the bodies that start or resume a campaign run, is kept in
the Brain's memory, and is never stored or returned."""

from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Path, Query
from fastapi.concurrency import run_in_threadpool
from northgtm_gtm import ReviewStatus, Seniority
from northgtm_gtm.campaigns import parse_title_words
from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.controller.gtm_controller import ReviewItemView, build_review_views
from app.gtm.campaigns import (
    MAX_CAMPAIGN_ACCOUNTS,
    Campaign,
    CampaignAccountPage,
    CampaignFullError,
    CampaignNameTakenError,
    CampaignNotFoundError,
    CampaignRun,
    CampaignRunActiveError,
    CampaignRunNotFoundError,
    CampaignRunStateError,
    NoMatchingContactError,
    NotInSpaceError,
    Preview,
    RunSettings,
    Scope,
)
from app.gtm.search_tool import SearchSettings
from app.gtm.service import (
    ModelSettings,
    get_gtm_service,
    gtm_max_concurrent_runs,
)
from app.gtm.store import SPACE_ID_PATTERN

router = APIRouter()

SpacePath = Annotated[str, Path(pattern=SPACE_ID_PATTERN)]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]
Domain = Annotated[str, StringConstraints(min_length=1, max_length=253)]
Text = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=2000)
]
SearchText = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=200)
]


def _error(status: int, code: str, message: str, **extra: object):
    return HTTPException(status, {"code": code, "message": message, **extra})


def _not_found() -> HTTPException:
    return _error(404, "not_found", "Campaign not found")


def _full(error: CampaignFullError) -> HTTPException:
    return _error(
        409,
        "campaign_full",
        f"A campaign holds at most {MAX_CAMPAIGN_ACCOUNTS} accounts",
        current=error.current,
        adding=error.adding,
    )


class AccountsBody(BaseModel):
    domains: list[Domain] = Field(
        default_factory=list, max_length=MAX_CAMPAIGN_ACCOUNTS + 1
    )
    all_in_space: bool = Field(
        default=False,
        description="Add every account in the Space; the Brain resolves them.",
    )
    q: SearchText | None = Field(
        default=None,
        description="With all_in_space, only the accounts whose website or "
        "company name contains this text, as the Accounts search finds them.",
    )
    except_domains: list[Domain] = Field(
        default_factory=list,
        max_length=MAX_CAMPAIGN_ACCOUNTS + 1,
        description="With all_in_space, accounts left out: those unticked "
        "after Select all.",
    )

    @model_validator(mode="after")
    def _one_source(self) -> AccountsBody:
        if self.all_in_space and self.domains:
            raise ValueError("send domains or all_in_space, not both")
        if (self.q or self.except_domains) and not self.all_in_space:
            raise ValueError("q and except_domains go with all_in_space")
        return self


class CreateBody(AccountsBody):
    name: Name


class RenameBody(BaseModel):
    name: Name


class Added(BaseModel):
    added: int
    already: int = Field(description="Accounts that were already in it.")


class Created(Added):
    campaign: Campaign


class SpaceAccountCount(BaseModel):
    total: int


class PreviewBody(BaseModel):
    title_words: Text
    scope: Scope = "all"


class StartBody(BaseModel):
    playbook_id: str
    persona: Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=1, max_length=2000
        ),
    ]
    angle: Text = ""
    title_words: Text
    seniority: Seniority
    scope: Scope = "all"
    model: ModelSettings
    search: SearchSettings | None = None


class ResumeBody(BaseModel):
    model: ModelSettings
    search: SearchSettings | None = None


class ReviewPage(BaseModel):
    items: list[ReviewItemView]
    total: int
    next_after: str | None = Field(
        default=None, description="Cursor for the next page; null at the end."
    )


def _queue():
    return get_gtm_service().campaigns


def campaign_queue():
    return _queue()


def campaign_store():
    return _queue().store


def run_settings(
    playbook_id: str,
    persona: str,
    angle: str,
    title_words: str,
    seniority: Seniority,
    scope: Scope,
) -> RunSettings:
    return RunSettings(
        playbook_id=playbook_id,
        persona=persona,
        angle=angle,
        title_words=parse_title_words(title_words),
        seniority=seniority,
        scope=scope,
    )


def campaign_start_error(error: BaseException) -> BaseException:
    """The HTTP refusal for a campaign run that couldn't start; other
    errors as they are. The MCP tool shares it (ADR 0014)."""
    if isinstance(error, CampaignNotFoundError):
        return _not_found()
    if isinstance(error, CampaignRunActiveError):
        return _error(409, "run_active", "This campaign already has a run")
    if isinstance(error, NoMatchingContactError):
        return _error(
            422, "no_matching_contact", "No account has a matching contact"
        )
    if isinstance(error, ValueError):
        return _error(422, "invalid", str(error))
    return error


@router.get("/spaces/{space_id}/campaigns", response_model=list[Campaign])
async def list_campaigns(space_id: SpacePath):
    return await run_in_threadpool(_queue().store.list, space_id)


@router.post(
    "/spaces/{space_id}/campaigns", status_code=201, response_model=Created
)
async def create_campaign(space_id: SpacePath, body: CreateBody):
    try:
        campaign, added, already = await run_in_threadpool(
            _queue().store.create,
            space_id,
            body.name,
            body.domains,
            body.all_in_space,
            body.q,
            body.except_domains,
        )
    except CampaignNameTakenError as error:
        raise _error(
            409, "name_taken", "A campaign with this name exists"
        ) from error
    except CampaignFullError as error:
        raise _full(error) from error
    except NotInSpaceError as error:
        raise _error(
            422, "not_in_space", f"Not in this Space: {error}"
        ) from error
    return Created(campaign=campaign, added=added, already=already)


@router.get(
    "/spaces/{space_id}/accounts/count", response_model=SpaceAccountCount
)
async def count_space_accounts(
    space_id: SpacePath, q: str | None = Query(None, max_length=200)
):
    """How many accounts the Space has, imported or researched; with ``q``,
    how many the Accounts search finds."""
    total = await run_in_threadpool(
        _queue().store.count_space_accounts,
        space_id,
        (q or "").strip() or None,
    )
    return SpaceAccountCount(total=total)


@router.get("/campaigns/{campaign_id}", response_model=Campaign)
async def get_campaign(campaign_id: str):
    try:
        return await run_in_threadpool(_queue().store.get, campaign_id)
    except CampaignNotFoundError as error:
        raise _not_found() from error


@router.patch("/campaigns/{campaign_id}", response_model=Campaign)
async def rename_campaign(campaign_id: str, body: RenameBody):
    try:
        return await run_in_threadpool(
            _queue().store.rename, campaign_id, body.name
        )
    except CampaignNotFoundError as error:
        raise _not_found() from error
    except CampaignNameTakenError as error:
        raise _error(
            409, "name_taken", "A campaign with this name exists"
        ) from error


@router.delete("/campaigns/{campaign_id}", status_code=204)
async def delete_campaign(campaign_id: str):
    try:
        await _queue().delete_campaign(campaign_id)
    except CampaignNotFoundError as error:
        raise _not_found() from error


@router.get(
    "/campaigns/{campaign_id}/accounts", response_model=CampaignAccountPage
)
async def campaign_accounts(
    campaign_id: str,
    after: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
):
    try:
        return await run_in_threadpool(
            _queue().store.accounts, campaign_id, after, limit
        )
    except CampaignNotFoundError as error:
        raise _not_found() from error


@router.post("/campaigns/{campaign_id}/accounts", response_model=Added)
async def add_campaign_accounts(campaign_id: str, body: AccountsBody):
    try:
        added, already = await run_in_threadpool(
            _queue().store.add_accounts,
            campaign_id,
            body.domains,
            body.all_in_space,
            body.q,
            body.except_domains,
        )
    except CampaignNotFoundError as error:
        raise _not_found() from error
    except CampaignFullError as error:
        raise _full(error) from error
    except NotInSpaceError as error:
        raise _error(
            422, "not_in_space", f"Not in this Space: {error}"
        ) from error
    return Added(added=added, already=already)


@router.delete("/campaigns/{campaign_id}/accounts/{domain}", status_code=204)
async def remove_campaign_account(campaign_id: str, domain: str):
    try:
        removed = await run_in_threadpool(
            _queue().store.remove_account, campaign_id, domain
        )
    except CampaignNotFoundError as error:
        raise _not_found() from error
    if not removed:
        raise _error(
            404, "not_in_campaign", "The account isn't in this campaign"
        )


@router.post("/campaigns/{campaign_id}/preview", response_model=Preview)
async def preview_campaign_run(campaign_id: str, body: PreviewBody):
    try:
        return await run_in_threadpool(
            _queue().store.preview,
            campaign_id,
            body.title_words,
            body.scope,
            gtm_max_concurrent_runs(),
        )
    except CampaignNotFoundError as error:
        raise _not_found() from error


@router.post(
    "/campaigns/{campaign_id}/runs",
    status_code=202,
    response_model=CampaignRun,
)
async def start_campaign_run(campaign_id: str, body: StartBody):
    settings = run_settings(
        body.playbook_id,
        body.persona,
        body.angle,
        body.title_words,
        body.seniority,
        body.scope,
    )
    try:
        return await _queue().start(
            campaign_id, settings, body.model, body.search
        )
    except Exception as error:
        raise campaign_start_error(error) from error


@router.get("/campaign-runs", response_model=list[CampaignRun])
async def latest_campaign_runs(limit: int = Query(50, ge=1, le=100)):
    return await run_in_threadpool(_queue().store.latest_runs, limit)


async def _change(action, run_id: str, *args) -> CampaignRun:
    try:
        return await action(run_id, *args)
    except CampaignRunNotFoundError as error:
        raise _error(404, "not_found", "Campaign run not found") from error
    except CampaignRunStateError as error:
        raise _error(
            409, "wrong_state", f"The campaign run is {error.args[0]}"
        ) from error
    except ValueError as error:
        raise _error(422, "invalid", str(error)) from error


@router.post("/campaign-runs/{run_id}/pause", response_model=CampaignRun)
async def pause_campaign_run(run_id: str):
    return await _change(_queue().pause, run_id)


@router.post("/campaign-runs/{run_id}/resume", response_model=CampaignRun)
async def resume_campaign_run(run_id: str, body: ResumeBody):
    return await _change(_queue().resume, run_id, body.model, body.search)


@router.post("/campaign-runs/{run_id}/cancel", response_model=CampaignRun)
async def cancel_campaign_run(run_id: str):
    return await _change(_queue().cancel, run_id)


@router.get("/campaigns/{campaign_id}/review-items", response_model=ReviewPage)
async def campaign_review_items(
    campaign_id: str,
    status: Literal["pending", "approved", "rejected"] = "pending",
    after: str | None = Query(None, max_length=200),
    limit: int = Query(100, ge=1, le=100),
):
    cursor = None
    if after:
        created_at, _, item_id = after.partition("|")
        cursor = (created_at, item_id)
    rows, total = await run_in_threadpool(
        _queue().store.review_page,
        campaign_id,
        ReviewStatus(status),
        cursor,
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
