# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""A Space's mailbox and suppression list, and saving an approved email to
the mailbox's drafts folder (Phase 5, ADR 0007).

Nothing here sends mail. Saving stores a draft in the person's own mailbox;
they send it from their mail app. The mailbox password never passes through
this API: the app stores it in the desktop secret store and sends only its
reference.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Query
from fastapi.concurrency import run_in_threadpool
from northgtm_gtm import CsvImportError, SkippedRow
from northgtm_gtm.mail import (
    normalize_suppression,
    parse_suppression_csv,
    valid_email,
)
from pydantic import BaseModel, Field, StringConstraints, field_validator

from app.gtm.drafts_folder import (
    PasswordState,
    PasswordUnavailableError,
    SaveFailedError,
    SaveInProgressError,
    SaveRefusedError,
    get_drafts_folder_service,
)
from app.gtm.imap_drafts import ImapStepError
from app.gtm.mail_store import (
    DraftSaveRecord,
    MailboxRecord,
    MailboxSettings,
    SuppressionPage,
)
from app.gtm.store import SPACE_ID_PATTERN, ReviewItemNotFoundError

router = APIRouter()

SpacePath = Annotated[str, Path(pattern=SPACE_ID_PATTERN)]
Text = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=254)
]
OneLine = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=254,
        pattern=r"^[^\r\n]*$",
    ),
]


def _error(
    status: int, code: str, message: str, **extra: object
) -> HTTPException:
    return HTTPException(status, {"code": code, "message": message, **extra})


# -- mailbox -------------------------------------------------------------


class MailboxBody(MailboxSettings):
    host: OneLine
    port: int = Field(ge=1, le=65535)
    username: OneLine
    sender_name: OneLine
    sender_address: OneLine
    drafts_folder: Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, max_length=254, pattern=r"^[^\r\n\"]*$"
        ),
    ] = ""
    secret_ref: Annotated[
        str, StringConstraints(pattern=r"^wsvault_[A-Za-z0-9_-]{32}$")
    ]
    account_scope_digest: Annotated[
        str, StringConstraints(pattern=r"^[a-f0-9]{64}$")
    ]

    @field_validator("sender_address")
    @classmethod
    def _address(cls, value: str) -> str:
        if not valid_email(value):
            raise ValueError("Enter a valid email address.")
        return value


class MailboxView(BaseModel):
    mailbox: MailboxRecord | None
    password_state: PasswordState | None = Field(
        default=None,
        description="Whether the secret store still holds the password; "
        "null without a mailbox.",
    )


class MailboxSaved(BaseModel):
    mailbox: MailboxRecord
    drafts_folder: str = Field(description="The drafts folder found or named.")
    replaced_secret_ref: str | None = Field(
        description="The previous password's reference, for the app to delete."
    )


@router.get("/spaces/{space_id}/mailbox", response_model=MailboxView)
async def get_mailbox(space_id: SpacePath):
    service = get_drafts_folder_service()
    mailbox = await run_in_threadpool(service.mail.get_mailbox, space_id)
    if mailbox is None:
        return MailboxView(mailbox=None)
    state = await run_in_threadpool(service.password_state, mailbox)
    return MailboxView(mailbox=mailbox, password_state=state)


@router.put("/spaces/{space_id}/mailbox", response_model=MailboxSaved)
async def put_mailbox(space_id: SpacePath, body: MailboxBody):
    """Test the mailbox (TLS, login, drafts folder) and save it only if
    every step passes. 422 ``mailbox_test`` names the failed step; 503
    ``password_unavailable`` when the secret store can't give the password."""
    settings = MailboxSettings(
        **body.model_dump(exclude={"secret_ref", "account_scope_digest"})
    )
    try:
        record, replaced, folder = await run_in_threadpool(
            get_drafts_folder_service().test_and_save_mailbox,
            space_id,
            settings,
            body.secret_ref,
            body.account_scope_digest,
        )
    except ImapStepError as error:
        raise _error(
            422, "mailbox_test", error.detail, step=error.step.value
        ) from error
    except PasswordUnavailableError as error:
        raise _error(
            503, "password_unavailable", "Couldn't read the mailbox password."
        ) from error
    return MailboxSaved(
        mailbox=record, drafts_folder=folder, replaced_secret_ref=replaced
    )


@router.delete("/spaces/{space_id}/mailbox", response_model=MailboxView)
async def delete_mailbox(space_id: SpacePath):
    """Delete the mailbox; the reply holds what was deleted so the app can
    delete the password from the secret store. Save records stay."""
    removed = await run_in_threadpool(
        get_drafts_folder_service().mail.delete_mailbox, space_id
    )
    return MailboxView(mailbox=removed)


# -- suppression list ------------------------------------------------------


class SuppressionBody(BaseModel):
    entry: Text


class SuppressionsAdded(BaseModel):
    added: int
    existing: int = Field(description="Entries already on the list.")
    rechecked: int = Field(description="Pending drafts checked again.")


