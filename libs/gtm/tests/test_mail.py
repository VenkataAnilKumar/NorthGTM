# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
import email
from datetime import datetime, timedelta, timezone
from email.policy import default

import pytest

from northgtm_gtm import SpaceSettings, check_draft, check_sequence
from northgtm_gtm.account_import import CsvImportError, SkipReason
from northgtm_gtm.mail import (
    build_draft_message,
    is_suppressed,
    normalize_suppression,
    parse_suppression_csv,
    valid_email,
)


@pytest.mark.parametrize(
    "address",
    ["dev@ledgerline.example", "dev.patel+gtm@mail.ledgerline.example", "a@b.co"],
)
def test_valid_addresses(address: str) -> None:
    assert valid_email(address)


@pytest.mark.parametrize(
    "address",
    [
        "",
        "dev",
        "dev@",
        "@ledgerline.example",
        "dev@ledgerline",
        "dev@@ledgerline.example",
        "dev patel@ledgerline.example",
        "dev@ledger line.example",
        "dev\n@ledgerline.example",
        "<dev>@ledgerline.example",
        "dev@127.0.0.1",
        "a" * 250 + "@b.co",
    ],
)
def test_invalid_addresses(address: str) -> None:
    assert not valid_email(address)


def test_suppression_entries_are_normalized() -> None:
    assert normalize_suppression(" Dev@Ledgerline.Example ") == "dev@ledgerline.example"
    assert normalize_suppression("@Ledgerline.Example") == "@ledgerline.example"
    assert normalize_suppression("@ledgerline") is None
    assert normalize_suppression("ledgerline.example") is None


def test_an_address_or_its_domain_suppresses() -> None:
    entries = frozenset({"dev@ledgerline.example", "@blocked.example"})
    assert is_suppressed("Dev@Ledgerline.Example", entries) == "dev@ledgerline.example"
    assert is_suppressed("ana@blocked.example", entries) == "@blocked.example"
    assert is_suppressed("ana@ledgerline.example", entries) is None
    assert is_suppressed("ana@sub.blocked.example", entries) is None
    assert is_suppressed("not an address", entries) is None


def test_recipient_not_suppressed_check(brief, contact, draft, policy) -> None:
    with_email = contact.model_copy(update={"email": "dev@ledgerline.example"})

    def check(policy):
        results = check_draft(draft, brief, with_email, policy)
        return next(r for r in results if r.name == "recipient_not_suppressed")

    assert check(policy).passed
    by_address = check(
        policy.model_copy(update={"suppressed": frozenset({"dev@ledgerline.example"})})
    )
    assert not by_address.passed
    assert by_address.detail == "dev@ledgerline.example is on the suppression list"
    by_domain = check(
        policy.model_copy(update={"suppressed": frozenset({"@ledgerline.example"})})
    )
    assert not by_domain.passed
    assert by_domain.detail == "@ledgerline.example is on the suppression list"


def test_a_contact_without_an_address_passes(brief, contact, draft, policy) -> None:
    blocked = policy.model_copy(
        update={"suppressed": frozenset({"@ledgerline.example"})}
    )
    results = check_draft(draft, brief, contact, blocked)
    assert next(r for r in results if r.name == "recipient_not_suppressed").passed


def test_sequence_emails_get_the_check(brief, contact, policy) -> None:
    from northgtm_gtm import Sequence, SequenceEmail

    claim = brief.claims[0].id
    sequence = Sequence(
        id="s",
        account_id=brief.account_id,
        contact_id=contact.id,
        emails=[
            SequenceEmail(
                id=f"e{day}",
                account_id=brief.account_id,
                contact_id=contact.id,
                channel="email",
                day=day,
                subject=f"Subject {day}",
                body="Short body.",
                claim_ids=[claim],
            )
            for day in (1, 4, 8)
        ],
    )
    with_email = contact.model_copy(update={"email": "dev@ledgerline.example"})
    blocked = policy.model_copy(
        update={"suppressed": frozenset({"@ledgerline.example"})}
    )
    failing = [
        r
        for r in check_sequence(sequence, brief, with_email, blocked)
        if r.name == "recipient_not_suppressed"
    ]
    assert len(failing) == 3
    assert not any(r.passed for r in failing)


