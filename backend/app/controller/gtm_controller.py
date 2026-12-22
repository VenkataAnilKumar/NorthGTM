# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Authenticated local GTM API: playbook runs, the human review queue, each
Space's GTM settings, imported accounts and the search test.

Nothing here sends anything. Approving a review item records a decision by a
named reviewer; items whose checks fail cannot be approved.
"""

from __future__ import annotations

from datetime import datetime
from functools import partial
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from fastapi.concurrency import run_in_threadpool
from northgtm_gtm import (
    Battlecard,
    CheckResult,
    CsvImportError,
    DigestEdit,
    Draft,
    DraftEdit,
    EditChange,
    EditError,
    LaunchKit,
    LaunchKitEdit,
    PipelineDigest,
    Playbook,
    PlaybookInputError,
    PlaybookRun,
    ResearchBrief,
    ReviewError,
    ReviewItem,
    ReviewStatus,
    Sequence,
    SkippedRow,
    SpaceSettings,
    current_output,
    normalize_domain,
    parse_account_csv,
)
from northgtm_gtm.content import BattlecardAnswer, SequenceAnswer
from northgtm_gtm.mail import is_suppressed
from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.auth import require_local_control_principal
from app.controller import (
    gtm_deals_controller,
    gtm_deletions_controller,
    gtm_hubspot_controller,
    gtm_mail_controller,
    gtm_schedules_controller,
    gtm_session_links_controller,
)
from app.gtm import StartRunRequest, get_gtm_service
from app.gtm.mail_store import DraftSaveRecord, MailStore
from app.gtm.search_tool import check_searxng
from app.gtm.service import (
    EXPORT_MEDIA_TYPES,
    TOO_MANY_RUNS_DETAIL,
    ExportNotAvailableError,
    InvalidPlaybookError,
    UnknownPlaybookError,
)
from app.gtm.store import (
    SPACE_ID_PATTERN,
    AccountHasRunsError,
    AccountNotFoundError,
    AccountRecord,
    ImportResult,
    ReviewItemNotFoundError,
    ReviewItemRecord,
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
router.include_router(gtm_mail_controller.router)
router.include_router(gtm_hubspot_controller.router)
router.include_router(gtm_deals_controller.router)
router.include_router(gtm_schedules_controller.router)
router.include_router(gtm_deletions_controller.router)


class OriginalOutput(BaseModel):
    """The model's output of an edited item; one field is set."""

    draft: Draft | None = None
    sequence: Sequence | None = None
    battlecard: Battlecard | None = None
    launch_kit: LaunchKit | None = None
    digest: PipelineDigest | None = None


class ReviewItemView(BaseModel):
    """A review item with the output and research a reviewer needs to judge
    it. One of draft, sequence, battlecard, launch_kit and digest is set."""

    run_id: str
    space_id: str | None = None
    campaign_id: str | None = Field(
        default=None,
        description="The campaign whose run wrote it; null when a person "
        "started the run.",
    )
    started_by_agent: bool = Field(
        default=False,
        description="True when an agent started the run over MCP.",
    )
    item: ReviewItem
    draft: Draft | None = None
    sequence: Sequence | None = None
    battlecard: Battlecard | None = None
    launch_kit: LaunchKit | None = None
    digest: PipelineDigest | None = None
    brief: ResearchBrief | None = None
    created_at: datetime
    original: OriginalOutput | None = Field(
        default=None,
        description="The model's output, set only when a person edited it; "
        "draft, sequence, battlecard and launch_kit above are then the edit.",
    )
    edited_by: str | None = None
    edited_at: datetime | None = None
    saves: list[DraftSaveRecord] = Field(
        default_factory=list,
        description="Every save of this item to a drafts folder, oldest first.",
    )
    contact_email: str | None = Field(
        default=None,
        description="The run's contact address as entered; set in the "
        "review list, where Save to drafts needs it.",
    )
    recipient_suppressed: bool = Field(
        default=False,
        description="Whether the address of the latest save is on the "
        "Space's suppression list; set in the review list.",
    )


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
    revision: int = Field(
        ge=0, description="The item's revision when the reviewer loaded it."
    )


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
    """Which No Space runs to move: ``run_ids``, the runs of ``domains``,
    or with ``all`` every No Space run that names an account (L-4)."""

    run_ids: list[Annotated[str, StringConstraints(min_length=1)]] = Field(
        default_factory=list, max_length=500
    )
    domains: list[
        Annotated[str, StringConstraints(min_length=1, max_length=253)]
    ] = Field(default_factory=list, max_length=500)
    all: bool = False

    @model_validator(mode="after")
    def _one_source(self) -> MoveRunsBody:
        if sum((bool(self.run_ids), bool(self.domains), self.all)) != 1:
            raise ValueError("send one of run_ids, domains or all")
        return self


