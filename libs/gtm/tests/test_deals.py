# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Deals from a CSV export: header, mapping, rows, amounts, dates, currency."""

from datetime import date
from decimal import Decimal
from zoneinfo import ZoneInfo

import pytest

from northgtm_gtm.deals import (
    MAX_DEAL_CSV_BYTES,
    MAX_DEAL_ROWS,
    DateOrder,
    DealCsvError,
    DealField,
    DealMapping,
    DealSkipReason,
    hubspot_close_date,
    needs_date_order,
    parse_amount,
    parse_date,
    parse_deals_csv,
    propose_mapping,
    read_deal_csv_header,
)

HUBSPOT_HEADER = "Record ID,Deal Name,Deal Stage,Amount,Close Date,Pipeline"
MAPPING = DealMapping(
    deal_id="Record ID",
    name="Deal Name",
    stage="Deal Stage",
    amount="Amount",
    close_date="Close Date",
    pipeline="Pipeline",
)


def csv_text(*rows: str, header: str = HUBSPOT_HEADER) -> str:
    return "\n".join([header, *rows]) + "\n"


def test_the_header_proposes_hubspots_columns():
    header = read_deal_csv_header("\ufeff" + csv_text("1,A,Won,10,2026-12-01,Sales"))
    assert header.rows == 1
    assert header.proposed == {
        DealField.DEAL_ID: "Record ID",
        DealField.NAME: "Deal Name",
        DealField.STAGE: "Deal Stage",
        DealField.AMOUNT: "Amount",
        DealField.CLOSE_DATE: "Close Date",
        DealField.PIPELINE: "Pipeline",
    }


def test_the_header_names_columns_whose_dates_read_two_ways():
    header = read_deal_csv_header(
        csv_text(
            "1,A,Open,10,03/04/2026,P",
            "2,B,Open,10,05/06/2026,P",
            header="Record ID,Deal Name,Deal Stage,Amount,Close Date,Pipeline",
        )
    )
    assert header.date_order_columns == ["Close Date"]
    settled = read_deal_csv_header(
        csv_text("1,A,Open,10,03/04/2026,P", "2,B,Open,10,25/06/2026,P")
    )
    assert settled.date_order_columns == []
    iso = read_deal_csv_header(csv_text("1,A,Open,10,2026-03-04,P"))
    assert iso.date_order_columns == []


def test_a_saved_mapping_wins_where_the_file_still_has_its_column():
    saved = MAPPING.model_copy(update={"name": "Opportunity"})
    proposed = propose_mapping(["Record ID", "Opportunity", "Deal Name"], saved)
    assert proposed[DealField.NAME] == "Opportunity"
    gone = propose_mapping(["Record ID", "Deal Name"], saved)
    assert gone[DealField.NAME] == "Deal Name"


def test_other_crms_headers_are_matched_without_case_or_punctuation():
    proposed = propose_mapping(["ID", "name", "STAGE", "amount", "close_date"])
    assert proposed == {
        DealField.DEAL_ID: "ID",
        DealField.NAME: "name",
        DealField.STAGE: "STAGE",
        DealField.AMOUNT: "amount",
        DealField.CLOSE_DATE: "close_date",
    }


def test_a_file_that_is_too_large_or_too_long_is_refused():
    with pytest.raises(DealCsvError) as large:
        read_deal_csv_header("a" * (MAX_DEAL_CSV_BYTES + 1))
    assert large.value.code == "too_large"
    rows = [f"{n},D{n},Open,1,2026-12-01,P" for n in range(MAX_DEAL_ROWS + 1)]
    with pytest.raises(DealCsvError) as long:
        read_deal_csv_header(csv_text(*rows))
    assert long.value.code == "too_many_rows"
    assert long.value.rows == MAX_DEAL_ROWS + 1
    assert read_deal_csv_header(csv_text(*rows[:MAX_DEAL_ROWS])).rows == MAX_DEAL_ROWS


def test_a_file_without_a_header_is_refused():
    with pytest.raises(DealCsvError) as error:
        read_deal_csv_header("")
    assert error.value.code == "no_header"


def test_rows_are_skipped_with_their_row_and_reason():
    parsed = parse_deals_csv(
        csv_text(
            "1,Alpha,Open,1000,2026-12-20,Sales",
            ",No id,Open,5,2026-12-20,Sales",
            "1,Alpha again,Open,5,2026-12-20,Sales",
            "3,Bad amount,Open,lots,2026-12-20,Sales",
            "4,Bad date,Open,5,soon,Sales",
            ",,,,,",
            "5,Blank amount,Open,,,Sales",
        ),
        MAPPING,
    )
    assert [d.deal_id for d in parsed.deals] == ["1", "5"]
    assert [(s.row, s.reason, s.value, s.repeats_row) for s in parsed.skipped] == [
        (3, DealSkipReason.NO_DEAL_ID, None, None),
        (4, DealSkipReason.REPEAT, "1", 2),
        (5, DealSkipReason.BAD_AMOUNT, "lots", None),
        (6, DealSkipReason.BAD_CLOSE_DATE, "soon", None),
    ]
    blank = parsed.deals[1]
    assert blank.row == 8
    assert blank.amount is None and blank.close_date is None


