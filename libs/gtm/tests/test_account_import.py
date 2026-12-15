# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
import pytest

from northgtm_gtm import (
    CsvImportError,
    SkipReason,
    is_domain,
    normalize_domain,
    parse_account_csv,
)

# The same cases as normalizeDomain in src/features/gtm/accounts.ts.
NORMALIZE_CASES = [
    ("https://www.acme.example/", "acme.example"),
    ("acme.example", "acme.example"),
    ("  ACME.Example  ", "acme.example"),
    ("www.acme.example", "acme.example"),
    ("http://acme.example:8080/about?x=1#top", "acme.example"),
    ("https://shop.acme.example/path", "shop.acme.example"),
    ("bücher.example", "xn--bcher-kva.example"),
    ("", ""),
    ("   ", ""),
]


@pytest.mark.parametrize(("value", "expected"), NORMALIZE_CASES)
def test_normalize_domain(value: str, expected: str) -> None:
    assert normalize_domain(value) == expected


@pytest.mark.parametrize(
    "value",
    ["acme.example", "a.b", "my-shop.co.uk", "xn--bcher-kva.example", "1password.com"],
)
def test_is_domain_accepts(value: str) -> None:
    assert is_domain(value)


@pytest.mark.parametrize(
    "value",
    [
        "localhost",  # one label
        "acme..example",  # empty label
        "acme.example.",  # empty last label
        "acme_corp.example",  # underscore
        "acme example.com",
        "x" * 64 + ".example",  # label over 63
        ".".join(["a" * 63] * 4) + ".io",  # over 253
        "10.0.0.1",  # last label all digits
        "acme.123",
    ],
)
def test_is_domain_refuses(value: str) -> None:
    assert not is_domain(value)


def test_domains_are_read_from_the_domain_column() -> None:
    parsed = parse_account_csv(
        "﻿Name,Domain,Notes\nAcme,https://www.acme.example/,x\nGlobex,globex.example\n"
    )
    assert [(r.row, r.domain) for r in parsed.rows] == [
        (2, "acme.example"),
        (3, "globex.example"),
    ]
    assert parsed.skipped == []


def test_the_first_domain_or_website_column_wins() -> None:
    parsed = parse_account_csv("WEBSITE,domain\nacme.example,globex.example\n")
    assert [r.domain for r in parsed.rows] == ["acme.example"]


def test_skipped_rows_say_why() -> None:
    parsed = parse_account_csv(
        "domain,name\n"
        "acme.example,a\n"  # 2
        ",b\n"  # 3 empty
        "not a domain,c\n"  # 4
        "127.0.0.1,d\n"  # 5
        "localhost,e\n"  # 6
        "https://www.ACME.example/x,f\n"  # 7 repeats row 2
        "[::1],g\n"  # 8
        "\n"  # 9: a blank line
    )
    assert [r.domain for r in parsed.rows] == ["acme.example"]
    assert [(s.row, s.reason, s.value, s.repeats_row) for s in parsed.skipped] == [
        (3, SkipReason.EMPTY, None, None),
        (4, SkipReason.NOT_DOMAIN, "not a domain", None),
        (5, SkipReason.IP_OR_LOCALHOST, "127.0.0.1", None),
        (6, SkipReason.IP_OR_LOCALHOST, "localhost", None),
        (7, SkipReason.REPEAT, "https://www.ACME.example/x", 2),
        (8, SkipReason.IP_OR_LOCALHOST, "[::1]", None),
        (9, SkipReason.EMPTY, None, None),
    ]


def test_a_quoted_value_over_several_lines_is_one_row() -> None:
    parsed = parse_account_csv(
        'notes,domain\n"line one\nline two",acme.example\n,b.example\n'
    )
    assert [(r.row, r.domain) for r in parsed.rows] == [
        (2, "acme.example"),
        (3, "b.example"),
    ]


def test_a_shown_value_is_cut_to_100_characters() -> None:
    long = "x" * 150
    [skipped] = parse_account_csv(f"domain\n{long}\n").skipped
    assert skipped.value == "x" * 100


def test_unicode_names_are_stored_in_their_xn_form() -> None:
    parsed = parse_account_csv(
        "domain\nhttps://bücher.example/\nxn--bcher-kva.example\n"
    )
    assert [r.domain for r in parsed.rows] == ["xn--bcher-kva.example"]
    assert parsed.skipped[0].reason is SkipReason.REPEAT


def test_1000_rows_are_allowed_and_1001_are_refused() -> None:
    rows = "".join(f"a{i}.example\n" for i in range(1000))
    assert len(parse_account_csv("domain\n" + rows).rows) == 1000
    with pytest.raises(CsvImportError) as error:
        parse_account_csv("domain\n" + rows + "z.example\n")
    assert error.value.code == "too_many_rows"


@pytest.mark.parametrize(
    ("text", "code"),
    [
        ("name,url\nacme,acme.example\n", "no_domain_column"),
        ("", "no_domain_column"),
        ('domain\n"acme.example\n', "bad_csv"),
        ('domain\n"acme"x\n', "bad_csv"),
        ("domain\n" + "a" * 1_000_000, "too_large"),
    ],
)
def test_file_level_problems_refuse_the_whole_file(text: str, code: str) -> None:
    with pytest.raises(CsvImportError) as error:
        parse_account_csv(text)
    assert error.value.code == code


def test_the_size_limit_counts_utf8_bytes() -> None:
    # 333,334 three-byte characters are 1,000,002 bytes.
    with pytest.raises(CsvImportError) as error:
        parse_account_csv("domain\n" + "€" * 333_334)
    assert error.value.code == "too_large"


def test_a_row_shorter_than_the_domain_column_is_empty() -> None:
    [skipped] = parse_account_csv("name,domain\nAcme\n").skipped
    assert (skipped.row, skipped.reason) == (2, SkipReason.EMPTY)


def test_domain_or_reason():
    from northgtm_gtm import SkipReason, domain_or_reason

    assert domain_or_reason("https://www.Acme.example/about") == (
        "acme.example",
        None,
    )
    assert domain_or_reason("  ") == (None, SkipReason.EMPTY)
    assert domain_or_reason("10.0.0.1") == (None, SkipReason.IP_OR_LOCALHOST)
    assert domain_or_reason("not a domain") == (None, SkipReason.NOT_DOMAIN)