class RunsPage(BaseModel):
    runs: list[RunRecord]
    total: int
    next_after: str | None = Field(
        default=None, description="Cursor for the next page; null at the end."
    )


def parse_cursor(after: str | None) -> tuple[str, str] | None:
    """A ``"{at}|{id}"`` cursor as its two parts; None without one."""
    if not after:
        return None
    at, separator, key = after.partition("|")
    if not separator or not at or not key:
        raise HTTPException(422, "after must be a cursor from an earlier page")
    return at, key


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
    except Exception as error:
        raise run_start_error(error) from error


def run_start_error(error: BaseException) -> BaseException:
    """The HTTP refusal for a run that couldn't start; other errors as
    they are. The MCP start tools share it (ADR 0014)."""
    if isinstance(error, UnknownPlaybookError):
        return HTTPException(404, f"unknown playbook {error.args[0]!r}")
    if isinstance(error, TooManyRunsError):
        return HTTPException(429, TOO_MANY_RUNS_DETAIL)
    if isinstance(
        error, (InvalidPlaybookError, PlaybookInputError, ValueError)
    ):
        return HTTPException(422, str(error))
    return error


@router.get("/playbook-runs", response_model=list[RunRecord])
async def list_playbook_runs(
    limit: int = Query(100, ge=1, le=500),
    space_id: SpaceQuery = None,
    no_space: NoSpaceQuery = False,
    playbook_id: str | None = Query(None, max_length=100),
):
    return await run_in_threadpool(
        partial(
            get_gtm_service().store.list_runs,
            limit,
            space_id=space_id,
            include_no_space=no_space,
            playbook_id=playbook_id,
        )
    )


# Before /playbook-runs/{run_id}, which would otherwise match "page".
@router.get("/playbook-runs/page", response_model=RunsPage)
async def page_playbook_runs(
    space_id: SpaceQuery = None,
    no_space: NoSpaceQuery = False,
    playbook_id: str | None = Query(None, max_length=100),
    account_domain: str | None = Query(None, max_length=253),
    after: str | None = Query(None, max_length=300),
    limit: int = Query(100, ge=1, le=100),
):
    """Runs newest first, a page at a time, and how many match in all."""
    runs, total = await run_in_threadpool(
        partial(
            get_gtm_service().lists.runs_page,
            space_id,
            no_space,
            playbook_id=playbook_id,
            account_domain=(
                normalize_domain(account_domain) if account_domain else None
            ),
            after=parse_cursor(after),
            limit=limit,
        )
    )
    last = runs[-1] if len(runs) == limit else None
    return RunsPage(
        runs=runs,
        total=total,
        next_after=f"{last.created_at.isoformat()}|{last.id}"
        if last
        else None,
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
    run_id: Annotated[
        list[str] | None,
        Query(
            max_length=100,
            description="Only these runs' items, every one of them.",
        ),
    ] = None,
):
    wanted = ReviewStatus(status) if status else None
    rows = await run_in_threadpool(
        partial(
            get_gtm_service().review_views,
            wanted,
            space_id=space_id,
            include_no_space=no_space,
            run_ids=run_id or None,
        )
    )
    return await build_review_views(rows)


async def build_review_views(
    rows: list[tuple[ReviewItemRecord, PlaybookRun | None]],
) -> list[ReviewItemView]:
    """Review views for stored items, with their saves to drafts folders
    and the recipient fields Save to drafts needs."""
    mail = MailStore(get_gtm_service().store)
    saves = await run_in_threadpool(
        mail.saves_for, [record.item.id for record, _ in rows]
    )
    emails = await run_in_threadpool(
        mail.contact_emails, list({record.run_id for record, _ in rows})
    )
    suppressed = await run_in_threadpool(
        mail.suppression_lists,
        {item_saves[-1].space_id for item_saves in saves.values()},
    )
    return [
        review_view(
            record.run_id,
            record.space_id,
            record.item,
            record.created_at,
            result,
            saves.get(record.item.id, []),
        ).model_copy(
            update={
                "contact_email": emails.get(record.run_id),
                "campaign_id": record.campaign_id,
                "started_by_agent": record.started_by_agent,
                "recipient_suppressed": _last_recipient_suppressed(
                    saves.get(record.item.id, []), suppressed
                ),
            }
        )
        for record, result in rows
    ]


def _last_recipient_suppressed(
    item_saves: list[DraftSaveRecord], lists: dict[str, frozenset[str]]
) -> bool:
    if not item_saves:
        return False
    last = item_saves[-1]
    entries = lists.get(last.space_id, frozenset())
    return is_suppressed(last.recipient, entries) is not None


