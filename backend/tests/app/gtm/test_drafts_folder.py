# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""Phase 5: the Space mailbox, the suppression list and saving an approved
email to the drafts folder, against a plain-text test IMAP server."""

from __future__ import annotations

import email
import imaplib
import logging
import socket
from datetime import datetime, timedelta, timezone
from email.policy import default
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from northgtm_gtm import (
    ActionKind,
    Contact,
    Draft,
    PlaybookRun,
    ResearchBrief,
    ReviewItem,
    RunStatus,
    Sequence,
    SequenceEmail,
    SpaceSettings,
    approve,
)
from northgtm_gtm.runner import check_output

from app.auth import require_local_control_principal
from app.controller import gtm_controller, gtm_mail_controller
from app.exception.handler import register_exception_handlers
from app.gtm import imap_drafts
from app.gtm.drafts_folder import DraftsFolderService
from app.gtm.imap_drafts import MailboxServer, open_drafts
from app.gtm.mail_store import MailStore
from app.gtm.service import GtmService, default_playbooks_dir
from app.gtm.store import GtmStore
from app.workspace_bundle.secrets import (
    WorkspaceSecretBrokerError,
    WorkspaceSecretResolution,
    WorkspaceSecretVerification,
)
from tests.app.gtm.fake_imap import FakeImapServer, Mailbox
from tests.app.gtm.test_service import brief_json

SPACE = "space_a"
SECRET_REF = "wsvault_" + "a" * 32
OTHER_REF = "wsvault_" + "b" * 32
DIGEST = "f" * 64
PASSWORD = "app-password-1"
UNSUBSCRIBE = "Reply 'unsubscribe' and I won't email you again."
NOW = datetime(2026, 12, 15, 9, 30, tzinfo=timezone(timedelta(hours=1)))


class FakeBroker:
    """The desktop secret store's broker: one stored value per reference."""

    def __init__(self) -> None:
        self.values = {SECRET_REF: PASSWORD, OTHER_REF: "wrong-password"}
        self.down = False
        self.resolved: list[object] = []

    def resolve_many(self, identities):
        if self.down:
            raise WorkspaceSecretBrokerError(
                "Workspace secret broker is unavailable"
            )
        out = []
        for identity in identities:
            assert identity.revision_id == "gtm-mailbox"
            assert identity.slot_id == "imap-password"
            self.resolved.append(identity)
            if identity.secret_ref not in self.values:
                raise WorkspaceSecretBrokerError(
                    "Workspace secret is unavailable"
                )
            out.append(
                WorkspaceSecretResolution(
                    identity=identity, value=self.values[identity.secret_ref]
                )
            )
        return tuple(out)

    def verify_many(self, identities):
        return tuple(
            WorkspaceSecretVerification(
                identity=identity,
                state="available"
                if identity.secret_ref in self.values
                else "missing",
            )
            for identity in identities
        )


def plain_opener(server: MailboxServer, password: str):
    """``open_drafts`` over a plain connection: the test server has no
    TLS. TLS itself is checked with the real opener below."""
    return open_drafts(
        server,
        password,
        opener=lambda srv, _context: imaplib.IMAP4(
            srv.host, srv.port, timeout=2
        ),
    )


@pytest.fixture
def imap():
    with FakeImapServer() as server:
        yield server


@pytest.fixture
def client(monkeypatch, tmp_path, imap):
    store = GtmStore(tmp_path / "gtm.sqlite3")
    service = GtmService(
        store, default_playbooks_dir(), model_builder=lambda settings: object()
    )
    broker = FakeBroker()
    drafts = DraftsFolderService(
        store,
        MailStore(store),
        broker=lambda: broker,
        opener=plain_opener,
        now=lambda: NOW,
    )
    monkeypatch.setattr(gtm_controller, "get_gtm_service", lambda: service)
    monkeypatch.setattr(
        gtm_mail_controller, "get_drafts_folder_service", lambda: drafts
    )
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)
    app.dependency_overrides[require_local_control_principal] = lambda: None
    with TestClient(app) as test_client:
        test_client.store = store
        test_client.drafts = drafts
        test_client.broker = broker
        test_client.imap = imap
        test_client.db_path = tmp_path / "gtm.sqlite3"
        yield test_client


def mailbox_body(imap, **changes):
    body = {
        "host": "127.0.0.1",
        "port": imap.port,
        "security": "tls",
        "username": "ana@northwind.example",
        "sender_name": "Ana Ruiz",
        "sender_address": "ana@northwind.example",
        "drafts_folder": "",
        "secret_ref": SECRET_REF,
        "account_scope_digest": DIGEST,
    }
    body.update(changes)
    return body


