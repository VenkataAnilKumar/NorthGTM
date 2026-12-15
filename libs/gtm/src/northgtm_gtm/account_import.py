# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Accounts from a CSV file of company domains: the rules, without storage.

The file is UTF-8 text with a header row. The domain comes from the first
column named ``domain`` or ``website``, ignoring case. Rows count CSV
records with the header as row 1, so a quoted value that spans lines is one
row. A file-level problem refuses the whole file; a bad row is skipped with
its row number and reason.
"""

import csv
import io
import ipaddress
import re
from enum import StrEnum
from urllib.parse import urlsplit

from pydantic import BaseModel

MAX_CSV_BYTES = 1_000_000
MAX_DATA_ROWS = 1000
MAX_SHOWN_VALUE_CHARS = 100
DOMAIN_COLUMNS = ("domain", "website")

_LABEL = re.compile(r"[A-Za-z0-9-]{1,63}")


def normalize_domain(value: str) -> str:
    """A company domain or URL down to its lower-case host without a leading
    ``www.``, as **Research account** does: ``https://www.acme.example/`` is
    ``acme.example``. A Unicode name becomes its ``xn--`` form when it has
    one. A value that isn't a URL is returned lower-cased and trimmed."""
    text = value.strip().lower()
    if not text:
        return ""
    try:
        host = urlsplit(text if "://" in text else f"https://{text}").hostname
    except ValueError:
        host = None
    host = (host or text).removeprefix("www.")
    try:
        return host.encode("idna").decode("ascii")
    except UnicodeError:
        return host


def is_domain(value: str) -> bool:
    """Letters, digits and hyphens in dot-separated labels of 1 to 63
    characters, at least two labels, at most 253 characters, and a last
    label that isn't all digits."""
    labels = value.split(".")
    return (
        len(value) <= 253
        and len(labels) >= 2
        and all(_LABEL.fullmatch(label) for label in labels)
        and not labels[-1].isdigit()
    )


def _is_ip_or_localhost(host: str) -> bool:
    if host == "localhost":
        return True
    try:
        ipaddress.ip_address(host)
    except ValueError:
        return False
    return True


class SkipReason(StrEnum):
    EMPTY = "empty"
    NOT_DOMAIN = "not_domain"
    NOT_ADDRESS = "not_address"
    IP_OR_LOCALHOST = "ip_or_localhost"
    REPEAT = "repeat"


def domain_or_reason(value: str) -> tuple[str | None, SkipReason | None]:
    """The domain in a domain or URL value, or why there is none: empty, an
    IP address or ``localhost``, or not a domain (the Phase 3 rule)."""
    if not value.strip():
        return None, SkipReason.EMPTY
    domain = normalize_domain(value)
    if _is_ip_or_localhost(domain):
        return None, SkipReason.IP_OR_LOCALHOST
    if not is_domain(domain):
        return None, SkipReason.NOT_DOMAIN
    return domain, None


class SkippedRow(BaseModel):
    row: int
    reason: SkipReason
    value: str | None = None
    repeats_row: int | None = None


class ImportRow(BaseModel):
    row: int
    domain: str


class ParsedAccounts(BaseModel):
    """The domains to add, each once, and every row skipped."""

    rows: list[ImportRow]
    skipped: list[SkippedRow]


class CsvImportError(ValueError):
    """The whole file is refused; nothing in it is imported.

    ``code`` is ``too_large``, ``no_domain_column``, ``too_many_rows`` or
    ``bad_csv``."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def read_csv_column(
    text: str,
    columns: tuple[str, ...],
    max_rows: int,
    missing_code: str,
    missing_message: str,
) -> list[tuple[int, str]]:
    """Each data row's number and its value in the first column named in
    ``columns`` (ignoring case), trimmed. Raises CsvImportError for a file over
    1,000,000 bytes (UTF-8), with no such column (``missing_code``), with more
    than ``max_rows`` rows after the header, or that isn't valid CSV."""
    if len(text.encode("utf-8")) > MAX_CSV_BYTES:
        raise CsvImportError(
            "too_large", f"the file is larger than {MAX_CSV_BYTES:,} bytes"
        )
    reader = csv.reader(
        io.StringIO(text.removeprefix("\ufeff"), newline=""), strict=True
    )
    try:
        records = list(reader)
    except csv.Error as error:
        raise CsvImportError("bad_csv", f"the file isn't valid CSV: {error}") from error
    header = [cell.strip().lower() for cell in records[0]] if records else []
    column = next((index for index, name in enumerate(header) if name in columns), None)
    if column is None:
        raise CsvImportError(missing_code, missing_message)
    data = records[1:]
    if len(data) > max_rows:
        raise CsvImportError(
            "too_many_rows",
            f"the file has more than {max_rows:,} rows after the header",
        )
    return [
        (row, record[column].strip() if column < len(record) else "")
        for row, record in enumerate(data, start=2)
    ]


def parse_account_csv(text: str) -> ParsedAccounts:
    """Read the domains in a CSV file's text. Raises CsvImportError for a
    file over 1,000,000 bytes (UTF-8), with no domain column, with more than
    1,000 rows after the header, or that isn't valid CSV."""
    values = read_csv_column(
        text,
        DOMAIN_COLUMNS,
        MAX_DATA_ROWS,
        "no_domain_column",
        "the file has no domain or website column",
    )
    rows: list[ImportRow] = []
    skipped: list[SkippedRow] = []
    first_row: dict[str, int] = {}
    for row, value in values:
        domain, reason = domain_or_reason(value)
        if reason is SkipReason.EMPTY:
            skipped.append(SkippedRow(row=row, reason=reason))
        elif domain is None:
            skipped.append(
                SkippedRow(
                    row=row, reason=reason, value=value[:MAX_SHOWN_VALUE_CHARS]
                )
            )
        elif domain in first_row:
            skipped.append(
                SkippedRow(
                    row=row,
                    reason=SkipReason.REPEAT,
                    value=value[:MAX_SHOWN_VALUE_CHARS],
                    repeats_row=first_row[domain],
                )
            )
        else:
            first_row[domain] = row
            rows.append(ImportRow(row=row, domain=domain))
    return ParsedAccounts(rows=rows, skipped=skipped)