def test_the_suppression_list_is_never_saved_with_the_settings() -> None:
    settings = SpaceSettings()
    settings.send_policy.suppressed = frozenset({"@x.example"})
    assert "suppressed" not in settings.model_dump()["send_policy"]
    schema = SpaceSettings.model_json_schema()
    assert "suppressed" not in str(schema)


def test_unsubscribe_line_bounds() -> None:
    assert SpaceSettings().unsubscribe_line == ""
    assert (
        SpaceSettings(unsubscribe_line="Reply stop.").unsubscribe_line == "Reply stop."
    )
    for bad in ("Too short", "x" * 201, "Two\nlines here"):
        with pytest.raises(ValueError):
            SpaceSettings(unsubscribe_line=bad)


NOW = datetime(2026, 12, 15, 9, 30, tzinfo=timezone(timedelta(hours=5, minutes=30)))


def build(**changes):
    values = {
        "sender_name": "Ana Ruiz",
        "sender_address": "ana@northwind.example",
        "recipient": "dev@ledgerline.example",
        "subject": "Ledgerline’s close",
        "body": "Hi Dev,\n\nA short note.\n",
        "unsubscribe_line": "Reply 'unsubscribe' and I won't email you again.",
        "now": NOW,
    }
    values.update(changes)
    return build_draft_message(**values)


def test_the_draft_message() -> None:
    raw, message_id = build()
    assert b"\r\n" in raw
    message = email.message_from_bytes(raw, policy=default)
    assert message["From"] == "Ana Ruiz <ana@northwind.example>"
    assert message["To"] == "dev@ledgerline.example"
    assert message["Subject"] == "Ledgerline’s close"
    assert message["Date"] == "Tue, 15 Dec 2026 09:30:00 +0530"
    assert message["Message-ID"] == message_id
    assert message_id.endswith("@northwind.example>")
    assert (
        message["List-Unsubscribe"]
        == "<mailto:ana@northwind.example?subject=unsubscribe>"
    )
    assert message.get_content_type() == "text/plain"
    assert message.get_content_charset() == "utf-8"
    assert message.get_content().replace("\r\n", "\n") == (
        "Hi Dev,\n\nA short note.\n\nReply 'unsubscribe' and I won't email you again.\n"
    )


def test_a_long_subject_reads_back_unchanged() -> None:
    subject = "Revolutionizing Your CI Pipelines with Posthog: A Hosted Build Cache (1)"
    message = email.message_from_bytes(build(subject=subject)[0], policy=default)
    assert message["Subject"] == subject


def test_each_message_gets_its_own_id() -> None:
    assert build()[1] != build()[1]


@pytest.mark.parametrize(
    "changes",
    [
        {"subject": "Hi\r\nBcc: x@y.example"},
        {"sender_name": "Ana\nRuiz"},
        {"recipient": "dev@ledgerline"},
        {"sender_address": "ana"},
        {"now": NOW.replace(tzinfo=None)},
    ],
)
def test_bad_message_values_are_refused(changes) -> None:
    with pytest.raises(ValueError):
        build(**changes)


def test_suppression_csv() -> None:
    parsed = parse_suppression_csv(
        "name,Email\nDev,Dev@Ledgerline.Example\nX,\nY,not-an-address\n"
        "Z,dev@ledgerline.example\nW,@blocked.example\n"
    )
    assert parsed.entries == ["dev@ledgerline.example", "@blocked.example"]
    assert [(s.row, s.reason) for s in parsed.skipped] == [
        (3, SkipReason.EMPTY),
        (4, SkipReason.NOT_ADDRESS),
        (5, SkipReason.REPEAT),
    ]
    assert parsed.skipped[2].repeats_row == 2


def test_suppression_csv_file_problems() -> None:
    with pytest.raises(CsvImportError) as missing:
        parse_suppression_csv("domain\nx.example\n")
    assert missing.value.code == "no_email_column"
    with pytest.raises(CsvImportError) as too_many:
        parse_suppression_csv("email\n" + "a@b.co\n" * 10_001)
    assert too_many.value.code == "too_many_rows"
    assert len(parse_suppression_csv("email\n" + "a@b.co\n" * 10_000).skipped) == 9_999