class SuppressionsImported(SuppressionsAdded):
    skipped: list[SkippedRow]


class SuppressionRemoved(BaseModel):
    removed: bool
    rechecked: int


@router.get("/spaces/{space_id}/suppressions", response_model=SuppressionPage)
async def list_suppressions(
    space_id: SpacePath,
    q: Annotated[str, Query(max_length=254)] = "",
    limit: Annotated[int, Query(ge=1, le=100)] = 100,
):
    """The newest entries containing ``q`` and the size of the whole list."""
    return await run_in_threadpool(
        get_drafts_folder_service().mail.list_suppressions, space_id, q, limit
    )


@router.post(
    "/spaces/{space_id}/suppressions", response_model=SuppressionsAdded
)
async def add_suppression(space_id: SpacePath, body: SuppressionBody):
    """Add an address or ``@domain``; pending drafts are checked again.
    422 ``not_address`` for anything else."""
    entry = normalize_suppression(body.entry)
    if entry is None:
        raise _error(
            422,
            "not_address",
            "Enter an email address or a domain starting with @.",
        )
    added, existing, rechecked = await run_in_threadpool(
        get_drafts_folder_service().mail.add_suppressions, space_id, [entry]
    )
    return SuppressionsAdded(
        added=added, existing=existing, rechecked=rechecked
    )


@router.delete(
    "/spaces/{space_id}/suppressions", response_model=SuppressionRemoved
)
async def remove_suppression(
    space_id: SpacePath,
    entry: Annotated[str, Query(min_length=1, max_length=254)],
):
    removed, rechecked = await run_in_threadpool(
        get_drafts_folder_service().mail.remove_suppression, space_id, entry
    )
    return SuppressionRemoved(removed=removed, rechecked=rechecked)


class ImportSuppressionsBody(BaseModel):
    csv: str = Field(description="The CSV file's text.")


@router.post(
    "/spaces/{space_id}/suppressions/import",
    response_model=SuppressionsImported,
)
async def import_suppressions(
    space_id: SpacePath, body: ImportSuppressionsBody
):
    """Import the ``email`` column of a CSV file in one transaction. A
    file-level problem stores nothing: 413 ``too_large``, 422
    ``no_email_column``, ``too_many_rows`` or ``bad_csv``."""
    try:
        parsed = parse_suppression_csv(body.csv)
    except CsvImportError as error:
        status = 413 if error.code == "too_large" else 422
        raise _error(status, error.code, error.message) from error
    added, existing, rechecked = await run_in_threadpool(
        get_drafts_folder_service().mail.add_suppressions,
        space_id,
        parsed.entries,
    )
    return SuppressionsImported(
        added=added,
        existing=existing,
        rechecked=rechecked,
        skipped=parsed.skipped,
    )


# -- save to drafts --------------------------------------------------------


class SaveToDraftsBody(BaseModel):
    saved_by: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=200),
    ]
    recipient: OneLine | None = Field(
        default=None,
        description="Used only when the contact has no valid address.",
    )
    again: bool = Field(
        default=False,
        description="Confirms saving an item that was saved before.",
    )


class SavedToDrafts(BaseModel):
    saves: list[DraftSaveRecord]


@router.post(
    "/review-items/{item_id}/save-to-drafts", response_model=SavedToDrafts
)
async def save_to_drafts(item_id: str, body: SaveToDraftsBody):
    """Save an approved email draft, or each unsaved email of an approved
    sequence, to the Space mailbox's drafts folder. Nothing is sent.

    409 ``in_progress`` while another save of the item runs, or the
    refusal's code (``not_approved``, ``check_failed``, ``suppressed``,
    ``already_saved`` ...); 422 ``no_recipient`` or ``bad_recipient``; 502
    ``mailbox`` with the failed step and the emails this attempt recorded;
    503 ``password_unavailable``."""
    try:
        saves = await run_in_threadpool(
            get_drafts_folder_service().save_to_drafts,
            item_id,
            body.saved_by,
            recipient=body.recipient,
            again=body.again,
        )
    except ReviewItemNotFoundError as error:
        raise HTTPException(404, "review item not found") from error
    except SaveInProgressError as error:
        raise _error(
            409, "in_progress", "This item is being saved already."
        ) from error
    except SaveRefusedError as error:
        status = (
            422 if error.code in {"no_recipient", "bad_recipient"} else 409
        )
        extra = (
            {
                "failed_checks": [
                    check.model_dump(mode="json")
                    for check in error.failed_checks
                ]
            }
            if error.failed_checks
            else {}
        )
        raise _error(status, error.code, error.message, **extra) from error
    except SaveFailedError as error:
        raise _error(
            502,
            "mailbox",
            error.detail,
            step=error.step.value,
            saves=[save.model_dump(mode="json") for save in error.saves],
        ) from error
    except PasswordUnavailableError as error:
        raise _error(
            503,
            "password_unavailable",
            "Couldn't read the mailbox password. Restart NorthGTM and try again.",
        ) from error
    return SavedToDrafts(saves=saves)
