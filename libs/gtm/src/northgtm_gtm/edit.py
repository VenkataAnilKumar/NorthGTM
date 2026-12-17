# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""A person's edit of a pending run's output (ADR 0006).

The edit request carries only the fields a person may change; the edited
output is built from the original, so ids, the account, the contact, the
channel, sequence days, provenance and a battlecard's stored Offer stay as
the model's run set them. The kind's checks then run on the result.
"""

from datetime import datetime

from pydantic import BaseModel, Field

from .accounts import Contact
from .content import (
    SEQUENCE_DAYS,
    BattlecardAnswer,
    LaunchEmail,
    OnePager,
    SequenceAnswer,
    Slide,
)
from .outreach import Channel, SendPolicy
from .review import ReviewError, ReviewItem, ReviewStatus, _require_pending
from .runner import OutputEdit, PlaybookRun, check_output


class DraftEdit(BaseModel):
    subject: str | None = None
    body: str = Field(min_length=1)
    claim_ids: list[str] = Field(default_factory=list)


class LaunchKitEdit(BaseModel):
    email: LaunchEmail
    one_pager: OnePager
    slides: list[Slide]


class DigestEdit(BaseModel):
    """A pipeline digest's summary; its figures can't be edited."""

    summary: str


EditChange = DraftEdit | SequenceAnswer | BattlecardAnswer | LaunchKitEdit | DigestEdit


class EditError(ReviewError):
    """An edit that can't be saved; ``field`` names where, for the form."""

    def __init__(self, field: str, message: str) -> None:
        super().__init__(f"{field}: {message}")
        self.field = field


def _filled(value: str | None, field: str) -> str:
    if value is None or not value.strip():
        raise EditError(field, "enter text")
    return value


def _edited_output(run: PlaybookRun, change: EditChange) -> dict[str, object]:
    if run.draft is not None:
        if not isinstance(change, DraftEdit):
            raise EditError("output", "this item is a draft")
        if run.draft.channel is Channel.LINKEDIN and change.subject:
            raise EditError("subject", "a LinkedIn draft has no subject")
        subject = (
            _filled(change.subject, "subject")
            if run.draft.channel is Channel.EMAIL
            else None
        )
        draft = run.draft.model_copy(
            update={
                "subject": subject,
                "body": _filled(change.body, "body"),
                "claim_ids": change.claim_ids,
            }
        )
        return {"draft": draft}
    if run.sequence is not None:
        if not isinstance(change, SequenceAnswer):
            raise EditError("output", "this item is a sequence")
        if len(change.emails) != len(run.sequence.emails):
            raise EditError("emails", f"a sequence has {len(SEQUENCE_DAYS)} emails")
        emails = [
            original.model_copy(
                update={
                    "subject": _filled(email.subject, f"emails.{n}.subject")
                    if original.channel is Channel.EMAIL
                    else None,
                    "body": _filled(email.body, f"emails.{n}.body"),
                    "claim_ids": email.claim_ids,
                }
            )
            for n, (original, email) in enumerate(
                zip(run.sequence.emails, change.emails, strict=True)
            )
        ]
        return {"sequence": run.sequence.model_copy(update={"emails": emails})}
    if run.battlecard is not None:
        if not isinstance(change, BattlecardAnswer):
            raise EditError("output", "this item is a battlecard")
        card = run.battlecard
        for name in ("overview", "products_and_pricing", "who_they_sell_to"):
            added = set(getattr(change, name)) - set(getattr(card, name))
            if added:
                raise EditError(name, "claims can only be removed from this section")
        for n, point in enumerate(change.positioning):
            _filled(point.text, f"positioning.{n}.text")
        for n, item in enumerate(change.objections):
            _filled(item.objection, f"objections.{n}.objection")
            _filled(item.answer, f"objections.{n}.answer")
        return {
            "battlecard": card.model_copy(
                update={
                    "overview": change.overview,
                    "products_and_pricing": change.products_and_pricing,
                    "who_they_sell_to": change.who_they_sell_to,
                    "positioning": change.positioning,
                    "objections": change.objections,
                }
            )
        }
    if run.launch_kit is not None:
        if not isinstance(change, LaunchKitEdit):
            raise EditError("output", "this item is a launch kit")
        _filled(change.email.subject, "email.subject")
        _filled(change.email.body, "email.body")
        _filled(change.one_pager.title, "one_pager.title")
        for n, paragraph in enumerate(change.one_pager.paragraphs):
            _filled(paragraph.text, f"one_pager.paragraphs.{n}.text")
        for n, slide in enumerate(change.slides):
            _filled(slide.title, f"slides.{n}.title")
            for m, bullet in enumerate(slide.bullets):
                _filled(bullet.text, f"slides.{n}.bullets.{m}.text")
        return {
            "launch_kit": run.launch_kit.model_copy(
                update={
                    "email": change.email,
                    "one_pager": change.one_pager,
                    "slides": change.slides,
                }
            )
        }
    if run.digest is not None:
        if not isinstance(change, DigestEdit):
            raise EditError("output", "this item is a pipeline digest")
        summary = _filled(change.summary, "summary").strip()
        return {"digest": run.digest.model_copy(update={"summary": summary})}
    raise EditError("output", "the run has no output to edit")


def _pending_item(run: PlaybookRun) -> ReviewItem:
    item = run.review_item
    if item is None:
        raise ReviewError("the run has no review item")
    _require_pending(item)
    return item


def apply_edit(
    run: PlaybookRun,
    change: EditChange,
    editor: str,
    at: datetime,
    contact: Contact | None,
    policy: SendPolicy,
) -> PlaybookRun:
    """The run with ``change`` saved as its edit and its checks run again.
    Replaces any earlier edit; the original output is untouched."""
    item = _pending_item(run)
    if not editor.strip():
        raise ReviewError("an edit needs a named editor")
    edit = OutputEdit(
        editor=editor.strip(), edited_at=at, **_edited_output(run, change)
    )
    return _rechecked(run.model_copy(update={"edit": edit}), item, contact, policy)


def discard_edit(
    run: PlaybookRun, contact: Contact | None, policy: SendPolicy
) -> PlaybookRun:
    """The run back on its original output, checked again."""
    item = _pending_item(run)
    if run.edit is None:
        raise ReviewError("the item has no edit to discard")
    return _rechecked(run.model_copy(update={"edit": None}), item, contact, policy)


def _rechecked(
    run: PlaybookRun, item: ReviewItem, contact: Contact | None, policy: SendPolicy
) -> PlaybookRun:
    checks = check_output(run, contact, policy)
    assert item.status is ReviewStatus.PENDING
    item = item.model_copy(update={"checks": checks, "revision": item.revision + 1})
    return run.model_copy(update={"checks": checks, "review_item": item})