def review_view(
    run_id: str,
    space_id: str | None,
    item: ReviewItem,
    created_at: datetime,
    result: PlaybookRun | None,
    saves: list[DraftSaveRecord] | None = None,
) -> ReviewItemView:
    """The view of an item with its current output (the edit when there is
    one) and, for an edited item, the model's original."""
    if result is None:
        return ReviewItemView(
            run_id=run_id,
            space_id=space_id,
            item=item,
            created_at=created_at,
            saves=saves or [],
        )
    out = current_output(result)
    edit = result.edit
    return ReviewItemView(
        run_id=run_id,
        space_id=space_id,
        item=item,
        draft=out.draft,
        sequence=out.sequence,
        battlecard=out.battlecard,
        launch_kit=out.launch_kit,
        digest=out.digest,
        brief=result.brief,
        created_at=created_at,
        original=OriginalOutput(
            draft=result.draft,
            sequence=result.sequence,
            battlecard=result.battlecard,
            launch_kit=result.launch_kit,
            digest=result.digest,
        )
        if edit
        else None,
        edited_by=edit.editor if edit else None,
        edited_at=edit.edited_at if edit else None,
        saves=saves or [],
    )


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


class EditOutput(BaseModel):
    """The editable fields of the item's kind; exactly one is set. Named
    fields, not a union: a battlecard's fields all have defaults, so any
    object would validate as one."""

    draft: DraftEdit | None = None
    sequence: SequenceAnswer | None = None
    battlecard: BattlecardAnswer | None = None
    launch_kit: LaunchKitEdit | None = None
    digest: DigestEdit | None = None

    @model_validator(mode="after")
    def _one_kind(self) -> EditOutput:
        set_ = [
            v
            for v in (
                self.draft,
                self.sequence,
                self.battlecard,
                self.launch_kit,
                self.digest,
            )
            if v is not None
        ]
        if len(set_) != 1:
            raise ValueError(
                "set exactly one of draft, sequence, battlecard, launch_kit,"
                " digest"
            )
        return self

    @property
    def change(self) -> EditChange:
        return next(
            v
            for v in (
                self.draft,
                self.sequence,
                self.battlecard,
                self.launch_kit,
                self.digest,
            )
            if v is not None
        )


class EditBody(BaseModel):
    editor: ReviewerName
    revision: int = Field(
        ge=0, description="The item's revision when the editor opened it."
    )
    output: EditOutput


class DiscardBody(BaseModel):
    editor: ReviewerName
    revision: int = Field(ge=0)


def _edited_view(item_id: str, run: PlaybookRun) -> ReviewItemView:
    record = get_gtm_service().store.get_review_item(item_id)
    return review_view(
        record.run_id, record.space_id, record.item, record.created_at, run
    )


@router.put("/review-items/{item_id}/edit", response_model=ReviewItemView)
async def save_review_edit(item_id: str, body: EditBody):
    """Save a person's edit of a pending item and check it again."""
    try:
        run = await run_in_threadpool(
            get_gtm_service().save_edit,
            item_id,
            body.editor,
            body.revision,
            body.output.change,
        )
    except ReviewItemNotFoundError as error:
        raise HTTPException(404, "review item not found") from error
    except EditError as error:
        raise HTTPException(
            422, {"message": str(error), "field": error.field}
        ) from error
    except ReviewError as error:
        raise HTTPException(409, {"message": str(error)}) from error
    return await run_in_threadpool(_edited_view, item_id, run)


@router.post(
    "/review-items/{item_id}/edit/discard", response_model=ReviewItemView
)
async def discard_review_edit(item_id: str, body: DiscardBody):
    """Return a pending item to the model's original and check it again."""
    try:
        run = await run_in_threadpool(
            get_gtm_service().discard_edit, item_id, body.revision
        )
    except ReviewItemNotFoundError as error:
        raise HTTPException(404, "review item not found") from error
    except ReviewError as error:
        raise HTTPException(409, {"message": str(error)}) from error
    return await run_in_threadpool(_edited_view, item_id, run)


@router.post("/review-items/{item_id}/approve", response_model=ReviewItem)
async def approve_review_item(item_id: str, body: ApproveBody):
    try:
        return await run_in_threadpool(
            get_gtm_service().approve, item_id, body.reviewer, body.revision
        )
    except ReviewItemNotFoundError as error:
        raise HTTPException(404, "review item not found") from error
    except ReviewError as error:
        raise await _conflict(item_id, error) from error


