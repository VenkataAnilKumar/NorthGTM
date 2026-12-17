# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Deals from a CSV export of a CRM's deals: the rules, without storage.

The file is UTF-8 text with a header row, at most 2,000,000 bytes and 5,000
data rows. A person maps its columns to the deal fields; NorthGTM proposes a
mapping from the header names. Rows count CSV records with the header as row
1. A file-level problem refuses the whole file; a bad row is skipped with its
row number and reason. NorthGTM converts no currency, so a file with amounts
in more than one currency is refused.
"""

import csv
import io
import re
from datetime import UTC, date, datetime, tzinfo
from decimal import Decimal, InvalidOperation
from enum import StrEnum

from pydantic import BaseModel, Field

MAX_DEAL_CSV_BYTES = 2_000_000
MAX_DEAL_ROWS = 5000
MAX_SHOWN_VALUE_CHARS = 100


class StageMark(StrEnum):
    OPEN = "open"
    WON = "won"
    LOST = "lost"


class DateOrder(StrEnum):
    DAY_FIRST = "day_first"
    MONTH_FIRST = "month_first"


class DealField(StrEnum):
    DEAL_ID = "deal_id"
    NAME = "name"
    STAGE = "stage"
    AMOUNT = "amount"
    CLOSE_DATE = "close_date"
    PIPELINE = "pipeline"
    CURRENCY = "currency"


REQUIRED_FIELDS = (
    DealField.DEAL_ID,
    DealField.NAME,
    DealField.STAGE,
    DealField.AMOUNT,
    DealField.CLOSE_DATE,
)

# Header names, compared without case, spaces or punctuation, in the order
# they are tried. HubSpot's deal export uses the first of each.
_HEADER_NAMES: dict[DealField, tuple[str, ...]] = {
    DealField.DEAL_ID: ("recordid", "dealid", "id"),
    DealField.NAME: ("dealname", "name"),
    DealField.STAGE: ("dealstage", "stage"),
    DealField.AMOUNT: ("amount",),
    DealField.CLOSE_DATE: ("closedate",),
    DealField.PIPELINE: ("pipeline",),
    DealField.CURRENCY: ("currency", "dealcurrencycode"),
}


class Deal(BaseModel):
    """One deal in an export. ``row`` is its row in the file, or None from
    HubSpot. ``pipeline`` is empty when the export has none. ``stage_mark``
    is set only where the CRM says whether the stage is won or lost."""

    row: int | None = None
    deal_id: str
    name: str
    pipeline: str = ""
    stage: str
    amount: Decimal | None = None
    close_date: date | None = None
    stage_mark: StageMark | None = None


class DealMapping(BaseModel):
    """The column for each field; ``None`` for an optional field not used."""

    deal_id: str
    name: str
    stage: str
    amount: str
    close_date: str
    pipeline: str | None = None
    currency: str | None = None
    date_order: DateOrder | None = None

    def column(self, field: DealField) -> str | None:
        return getattr(self, field.value)


class DealSkipReason(StrEnum):
    NO_DEAL_ID = "no_deal_id"
    REPEAT = "repeat"
    BAD_AMOUNT = "bad_amount"
    BAD_CLOSE_DATE = "bad_close_date"


class SkippedDeal(BaseModel):
    row: int
    reason: DealSkipReason
    value: str | None = None
    repeats_row: int | None = None


class ParsedDeals(BaseModel):
    deals: list[Deal]
    skipped: list[SkippedDeal]
    currency: str | None = None


class DealHeader(BaseModel):
    headers: list[str]
    rows: int
    proposed: dict[DealField, str]
    date_order_columns: list[str] = Field(
        description="Columns whose dates can be read day first or month "
        "first; the person picks the order if one is mapped to Close date."
    )


class DealCsvError(ValueError):
    """The whole file is refused; nothing in it is loaded.

    ``code`` is ``too_large``, ``too_many_rows``, ``not_csv``, ``no_header``,
    ``mapping_incomplete``, ``mapping_repeats``, ``date_order_needed`` or
    ``mixed_currency`` (with ``currencies``). ``rows`` is set for
    ``too_many_rows``."""

    def __init__(
        self,
        code: str,
        message: str,
        currencies: list[str] | None = None,
        rows: int | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.currencies = currencies or []
        self.rows = rows


def _records(text: str) -> list[list[str]]:
    if len(text.encode("utf-8")) > MAX_DEAL_CSV_BYTES:
        raise DealCsvError(
            "too_large", f"the file is larger than {MAX_DEAL_CSV_BYTES:,} bytes"
        )
    reader = csv.reader(
        io.StringIO(text.removeprefix("\ufeff"), newline=""), strict=True
    )
    try:
        records = list(reader)
    except csv.Error as error:
        raise DealCsvError("not_csv", f"the file isn't valid CSV: {error}") from error
    if not records or not any(cell.strip() for cell in records[0]):
        raise DealCsvError("no_header", "the file has no header row")
    if len(records) - 1 > MAX_DEAL_ROWS:
        raise DealCsvError(
            "too_many_rows",
            f"the file has {len(records) - 1:,} rows; at most "
            f"{MAX_DEAL_ROWS:,} can be loaded",
            rows=len(records) - 1,
        )
    return records


def _key(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.lower())


def propose_mapping(
    headers: list[str], saved: DealMapping | None = None
) -> dict[DealField, str]:
    """The proposed column for each field: the saved mapping's column where
    the file still has it, then the first header whose name matches."""
    present = [header.strip() for header in headers]
    proposed: dict[DealField, str] = {}
    for field in DealField:
        column = saved.column(field) if saved else None
        if column is not None and column in present:
            proposed[field] = column
            continue
        for name in _HEADER_NAMES[field]:
            match = next((h for h in present if _key(h) == name), None)
            if match is not None:
                proposed[field] = match
                break
    return proposed


def read_deal_csv_header(text: str, saved: DealMapping | None = None) -> DealHeader:
    """The file's headers, its row count and a proposed mapping. Raises
    DealCsvError for a file that can't be loaded at all."""
    records = _records(text)
    headers = [cell.strip() for cell in records[0]]
    ambiguous = [
        header
        for at, header in enumerate(headers)
        if needs_date_order([record[at] for record in records[1:] if at < len(record)])
    ]
    return DealHeader(
        headers=headers,
        rows=len(records) - 1,
        proposed=propose_mapping(headers, saved),
        date_order_columns=ambiguous,
    )