def set_up_space(client, *, unsubscribe=UNSUBSCRIBE, mailbox=True):
    settings = SpaceSettings(unsubscribe_line=unsubscribe).model_dump(
        mode="json"
    )
    assert (
        client.put(f"/gtm/spaces/{SPACE}/settings", json=settings).status_code
        == 200
    )
    if mailbox:
        response = client.put(
            f"/gtm/spaces/{SPACE}/mailbox", json=mailbox_body(client.imap)
        )
        assert response.status_code == 200, response.text


def contact(email_address="dev@ledgerline.example") -> Contact:
    return Contact(
        id="ct1",
        account_id="ledgerline",
        name="Dev Patel",
        seniority="manager",
        email=email_address,
    )


def queue(client, run_id="r1", *, kind="draft", who=None, decide=True):
    """A completed run in the Space with an approved (or pending) item."""
    who = contact() if who is None else who
    data = brief_json()
    claim = data["claims"][0]
    data["claims"] += [{**claim, "id": f"c{day}"} for day in (4, 8)]
    brief = ResearchBrief.model_validate(data)
    run = PlaybookRun(
        run_id=run_id,
        playbook_id="account-outreach"
        if kind == "draft"
        else "outbound-sequence",
        playbook_version=1,
        status=RunStatus.COMPLETED,
        brief=brief,
    )
    if kind == "draft":
        run.draft = Draft(
            id=f"{run_id}:draft",
            account_id="ledgerline",
            contact_id="ct1",
            channel="email",
            subject="Ledgerline’s SDR hiring",
            body="Saw you are hiring six SDRs.",
            claim_ids=["c1"],
        )
    else:
        run.sequence = Sequence(
            id=f"{run_id}:sequence",
            account_id="ledgerline",
            contact_id="ct1",
            emails=[
                SequenceEmail(
                    id=f"{run_id}:e{day}",
                    account_id="ledgerline",
                    contact_id="ct1",
                    channel="email",
                    day=day,
                    subject=f"Note {day}",
                    body=f"Saw you are hiring six SDRs ({day}).",
                    claim_ids=[f"c{day}"],
                )
                for day in (1, 4, 8)
            ],
        )
    store = client.store
    run.review_item = ReviewItem(
        id=f"{run_id}:review",
        action=ActionKind.SEND_EMAIL,
        subject_id=f"{run_id}:{kind}",
        checks=check_output(
            run, who, store.get_space_settings(SPACE).send_policy
        ),
    )
    store.create_run(
        run_id,
        run.playbook_id,
        {"inputs": {}, "contact": who.model_dump(mode="json")},
        space_id=SPACE,
    )
    store.finish_run(run_id, run)
    if decide:
        store.decide(
            f"{run_id}:review",
            0,
            lambda item: approve(item, reviewer="Rita Reviewer", at=NOW),
        )
    return f"{run_id}:review"


def save(client, item_id, **body):
    return client.post(
        f"/gtm/review-items/{item_id}/save-to-drafts",
        json={"saved_by": "Sam Saver", **body},
    )


# -- mailbox ---------------------------------------------------------------


def test_a_mailbox_is_tested_and_saved(client, imap):
    set_up_space(client, mailbox=False)
    response = client.put(
        f"/gtm/spaces/{SPACE}/mailbox", json=mailbox_body(imap)
    )
    assert response.status_code == 200, response.text
    assert response.json()["drafts_folder"] == "Drafts"
    assert response.json()["replaced_secret_ref"] is None
    view = client.get(f"/gtm/spaces/{SPACE}/mailbox").json()
    assert view["mailbox"]["sender_address"] == "ana@northwind.example"
    assert view["password_state"] == "available"
    assert "password" not in str(view["mailbox"]).lower().replace(
        "password_state", ""
    )


def test_changing_the_mailbox_returns_the_old_secret(client, imap):
    set_up_space(client)
    client.broker.values[OTHER_REF] = PASSWORD
    response = client.put(
        f"/gtm/spaces/{SPACE}/mailbox",
        json=mailbox_body(imap, secret_ref=OTHER_REF),
    )
    assert response.json()["replaced_secret_ref"] == SECRET_REF