@router.get("/review-items/{item_id}/export")
async def export_review_item(item_id: str, format: Literal["md", "pptx"]):
    """An approved battlecard or pipeline digest as Markdown, or launch kit
    slides as a deck."""
    try:
        name, body = await run_in_threadpool(
            get_gtm_service().export, item_id, format
        )
    except ReviewItemNotFoundError as error:
        raise HTTPException(404, "review item not found") from error
    except ExportNotAvailableError as error:
        raise HTTPException(409, str(error)) from error
    return Response(
        body,
        media_type=EXPORT_MEDIA_TYPES[format],
        headers={"Content-Disposition": f'attachment; filename="{name}"'},
    )


@router.post("/review-items/{item_id}/reject", response_model=ReviewItem)
async def reject_review_item(item_id: str, body: RejectBody):
    try:
        return await run_in_threadpool(
            get_gtm_service().reject,
            item_id,
            body.reviewer,
            body.reason,
            body.revision,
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
            partial(
                get_gtm_service().move_runs,
                space_id,
                body.run_ids,
                domains=(
                    [normalize_domain(domain) for domain in body.domains]
                    if body.domains
                    else None
                ),
                all_accounts=body.all,
            )
        )
    except RunNotFoundError as error:
        raise HTTPException(404, "run not found") from error
    except RunInOtherSpaceError as error:
        raise HTTPException(409, "Run belongs to another Space") from error
    return MoveRunsResult(space_id=space_id, moved=moved, rechecked=rechecked)


class ImportAccountsBody(BaseModel):
    csv: str = Field(description="The CSV file's text.")


class ImportAccountsResult(ImportResult):
    skipped: list[SkippedRow]


class UndoImportResult(BaseModel):
    removed: int
    kept: int = Field(description="Accounts kept because a run names them.")


class SearchTestBody(BaseModel):
    url: str


def _error(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, {"code": code, "message": message})


@router.post(
    "/spaces/{space_id}/accounts/import", response_model=ImportAccountsResult
)
async def import_accounts(space_id: SpacePath, body: ImportAccountsBody):
    """Import the domains in a CSV file into the Space, in one transaction.
    A file-level problem stores nothing: 413 ``too_large`` over 1,000,000
    bytes, 422 ``no_domain_column``, ``too_many_rows`` or ``bad_csv``."""
    try:
        parsed = parse_account_csv(body.csv)
    except CsvImportError as error:
        status = 413 if error.code == "too_large" else 422
        raise _error(status, error.code, error.message) from error
    result = await run_in_threadpool(
        get_gtm_service().store.import_accounts, space_id, parsed.rows
    )
    return ImportAccountsResult(**result.model_dump(), skipped=parsed.skipped)


@router.delete("/imports/{import_id}", response_model=UndoImportResult)
async def undo_import(import_id: str):
    """Remove the accounts an import added, except those a run in their
    Space names."""
    removed, kept = await run_in_threadpool(
        get_gtm_service().store.undo_import, import_id
    )
    return UndoImportResult(removed=removed, kept=kept)


@router.get("/accounts", response_model=list[AccountRecord])
async def list_accounts(
    space_id: Annotated[
        str | None,
        Query(
            pattern=SPACE_ID_PATTERN,
            description="Only this Space's accounts; every Space's without.",
        ),
    ] = None,
    domain: str | None = Query(
        None, max_length=253, description="Only this account's rows."
    ),
):
    """Imported accounts, newest first. Researched accounts come from runs."""
    return await run_in_threadpool(
        get_gtm_service().store.list_accounts,
        space_id,
        normalize_domain(domain) if domain else None,
    )


@router.delete("/accounts/{account_id}", status_code=204)
async def remove_account(account_id: str):
    """Remove an imported account. 409 ``has_runs`` when a run in its Space
    names its domain."""
    try:
        await run_in_threadpool(
            get_gtm_service().store.remove_account, account_id
        )
    except AccountNotFoundError as error:
        raise _error(404, "not_found", "account not found") from error
    except AccountHasRunsError as error:
        raise _error(
            409, "has_runs", "a run in this Space researched this account"
        ) from error
    return Response(status_code=204)


@router.post("/search/test")
async def run_search_test(body: SearchTestBody) -> dict:
    """Run the test search ``example`` against a SearXNG address."""
    return await run_in_threadpool(check_searxng, body.url)


# Last: the campaigns and lists routers import this module's review views.
from app.controller import (  # noqa: E402
    gtm_campaigns_controller,
    gtm_lists_controller,
    gtm_mcp_controller,
)

router.include_router(gtm_campaigns_controller.router)
router.include_router(gtm_lists_controller.router)
router.include_router(gtm_mcp_controller.router)
