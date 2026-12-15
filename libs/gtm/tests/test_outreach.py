# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
import pytest

from northgtm_gtm import (
    Contact,
    Draft,
    ResearchBrief,
    SendPolicy,
    Seniority,
    all_passed,
    check_draft,
)


def results_by_name(results):
    return {result.name: result for result in results}


def test_clean_draft_passes_every_check(brief, contact, draft, policy) -> None:
    results = check_draft(draft, brief, contact, policy)
    assert [r.name for r in results] == [
        "claims_cited",
        "no_banned_phrases",
        "merge_fields_filled",
        "recipient_not_human_owned",
        "recipient_not_suppressed",
        "length",
    ]
    assert all_passed(results)


def test_draft_without_claims_fails(brief, contact, draft, policy) -> None:
    draft = draft.model_copy(update={"claim_ids": []})
    check = results_by_name(check_draft(draft, brief, contact, policy))["claims_cited"]
    assert not check.passed
    assert "no researched claim" in check.detail


def test_uncited_or_unknown_claims_fail(brief, contact, draft, policy) -> None:
    draft = draft.model_copy(update={"claim_ids": ["c1", "c3", "c9"]})
    check = results_by_name(check_draft(draft, brief, contact, policy))["claims_cited"]
    assert not check.passed
    assert "c3 has no source" in check.detail
    assert "c9 is not in the research brief" in check.detail


def test_banned_phrases_are_case_insensitive(brief, contact, draft, policy) -> None:
    draft = draft.model_copy(update={"body": "Happy to Circle Back next week."})
    check = results_by_name(check_draft(draft, brief, contact, policy))[
        "no_banned_phrases"
    ]
    assert not check.passed
    assert "circle back" in check.detail


def test_unfilled_merge_fields_fail(brief, contact, draft, policy) -> None:
    draft = draft.model_copy(update={"body": "Hi {{ first_name }}, quick idea."})
    check = results_by_name(check_draft(draft, brief, contact, policy))[
        "merge_fields_filled"
    ]
    assert not check.passed
    assert "first_name" in check.detail


@pytest.mark.parametrize(
    ("seniority", "passes"),
    [
        (Seniority.MANAGER, True),
        (Seniority.DIRECTOR, True),
        (Seniority.VP, False),
        (Seniority.C_LEVEL, False),
    ],
)
def test_vp_and_above_are_human_owned(
    brief, contact: Contact, draft, policy, seniority, passes
) -> None:
    contact = contact.model_copy(update={"seniority": seniority})
    check = results_by_name(check_draft(draft, brief, contact, policy))[
        "recipient_not_human_owned"
    ]
    assert check.passed is passes


def test_length_limit(brief, contact, draft, policy: SendPolicy) -> None:
    draft = draft.model_copy(update={"body": "word " * 91})
    check = results_by_name(check_draft(draft, brief, contact, policy))["length"]
    assert not check.passed
    assert check.detail == "91 words (limit 90)"


def test_mismatched_account_or_contact_is_an_error(
    brief: ResearchBrief, contact, draft: Draft, policy
) -> None:
    with pytest.raises(ValueError, match="different accounts"):
        check_draft(
            draft.model_copy(update={"account_id": "other"}), brief, contact, policy
        )
    with pytest.raises(ValueError, match="different contact"):
        check_draft(
            draft.model_copy(update={"contact_id": "other"}), brief, contact, policy
        )