@pytest.mark.parametrize(
    ("changes", "box", "step"),
    [
        ({"secret_ref": OTHER_REF}, Mailbox(), "login"),
        ({}, Mailbox(folders=[("\\HasNoChildren", "INBOX")]), "drafts_folder"),
        ({"drafts_folder": "Entwürfe"}, Mailbox(), "drafts_folder"),
    ],
)
def test_a_failed_test_names_its_step_and_saves_nothing(
    client, changes, box, step
):
    client.imap.box.folders = box.folders
    response = client.put(
        f"/gtm/spaces/{SPACE}/mailbox",
        json=mailbox_body(client.imap, **changes),
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "mailbox_test"
    assert response.json()["detail"]["step"] == step
    assert client.get(f"/gtm/spaces/{SPACE}/mailbox").json()["mailbox"] is None


def test_a_folder_named_drafts_is_used_without_the_flag(client, imap):
    imap.box.folders = [
        ("\\HasNoChildren", "INBOX"),
        ("\\HasNoChildren", "INBOX/Drafts"),
    ]
    response = client.put(
        f"/gtm/spaces/{SPACE}/mailbox", json=mailbox_body(imap)
    )
    assert response.json()["drafts_folder"] == "INBOX/Drafts"


def test_the_real_opener_refuses_a_server_without_tls(imap):
    server = MailboxServer(
        "127.0.0.1", imap.port, "tls", "ana@northwind.example"
    )
    with pytest.raises(imap_drafts.ImapStepError) as error:
        open_drafts(server, PASSWORD)
    assert error.value.step is imap_drafts.Step.TLS
    starttls = MailboxServer(
        "127.0.0.1", imap.port, "starttls", "ana@northwind.example"
    )
    with pytest.raises(imap_drafts.ImapStepError) as error:
        open_drafts(starttls, PASSWORD)
    assert error.value.step is imap_drafts.Step.TLS


def test_an_unreachable_server_fails_at_connect():
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    server = MailboxServer("127.0.0.1", port, "tls", "x")
    with pytest.raises(imap_drafts.ImapStepError) as error:
        open_drafts(server, PASSWORD)
    assert error.value.step is imap_drafts.Step.CONNECT


def test_bad_mailbox_values_are_refused(client, imap):
    for changes in (
        {"sender_address": "ana"},
        {"port": 0},
        {"host": "a\r\nb"},
        {"security": "none"},
        {"secret_ref": "plain-password"},
    ):
        response = client.put(
            f"/gtm/spaces/{SPACE}/mailbox", json=mailbox_body(imap, **changes)
        )
        assert (
            response.status_code != 200 or response.json().get("code") == 100
        )


def test_removing_the_mailbox_returns_its_secret(client):
    set_up_space(client)
    removed = client.delete(f"/gtm/spaces/{SPACE}/mailbox").json()
    assert removed["mailbox"]["secret_ref"] == SECRET_REF
    assert client.get(f"/gtm/spaces/{SPACE}/mailbox").json()["mailbox"] is None


# -- suppression list ------------------------------------------------------


def test_suppressing_a_contact_blocks_its_pending_draft(client):
    set_up_space(client)
    item = queue(client, decide=False)
    added = client.post(
        f"/gtm/spaces/{SPACE}/suppressions",
        json={"entry": "@Ledgerline.example"},
    ).json()
    assert added == {"added": 1, "existing": 0, "rechecked": 1}
    view = client.get("/gtm/review-items", params={"space_id": SPACE}).json()[
        0
    ]
    assert view["contact_email"] == "dev@ledgerline.example"
    failing = next(
        c
        for c in view["item"]["checks"]
        if c["name"] == "recipient_not_suppressed"
    )
    assert not failing["passed"]
    assert (
        failing["detail"] == "@ledgerline.example is on the suppression list"
    )
    removed = client.delete(
        f"/gtm/spaces/{SPACE}/suppressions",
        params={"entry": "@ledgerline.example"},
    ).json()
    assert removed == {"removed": True, "rechecked": 1}
    assert client.store.get_review_item(item).item.checks_passed


def test_suppressions_list_find_and_import(client):
    assert (
        client.post(
            f"/gtm/spaces/{SPACE}/suppressions", json={"entry": "nope"}
        ).json()["detail"]["code"]
        == "not_address"
    )
    client.post(
        f"/gtm/spaces/{SPACE}/suppressions", json={"entry": "a@x.example"}
    )
    again = client.post(
        f"/gtm/spaces/{SPACE}/suppressions", json={"entry": "A@X.example"}
    ).json()
    assert again["existing"] == 1
    imported = client.post(
        f"/gtm/spaces/{SPACE}/suppressions/import",
        json={"csv": "email\nb@x.example\na@x.example\nbad\n"},
    ).json()
    assert (imported["added"], imported["existing"]) == (1, 1)
    assert [row["reason"] for row in imported["skipped"]] == ["not_address"]
    page = client.get(
        f"/gtm/spaces/{SPACE}/suppressions", params={"q": "b@"}
    ).json()
    assert page["total"] == 2
    assert [entry["entry"] for entry in page["entries"]] == ["b@x.example"]
    bad = client.post(
        f"/gtm/spaces/{SPACE}/suppressions/import",
        json={"csv": "domain\nx.example\n"},
    )
    assert bad.json()["detail"]["code"] == "no_email_column"


# -- save to drafts --------------------------------------------------------


def test_an_approved_draft_is_saved_and_recorded(client, imap):
    set_up_space(client)
    item = queue(client)
    response = save(client, item)
    assert response.status_code == 200, response.text
    (record,) = response.json()["saves"]
    assert record["status"] == "saved"
    assert (record["saved_by"], record["approver"]) == (
        "Sam Saver",
        "Rita Reviewer",
    )
    assert record["recipient"] == "dev@ledgerline.example"
    assert record["folder"] == "Drafts"
    ((folder, flags, raw),) = imap.box.appended
    assert (folder, flags) == ("Drafts", "(\\Draft)")
    message = email.message_from_bytes(raw, policy=default)
    assert message["Message-ID"] == record["message_id"]
    assert message["From"] == "Ana Ruiz <ana@northwind.example>"
    assert message["To"] == "dev@ledgerline.example"
    assert message["Subject"] == "Ledgerline’s SDR hiring"
    assert message["Date"] == "Tue, 15 Dec 2026 09:30:00 +0100"
    assert message["List-Unsubscribe"] == (
        "<mailto:ana@northwind.example?subject=unsubscribe>"
    )
    body = message.get_content().replace("\r\n", "\n")
    assert body == f"Saw you are hiring six SDRs.\n\n{UNSUBSCRIBE}\n"
    view = client.get("/gtm/review-items", params={"space_id": SPACE}).json()[
        0
    ]
    assert [s["status"] for s in view["saves"]] == ["saved"]


def test_saving_again_needs_confirmation(client, imap):
    set_up_space(client)
    item = queue(client)
    save(client, item)
    refused = save(client, item)
    assert refused.status_code == 409
    assert refused.json()["detail"]["code"] == "already_saved"
    assert save(client, item, again=True).status_code == 200
    assert len(imap.box.appended) == 2


@pytest.mark.parametrize(
    ("setup", "code"),
    [
        ({"decide": False}, "not_approved"),
        ({"unsubscribe": ""}, "no_unsubscribe_line"),
        ({"mailbox": False}, "no_mailbox"),
    ],
)
def test_refusals(client, imap, setup, code):
    set_up_space(
        client,
        unsubscribe=setup.get("unsubscribe", UNSUBSCRIBE),
        mailbox=setup.get("mailbox", True),
    )
    item = queue(client, decide=setup.get("decide", True))
    response = save(client, item)
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == code
    assert imap.box.appended == []


def test_a_check_failing_after_approval_blocks_the_save(client, imap):
    set_up_space(client)
    item = queue(client)
    client.post(
        f"/gtm/spaces/{SPACE}/suppressions",
        json={"entry": "dev@ledgerline.example"},
    )
    response = save(client, item)
    assert response.json()["detail"]["code"] == "check_failed"
    (failing,) = response.json()["detail"]["failed_checks"]
    assert failing["name"] == "recipient_not_suppressed"
    assert (
        failing["detail"]
        == "dev@ledgerline.example is on the suppression list"
    )
    assert imap.box.appended == []


def test_a_contact_without_an_address_needs_a_typed_one(client, imap):
    set_up_space(client)
    item = queue(client, who=contact(None))
    missing = save(client, item)
    assert missing.status_code == 422
    assert missing.json()["detail"]["code"] == "no_recipient"
    assert save(client, item, recipient="not valid").json()["detail"][
        "code"
    ] == ("bad_recipient")
    client.post(
        f"/gtm/spaces/{SPACE}/suppressions", json={"entry": "@blocked.example"}
    )
    blocked = save(client, item, recipient="ana@blocked.example")
    assert blocked.json()["detail"]["code"] == "suppressed"
    saved = save(client, item, recipient="dev@other.example")
    assert saved.json()["saves"][0]["recipient"] == "dev@other.example"


def test_a_sequence_saves_three_drafts_and_a_retry_saves_the_rest(
    client, imap
):
    set_up_space(client)
    item = queue(client, kind="sequence")
    imap.box.fail_append_at = 2
    failed = save(client, item)
    assert failed.status_code == 502
    detail = failed.json()["detail"]
    assert (detail["code"], detail["step"]) == ("mailbox", "save")
    assert [(s["day"], s["status"]) for s in detail["saves"]] == [
        (1, "saved"),
        (4, "failed"),
    ]
    imap.box.fail_append_at = None
    retried = save(client, item, again=True)
    assert [s["day"] for s in retried.json()["saves"]] == [4, 8]
    subjects = [
        email.message_from_bytes(raw, policy=default)["Subject"]
        for _, _, raw in imap.box.appended
    ]
    assert subjects == ["Note 1", "Note 4", "Note 8"]


def test_the_rest_of_a_sequence_goes_to_the_address_of_its_first_days(
    client, imap
):
    set_up_space(client)
    item = queue(client, kind="sequence", who=contact(None))
    imap.box.fail_append_at = 2
    save(client, item, recipient="max@acme.example")
    imap.box.fail_append_at = None
    retried = save(client, item, recipient="other@acme.example", again=True)
    assert [s["recipient"] for s in retried.json()["saves"]] == [
        "max@acme.example",
        "max@acme.example",
    ]
    tos = [
        email.message_from_bytes(raw, policy=default)["To"]
        for _, _, raw in imap.box.appended
    ]
    assert tos == ["max@acme.example"] * 3


def test_the_review_list_says_when_the_last_recipient_is_suppressed(
    client, imap
):
    set_up_space(client)
    item = queue(client)
    save(client, item)

    def flag():
        (view,) = client.get("/gtm/review-items?status=approved").json()
        return view["recipient_suppressed"]

    assert flag() is False
    client.post(
        f"/gtm/spaces/{SPACE}/suppressions",
        json={"entry": "@ledgerline.example"},
    )
    assert flag() is True


def test_a_second_save_while_one_runs_is_refused(client):
    set_up_space(client)
    item = queue(client)
    client.drafts._saving.add(item)
    response = save(client, item)
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "in_progress"


def test_a_server_that_stops_answering_fails_the_save(
    client, imap, monkeypatch
):
    set_up_space(client)
    item = queue(client)
    imap.box.hang_append_at = 1
    response = save(client, item)
    assert response.status_code == 502
    assert response.json()["detail"]["step"] == "save"


def test_an_unreadable_password_is_reported(client, imap):
    set_up_space(client)
    item = queue(client)
    client.broker.down = True
    response = save(client, item)
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "password_unavailable"


def test_the_password_is_never_stored_or_logged(client, imap, caplog):
    with caplog.at_level(logging.DEBUG):
        set_up_space(client)
        save(client, queue(client))
        client.put(
            f"/gtm/spaces/{SPACE}/mailbox",
            json=mailbox_body(imap, secret_ref=OTHER_REF),
        )
    stored = b"".join(
        path.read_bytes()
        for path in client.db_path.parent.iterdir()
        if path.name.startswith("gtm.sqlite3")
    )
    assert PASSWORD.encode() not in stored
    assert b"wrong-password" not in stored
    assert PASSWORD not in caplog.text


def test_the_brain_has_no_code_that_sends_mail():
    root = Path(__file__).resolve().parents[3]
    sources = [
        *(root / "app" / "gtm").rglob("*.py"),
        root / "app" / "controller" / "gtm_controller.py",
        root / "app" / "controller" / "gtm_mail_controller.py",
        *(root.parent / "libs").rglob("src/**/*.py"),
    ]
    forbidden = (
        "smtplib",
        "SMTP(",
        "sendmail",
        "send_message",
        "gmail.googleapis",
        "sendMail",
    )
    for path in sources:
        text = path.read_text(encoding="utf-8")
        for word in forbidden:
            assert word not in text, f"{word} in {path}"


def test_no_save_without_the_desktop_store(tmp_path):
    store = GtmStore(tmp_path / "x.sqlite3")
    service = DraftsFolderService(
        store,
        MailStore(store),
        broker=lambda: (_ for _ in ()).throw(
            WorkspaceSecretBrokerError(
                "Workspace secret broker is unavailable"
            )
        ),
    )
    mailbox = SimpleNamespace(
        space_id=SPACE, secret_ref=SECRET_REF, account_scope_digest=DIGEST
    )
    assert service.password_state(mailbox) == "unknown"
