# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Test a Space's mailbox and save an approved email to its drafts folder.

This is the only way a GTM item leaves NorthGTM, and it sends nothing: the
email is stored as a draft in the person's own mailbox and they send it from
their mail app (decision 5, ADR 0007). Every save is checked again first and
recorded.
"""

from __future__ import annotations

import threading
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Literal

from northgtm_gtm import (
    Channel,
    CheckResult,
    Contact,
    PlaybookRun,
    ReviewStatus,
    all_passed,
    current_output,
)
from northgtm_gtm.mail import build_draft_message, is_suppressed, valid_email
from northgtm_gtm.runner import check_output

from app.gtm.imap_drafts import (
    DraftsSession,
    ImapStepError,
    MailboxServer,
    Step,
    open_drafts,
)
from app.gtm.mail_store import (
    DraftSaveRecord,
    MailboxRecord,
    MailboxSettings,
    MailStore,
)
from app.gtm.store import GtmStore
from app.workspace_bundle.secrets import (
    WorkspaceSecretBroker,
    WorkspaceSecretBrokerError,
    WorkspaceSecretIdentity,
)

SECRET_REVISION_ID = "gtm-mailbox"
SECRET_SLOT_ID = "imap-password"

PasswordState = Literal["available", "missing", "needs_rebind", "unknown"]


class SaveRefusedError(ValueError):
    """The item can't be saved. ``code`` names why; ``message`` is shown;
    ``failed_checks`` holds the failing check for ``check_failed``."""

    def __init__(
        self,
        code: str,
        message: str,
        failed_checks: list[CheckResult] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.failed_checks = failed_checks or []


class SaveInProgressError(RuntimeError):
    """Another save of the same item is running."""


class PasswordUnavailableError(RuntimeError):
    """The secret store can't give the Brain the mailbox password."""


class SaveFailedError(RuntimeError):
    """A mailbox step failed; ``saves`` holds every email this attempt
    recorded, saved or failed."""

    def __init__(
        self, error: ImapStepError, saves: list[DraftSaveRecord]
    ) -> None:
        super().__init__(str(error))
        self.step = error.step
        self.detail = error.detail
        self.saves = saves


def _identity(
    space_id: str, secret_ref: str, digest: str
) -> WorkspaceSecretIdentity:
    return WorkspaceSecretIdentity(
        secret_ref=secret_ref,
        account_scope_digest=digest,
        space_id=space_id,
        revision_id=SECRET_REVISION_ID,
        slot_id=SECRET_SLOT_ID,
    )


def _server(settings: MailboxSettings) -> MailboxServer:
    return MailboxServer(
        host=settings.host,
        port=settings.port,
        security=settings.security,
        username=settings.username,
        drafts_folder=settings.drafts_folder,
    )