_ISO_DATE = re.compile(r"^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$")
_PART_DATE = re.compile(r"^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$")


def _date_parts(value: str) -> tuple[int, int, int] | None:
    match = _PART_DATE.match(value)
    if match is None:
        return None
    first, second, year = (int(part) for part in match.groups())
    return first, second, year


def needs_date_order(values: list[str]) -> bool:
    """Whether the dates can be read day first and month first: some date
    has both parts at most 12 and none has a part above 12."""
    parts = [p for p in (_date_parts(v.strip()) for v in values) if p is not None]
    if any(first > 12 or second > 12 for first, second, _ in parts):
        return False
    return any(first != second for first, second, _ in parts)


def _order_from_dates(values: list[str]) -> DateOrder | None:
    for value in values:
        parts = _date_parts(value.strip())
        if parts is None:
            continue
        if parts[0] > 12:
            return DateOrder.DAY_FIRST
        if parts[1] > 12:
            return DateOrder.MONTH_FIRST
    return None


def parse_date(value: str, order: DateOrder | None) -> date | None:
    """A date in ``YYYY-MM-DD``, an ISO timestamp, or day and month with a
    four-digit year in ``order``. None when it can't be read."""
    text = value.strip()
    match = _ISO_DATE.match(text)
    try:
        if match is not None:
            year, month, day = (int(part) for part in match.groups())
            return date(year, month, day)
        parts = _date_parts(text)
        if parts is None:
            return None
        first, second, year = parts
        if order is DateOrder.MONTH_FIRST:
            return date(year, first, second)
        if order is DateOrder.DAY_FIRST or first == second:
            return date(year, second, first)
        return None
    except ValueError:
        return None


_AMOUNT = re.compile(r"^-?\d{1,3}(,\d{3})+(\.\d+)?$|^-?\d+(\.\d+)?$")
_CURRENCY_PREFIX = re.compile(r"^(?:[A-Za-z]{3}|[^\d\s.,-])\s*")


def parse_amount(value: str) -> Decimal | None:
    """An amount with or without one leading currency sign or three-letter
    code, with ``,`` as the thousands separator and ``.`` as the decimal
    point. None when it can't be read."""
    text = value.strip()
    sign = ""
    if text.startswith("-"):
        sign, text = "-", text[1:].lstrip()
    text = _CURRENCY_PREFIX.sub("", text, count=1)
    if text.startswith("-") and not sign:
        sign, text = "-", text[1:]
    text = sign + text.replace(" ", "")
    if not _AMOUNT.match(text):
        return None
    try:
        return Decimal(text.replace(",", ""))
    except InvalidOperation:
        return None