@pytest.mark.parametrize(
    ("text", "value"),
    [
        ("1000", Decimal("1000")),
        ("1,240,000.50", Decimal("1240000.50")),
        ("$1,240", Decimal("1240")),
        ("USD 99.5", Decimal("99.5")),
        ("€ 12", Decimal("12")),
        ("-300", Decimal("-300")),
        ("-$300", Decimal("-300")),
        ("1.234,56", None),
        ("12,34", None),
        ("ten", None),
    ],
)
def test_amounts(text, value):
    assert parse_amount(text) == value


def test_dates_in_iso_form_need_no_order():
    assert parse_date("2026-12-31", None) == date(2026, 12, 31)
    assert parse_date("2026-12-31T16:50:06.678Z", None) == date(2026, 12, 31)
    assert parse_date("31/12/2026", DateOrder.DAY_FIRST) == date(2026, 12, 31)
    assert parse_date("12.31.2026", DateOrder.MONTH_FIRST) == date(2026, 12, 31)
    assert parse_date("02/02/2026", None) == date(2026, 2, 2)
    assert parse_date("31/31/2026", DateOrder.DAY_FIRST) is None


def test_ambiguous_dates_need_an_order():
    assert needs_date_order(["03/04/2026", "05/06/2026"])
    assert not needs_date_order(["03/04/2026", "25/06/2026"])
    assert not needs_date_order(["2026-03-04"])
    assert not needs_date_order(["02/02/2026"])
    text = csv_text("1,A,Open,1,03/04/2026,S", "2,B,Open,1,05/06/2026,S")
    with pytest.raises(DealCsvError) as error:
        parse_deals_csv(text, MAPPING)
    assert error.value.code == "date_order_needed"
    day_first = MAPPING.model_copy(update={"date_order": DateOrder.DAY_FIRST})
    assert parse_deals_csv(text, day_first).deals[0].close_date == date(2026, 4, 3)


def test_the_order_is_read_from_a_date_that_settles_it():
    text = csv_text("1,A,Open,1,03/04/2026,S", "2,B,Open,1,25/06/2026,S")
    deals = parse_deals_csv(text, MAPPING).deals
    assert [d.close_date for d in deals] == [date(2026, 4, 3), date(2026, 6, 25)]


def test_more_than_one_currency_refuses_the_file():
    mapping = MAPPING.model_copy(update={"currency": "Currency"})
    header = HUBSPOT_HEADER + ",Currency"
    text = csv_text(
        "1,A,Open,1,2026-12-01,S,usd", "2,B,Open,1,2026-12-01,S,EUR", header=header
    )
    with pytest.raises(DealCsvError) as error:
        parse_deals_csv(text, mapping)
    assert error.value.code == "mixed_currency"
    assert error.value.currencies == ["EUR", "USD"]
    one = csv_text(
        "1,A,Open,1,2026-12-01,S,usd", "2,B,Open,1,2026-12-01,S,", header=header
    )
    assert parse_deals_csv(one, mapping).currency == "USD"


def test_a_mapping_must_use_the_files_columns_once_each():
    with pytest.raises(DealCsvError) as missing:
        parse_deals_csv(csv_text(), MAPPING.model_copy(update={"name": "Title"}))
    assert missing.value.code == "mapping_incomplete"
    with pytest.raises(DealCsvError) as repeat:
        parse_deals_csv(csv_text(), MAPPING.model_copy(update={"name": "Record ID"}))
    assert repeat.value.code == "mapping_repeats"


def test_a_file_without_a_pipeline_column_has_one_unnamed_pipeline():
    mapping = MAPPING.model_copy(update={"pipeline": None})
    deals = parse_deals_csv(csv_text("1,A,Open,1,2026-12-01,Sales"), mapping).deals
    assert deals[0].pipeline == ""


def test_hubspot_close_dates():
    assert hubspot_close_date("2019-12-07T16:50:06.678Z") == date(2019, 12, 7)
    assert hubspot_close_date("") is None
    assert hubspot_close_date(None) is None
    # A Tokyo account's 1 January at midnight is 15:00 UTC the day before.
    tokyo = ZoneInfo("Asia/Tokyo")
    assert hubspot_close_date("2026-12-31T15:00:00Z", tokyo) == date(2027, 1, 1)
    assert hubspot_close_date("2026-12-31T15:00:00Z") == date(2026, 12, 31)