class DraftsFolderService:
    def __init__(
        self,
        store: GtmStore,
        mail: MailStore,
        *,
        broker: Callable[[], WorkspaceSecretBroker] = (
            WorkspaceSecretBroker.from_environment
        ),
        opener: Callable[[MailboxServer, str], DraftsSession] = open_drafts,
        now: Callable[[], datetime] = lambda: datetime.now(UTC).astimezone(),
    ) -> None:
        self._store = store
        self.mail = mail
        self._broker = broker
        self._open = opener
        self._now = now
        self._saving: set[str] = set()
        self._lock = threading.Lock()

    # -- password --------------------------------------------------------
    def _password(self, space_id: str, secret_ref: str, digest: str) -> str:
        try:
            (resolution,) = self._broker().resolve_many(
                (_identity(space_id, secret_ref, digest),)
            )
        except WorkspaceSecretBrokerError as error:
            raise PasswordUnavailableError(str(error)) from error
        return resolution.value

    def password_state(self, mailbox: MailboxRecord) -> PasswordState:
        try:
            (verification,) = self._broker().verify_many(
                (
                    _identity(
                        mailbox.space_id,
                        mailbox.secret_ref,
                        mailbox.account_scope_digest,
                    ),
                )
            )
        except WorkspaceSecretBrokerError:
            return "unknown"
        return verification.state

    # -- mailbox ---------------------------------------------------------
    def test_and_save_mailbox(
        self,
        space_id: str,
        settings: MailboxSettings,
        secret_ref: str,
        digest: str,
    ) -> tuple[MailboxRecord, str | None, str]:
        """Connect, log in and find the drafts folder with the password the
        app just stored; save the mailbox only if every step passes.
        Returns the mailbox, the secret reference it replaced, and the
        drafts folder found. Raises ImapStepError or
        PasswordUnavailableError."""
        password = self._password(space_id, secret_ref, digest)
        session = self._open(_server(settings), password)
        folder = session.name
        session.close()
        record, replaced = self.mail.save_mailbox(
            space_id, settings, secret_ref, digest
        )
        return record, replaced, folder

    # -- save ------------------------------------------------------------
    def save_to_drafts(
        self,
        item_id: str,
        saved_by: str,
        *,
        recipient: str | None = None,
        again: bool = False,
    ) -> list[DraftSaveRecord]:
        """Save the approved email draft, or each unsaved email of an
        approved sequence, to the Space's drafts folder. Returns the rows
        this attempt recorded. Raises SaveRefusedError,
        SaveInProgressError, PasswordUnavailableError or SaveFailedError."""
        with self._lock:
            if item_id in self._saving:
                raise SaveInProgressError(item_id)
            self._saving.add(item_id)
        try:
            return self._save(item_id, saved_by, recipient, again)
        finally:
            with self._lock:
                self._saving.discard(item_id)

    def _save(
        self,
        item_id: str,
        saved_by: str,
        typed_recipient: str | None,
        again: bool,
    ) -> list[DraftSaveRecord]:
        record = self._store.get_review_item(item_id)
        item = record.item
        if item.status is not ReviewStatus.APPROVED:
            raise SaveRefusedError(
                "not_approved", "Only an approved item can be saved."
            )
        if record.space_id is None:
            raise SaveRefusedError(
                "no_space", "This run has no Space, so no mailbox."
            )
        run_record = self._store.get_run(record.run_id)
        run: PlaybookRun | None = run_record.result
        if run is None:
            raise SaveRefusedError("no_output", "The run has no output.")
        output = current_output(run)
        if output.draft is not None and output.draft.channel is Channel.EMAIL:
            emails = [(None, output.draft.subject or "", output.draft.body)]
        elif output.sequence is not None:
            emails = [
                (email.day, email.subject or "", email.body)
                for email in output.sequence.emails
            ]
        else:
            raise SaveRefusedError(
                "not_email", "Only an email draft or a sequence can be saved."
            )
        mailbox = self.mail.get_mailbox(record.space_id)
        if mailbox is None:
            raise SaveRefusedError(
                "no_mailbox", "Set up a mailbox in Space settings."
            )
        settings = self._store.get_space_settings(record.space_id)
        if not settings.unsubscribe_line:
            raise SaveRefusedError(
                "no_unsubscribe_line",
                "Add an unsubscribe line in Space settings.",
            )
        contact = _contact(run_record.request)
        checks = check_output(run, contact, settings.send_policy)
        if not all_passed(checks):
            failing = next(check for check in checks if not check.passed)
            raise SaveRefusedError(
                "check_failed",
                f"Can't save: {failing.name} fails. {failing.detail}",
                [failing],
            )
        earlier = self.mail.saves_for([item_id]).get(item_id, [])
        saved = [save for save in earlier if save.status == "saved"]
        saved_days = {save.day for save in saved}
        remaining = [email for email in emails if email[0] not in saved_days]
        if saved and not again:
            raise SaveRefusedError(
                "already_saved",
                "This item was saved before; confirm to save again.",
            )
        if remaining:
            # The rest of a sequence goes to the address its first days went to.
            recipient = (
                saved[-1].recipient
                if saved
                else _recipient(contact, typed_recipient)
            )
        else:  # every email was saved: a confirmed copy
            remaining = emails
            recipient = _recipient(contact, typed_recipient)
        entry = is_suppressed(recipient, settings.send_policy.suppressed)
        if entry is not None:
            raise SaveRefusedError(
                "suppressed", f"{recipient} is on the suppression list."
            )
        password = self._password(
            mailbox.space_id, mailbox.secret_ref, mailbox.account_scope_digest
        )
        common = {
            "review_item_id": item_id,
            "space_id": record.space_id,
            "saved_by": saved_by,
            "approver": item.decided_by or "",
            "mailbox_address": mailbox.sender_address,
            "recipient": recipient,
        }
        recorded: list[DraftSaveRecord] = []
        try:
            session = self._open(_server(mailbox), password)
        except ImapStepError as error:
            recorded.append(
                self.mail.record_save(
                    **common,
                    day=remaining[0][0],
                    folder=mailbox.drafts_folder,
                    status="failed",
                    failed_step=error.step.value,
                    detail=error.detail,
                )
            )
            raise SaveFailedError(error, recorded) from error
        try:
            for day, subject, body in remaining:
                at = self._now()
                message, message_id = build_draft_message(
                    sender_name=mailbox.sender_name,
                    sender_address=mailbox.sender_address,
                    recipient=recipient,
                    subject=subject,
                    body=body,
                    unsubscribe_line=settings.unsubscribe_line,
                    now=at,
                )
                try:
                    session.append(message, at)
                except ImapStepError as error:
                    recorded.append(
                        self.mail.record_save(
                            **common,
                            day=day,
                            folder=session.name,
                            status="failed",
                            failed_step=error.step.value,
                            detail=error.detail,
                        )
                    )
                    raise SaveFailedError(error, recorded) from error
                recorded.append(
                    self.mail.record_save(
                        **common,
                        day=day,
                        folder=session.name,
                        message_id=message_id,
                        status="saved",
                    )
                )
        finally:
            session.close()
        return recorded


def _contact(request: dict) -> Contact | None:
    value = request.get("contact")
    return Contact.model_validate(value) if value else None


def _recipient(contact: Contact | None, typed: str | None) -> str:
    """The contact's address when it is valid, else the typed one."""
    if contact is not None and contact.email and valid_email(contact.email):
        return contact.email
    if typed is None:
        raise SaveRefusedError(
            "no_recipient",
            "This contact has no address. Enter one."
            if contact is None or not contact.email
            else "The contact's address isn't valid. Enter one.",
        )
    if not valid_email(typed):
        raise SaveRefusedError("bad_recipient", "Enter a valid email address.")
    return typed


__all__ = [
    "DraftsFolderService",
    "PasswordUnavailableError",
    "SaveFailedError",
    "SaveInProgressError",
    "SaveRefusedError",
    "Step",
    "get_drafts_folder_service",
]


_services: dict[int, DraftsFolderService] = {}
_services_lock = threading.Lock()


def get_drafts_folder_service() -> DraftsFolderService:
    """The service for the Brain's GTM store, made once: its per-item save
    lock must be shared by every request."""
    from app.gtm.service import get_gtm_service

    store = get_gtm_service().store
    with _services_lock:
        service = _services.get(id(store))
        if service is None or service._store is not store:
            service = DraftsFolderService(store, MailStore(store))
            _services[id(store)] = service
        return service