def _check_mapping(mapping: DealMapping, headers: list[str]) -> None:
    used: dict[str, DealField] = {}
    for field in DealField:
        column = mapping.column(field)
        if column is None:
            continue
        if column not in headers:
            raise DealCsvError(
                "mapping_incomplete", f"the file has no column {column!r}"
            )
        if column in used:
            raise DealCsvError(
                "mapping_repeats",
                f"{column!r} is mapped to both {used[column].value} and {field.value}",
            )
        used[column] = field


def parse_deals_csv(text: str, mapping: DealMapping) -> ParsedDeals:
    """The deals in the file under ``mapping``. Raises DealCsvError for a file
    that can't be loaded, a mapping to columns it lacks or one column mapped
    twice, close dates that need a date order the mapping doesn't give, or
    amounts in more than one currency."""
    records = _records(text)
    headers = [cell.strip() for cell in records[0]]
    _check_mapping(mapping, headers)
    index = {
        field: headers.index(column)
        for field in DealField
        if (column := mapping.column(field)) is not None
    }

    def cell(record: list[str], field: DealField) -> str:
        at = index.get(field)
        return record[at].strip() if at is not None and at < len(record) else ""

    data = list(enumerate(records[1:], start=2))
    close_values = [cell(record, DealField.CLOSE_DATE) for _, record in data]
    order = mapping.date_order or _order_from_dates(close_values)
    if order is None and needs_date_order(close_values):
        raise DealCsvError(
            "date_order_needed",
            "the close dates can be read day first or month first",
        )

    currencies = sorted(
        {
            value.upper()
            for _, record in data
            if (value := cell(record, DealField.CURRENCY))
        }
    )
    if len(currencies) > 1:
        raise DealCsvError(
            "mixed_currency",
            f"the file has amounts in {len(currencies)} currencies",
            currencies,
        )

    deals: list[Deal] = []
    skipped: list[SkippedDeal] = []
    first_row: dict[str, int] = {}
    for row, record in data:
        if not any(value.strip() for value in record):
            continue  # a blank line is no deal
        deal_id = cell(record, DealField.DEAL_ID)
        if not deal_id:
            skipped.append(SkippedDeal(row=row, reason=DealSkipReason.NO_DEAL_ID))
            continue
        if deal_id in first_row:
            skipped.append(
                SkippedDeal(
                    row=row,
                    reason=DealSkipReason.REPEAT,
                    value=deal_id[:MAX_SHOWN_VALUE_CHARS],
                    repeats_row=first_row[deal_id],
                )
            )
            continue
        raw_amount = cell(record, DealField.AMOUNT)
        amount = parse_amount(raw_amount) if raw_amount else None
        if raw_amount and amount is None:
            skipped.append(
                SkippedDeal(
                    row=row,
                    reason=DealSkipReason.BAD_AMOUNT,
                    value=raw_amount[:MAX_SHOWN_VALUE_CHARS],
                )
            )
            continue
        raw_date = cell(record, DealField.CLOSE_DATE)
        close_date = parse_date(raw_date, order) if raw_date else None
        if raw_date and close_date is None:
            skipped.append(
                SkippedDeal(
                    row=row,
                    reason=DealSkipReason.BAD_CLOSE_DATE,
                    value=raw_date[:MAX_SHOWN_VALUE_CHARS],
                )
            )
            continue
        first_row[deal_id] = row
        deals.append(
            Deal(
                row=row,
                deal_id=deal_id,
                name=cell(record, DealField.NAME),
                pipeline=cell(record, DealField.PIPELINE),
                stage=cell(record, DealField.STAGE),
                amount=amount,
                close_date=close_date,
            )
        )
    return ParsedDeals(
        deals=deals,
        skipped=skipped,
        currency=currencies[0] if currencies else None,
    )


def hubspot_close_date(value: str | None, zone: tzinfo = UTC) -> date | None:
    """HubSpot's ``closedate``: an ISO timestamp, or empty. The date is the
    one in ``zone``, the HubSpot account's time zone."""
    if not value:
        return None
    try:
        moment = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if moment.tzinfo is None:
            return moment.date()
        return moment.astimezone(zone).date()
    except ValueError:
        return parse_date(value, None)
