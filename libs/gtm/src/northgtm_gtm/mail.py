# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Email addresses, the suppression list and the email saved to a drafts
folder: the rules, without storage or network.

Nothing here sends mail. ``build_draft_message`` makes the bytes a person's
own mailbox stores as a draft; the person sends it from their mail app.
"""

from datetime import datetime
from email.headerregistry import Address
from email.message import EmailMessage
from email.policy import SMTP
from email.utils import format_datetime, make_msgid

from pydantic import BaseModel

from .account_import import (
    CsvImportError,
    SkippedRow,
    SkipReason,
    is_domain,
    read_csv_column,
)

MAX_ADDRESS_CHARS = 254
MAX_SUPPRESSION_ROWS = 10_000
EMAIL_COLUMNS = ("email",)


def valid_email(address: str) -> bool:
    """One ``@``, a non-empty local part, a domain with a dot, no spaces or
    control characters, and at most 254 characters."""
    if len(address) > MAX_ADDRESS_CHARS or address.count("@") != 1:
        return False
    if any(char.isspace() or ord(char) < 32 or ord(char) == 127 for char in address):
        return False
    local, domain = address.split("@")
    if not local or any(char in local for char in '<>(),;:"[]\\'):
        return False
    try:
        ascii_domain = domain.lower().encode("idna").decode("ascii")
    except UnicodeError:
        return False
    return is_domain(ascii_domain)


def normalize_suppression(entry: str) -> str | None:
    """A suppression entry in its stored form: a lower-case address, or
    ``@`` and a lower-case domain. None when it is neither."""
    text = entry.strip()
    if text.startswith("@"):
        domain = text[1:].lower()
        try:
            domain = domain.encode("idna").decode("ascii")
        except UnicodeError:
            return None
        return f"@{domain}" if is_domain(domain) else None
    return text.lower() if valid_email(text) else None


def is_suppressed(address: str, entries: frozenset[str] | set[str]) -> str | None:
    """The entry that suppresses ``address`` (the address itself, else its
    ``@domain``), or None."""
    stored = normalize_suppression(address)
    if stored is None or stored.startswith("@"):
        return None
    if stored in entries:
        return stored
    domain = f"@{stored.rsplit('@', 1)[1]}"
    try:
        domain = "@" + domain[1:].encode("idna").decode("ascii")
    except UnicodeError:
        pass
    return domain if domain in entries else None


class ParsedSuppressions(BaseModel):
    """The entries to add, each once, and every row skipped."""

    entries: list[str]
    skipped: list[SkippedRow]


def parse_suppression_csv(text: str) -> ParsedSuppressions:
    """Read the ``email`` column of a CSV file's text: addresses or
    ``@domain`` entries. Raises CsvImportError for a file over 1,000,000
    bytes, with no email column, with more than 10,000 rows after the header,
    or that isn't valid CSV."""
    values = read_csv_column(
        text,
        EMAIL_COLUMNS,
        MAX_SUPPRESSION_ROWS,
        "no_email_column",
        "the file has no email column",
    )
    entries: list[str] = []
    skipped: list[SkippedRow] = []
    first_row: dict[str, int] = {}
    for row, value in values:
        if not value:
            skipped.append(SkippedRow(row=row, reason=SkipReason.EMPTY))
            continue
        entry = normalize_suppression(value)
        if entry is None:
            skipped.append(
                SkippedRow(row=row, reason=SkipReason.NOT_ADDRESS, value=value[:100])
            )
        elif entry in first_row:
            skipped.append(
                SkippedRow(
                    row=row,
                    reason=SkipReason.REPEAT,
                    value=value[:100],
                    repeats_row=first_row[entry],
                )
            )
        else:
            first_row[entry] = row
            entries.append(entry)
    return ParsedSuppressions(entries=entries, skipped=skipped)


def _no_line_breaks(name: str, value: str) -> None:
    if "\r" in value or "\n" in value:
        raise ValueError(f"{name} contains a line break")


def build_draft_message(
    *,
    sender_name: str,
    sender_address: str,
    recipient: str,
    subject: str,
    body: str,
    unsubscribe_line: str,
    now: datetime,
) -> tuple[bytes, str]:
    """The plain-text UTF-8 email a drafts folder stores, and its Message-ID.

    The body is the approved text, a blank line, then the Space's unsubscribe
    line. ``List-Unsubscribe`` is a ``mailto:`` to the sender. Lines end in
    CRLF, as IMAP expects. ``now`` must carry its UTC offset."""
    if now.tzinfo is None:
        raise ValueError("now must carry its UTC offset")
    for name, value in (
        ("sender name", sender_name),
        ("sender address", sender_address),
        ("recipient", recipient),
        ("subject", subject),
    ):
        _no_line_breaks(name, value)
    if not valid_email(sender_address):
        raise ValueError("sender address isn't a valid email address")
    if not valid_email(recipient):
        raise ValueError("recipient isn't a valid email address")
    sender_domain = sender_address.rsplit("@", 1)[1]
    message_id = make_msgid(domain=sender_domain)
    # 998 is RFC 5322's line limit. At SMTP's 78, Python folds a long subject
    # straight after "Subject:", and the value then reads back with a leading
    # space.
    message = EmailMessage(policy=SMTP.clone(max_line_length=998))
    message["From"] = Address(display_name=sender_name, addr_spec=sender_address)
    message["To"] = Address(addr_spec=recipient)
    message["Subject"] = subject
    message["Date"] = format_datetime(now)
    message["Message-ID"] = message_id
    message["List-Unsubscribe"] = f"<mailto:{sender_address}?subject=unsubscribe>"
    message.set_content(
        f"{body.rstrip()}\n\n{unsubscribe_line.strip()}\n", charset="utf-8"
    )
    return message.as_bytes(), message_id


__all__ = [
    "MAX_SUPPRESSION_ROWS",
    "CsvImportError",
    "ParsedSuppressions",
    "build_draft_message",
    "is_suppressed",
    "normalize_suppression",
    "parse_suppression_csv",
    "valid_email",
]
