# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
from dataclasses import dataclass

import pytest

from northgtm_gtm.accounts import Seniority
from northgtm_gtm.campaigns import match_contact, parse_title_words, raised_seniority


@dataclass(frozen=True)
class Person:
    name: str
    title: str | None = None
    email: str | None = None


def test_title_words_are_trimmed_in_order_without_empties_or_repeats() -> None:
    assert parse_title_words(" RevOps, ,Sales,revops,  Growth ,") == [
        "RevOps",
        "Sales",
        "Growth",
    ]
    assert parse_title_words(" , ") == []


def test_words_are_tried_in_order_before_contacts() -> None:
    people = [
        Person("Ana", "Head of Sales", "ana@a.example"),
        Person("Bo", "RevOps Manager", "bo@a.example"),
    ]
    assert match_contact(people, ["RevOps", "Sales"], set()) == people[1]
    assert match_contact(people, ["Sales", "RevOps"], set()) == people[0]


def test_title_match_ignores_case_and_is_a_substring() -> None:
    people = [Person("Cy", "Salesforce admin", "cy@a.example")]
    assert match_contact(people, ["SALES"], set()) == people[0]


def test_contacts_with_an_email_come_first_then_by_name() -> None:
    people = [
        Person("Zed", "Sales lead", "zed@a.example"),
        Person("Amy", "Sales lead"),
        Person("bea", "Sales lead", "bea@a.example"),
    ]
    assert match_contact(people, ["sales"], set()) == people[2]


def test_suppressed_contacts_are_passed_over() -> None:
    people = [
        Person("Ana", "Sales", "ana@a.example"),
        Person("Bo", "Sales", "bo@b.example"),
    ]
    assert match_contact(people, ["Sales"], {"ana@a.example"}) == people[1]
    assert match_contact(people, ["Sales"], {"@a.example", "@b.example"}) is None


def test_no_title_no_words_or_no_match_gives_none() -> None:
    people = [Person("Ana"), Person("Bo", "Engineer", "bo@a.example")]
    assert match_contact(people, ["Sales"], set()) is None
    assert match_contact(people, [], set()) is None


@pytest.mark.parametrize(
    ("title", "picked", "expected"),
    [
        ("Head of Sales", Seniority.MANAGER, Seniority.MANAGER),
        (None, Seniority.DIRECTOR, Seniority.DIRECTOR),
        ("VP Sales", Seniority.MANAGER, Seniority.VP),
        ("SVP, Revenue", Seniority.INDIVIDUAL, Seniority.VP),
        ("evp operations", Seniority.DIRECTOR, Seniority.VP),
        ("Vice President of Sales", Seniority.MANAGER, Seniority.VP),
        ("Vice-President, Growth", Seniority.MANAGER, Seniority.VP),
        ("President", Seniority.MANAGER, Seniority.C_LEVEL),
        ("President and CEO", Seniority.MANAGER, Seniority.C_LEVEL),
        ("Chief Revenue Officer", Seniority.DIRECTOR, Seniority.C_LEVEL),
        ("CRO", Seniority.INDIVIDUAL, Seniority.C_LEVEL),
        ("Founder", Seniority.MANAGER, Seniority.C_LEVEL),
        ("Co-founder & CTO", Seniority.MANAGER, Seniority.C_LEVEL),
        ("VP Sales", Seniority.C_LEVEL, Seniority.C_LEVEL),
        # Whole words only.
        ("Development lead", Seniority.MANAGER, Seniority.MANAGER),
        ("Croupier", Seniority.MANAGER, Seniority.MANAGER),
        ("Mischief manager", Seniority.MANAGER, Seniority.MANAGER),
        ("Presidential aide", Seniority.MANAGER, Seniority.MANAGER),
    ],
)
def test_title_words_raise_seniority_and_never_lower_it(
    title: str | None, picked: Seniority, expected: Seniority
) -> None:
    assert raised_seniority(title, picked) == expected
