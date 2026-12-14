# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Space settings reach the checks and the Writer, and re-checks are exact."""

from datetime import UTC, datetime
from pathlib import Path

import pytest
from pydantic import ValidationError

from northgtm_engine import ScriptedRunner
from northgtm_gtm import (
    BrandVoice,
    Capability,
    IdealCustomerProfile,
    ReviewError,
    ReviewStatus,
    SendPolicy,
    Seniority,
    SpaceSettings,
    approve,
    load_playbook,
    recheck_output,
    run_playbook,
)
from northgtm_gtm.runner import PROMPT_VERSION

NOW = datetime(2026, 12, 7, 9, 0, tzinfo=UTC)
PLAYBOOK = load_playbook(
    Path(__file__).resolve().parents[3]
    / "content"
    / "playbooks"
    / "account-outreach.yaml"
)
INPUTS = {"company_domain": "ledgerline.example", "persona": "Head of RevOps"}


async def _run(brief, draft, contact, policy, **kwargs):
    runner = ScriptedRunner()
    runner.queue("scout", brief)
    runner.queue("outreach", draft)
    result = await run_playbook(
        PLAYBOOK,
        INPUTS,
        runner,
        policy=policy,
        contact=contact,
        now=NOW,
        run_id="r1",
        capabilities=[Capability.WEB_FETCH],
        **kwargs,
    )
    return result, runner


def _check(result, name):
    return next(check for check in result.checks if check.name == name)


def test_defaults_match_the_send_policy_defaults() -> None:
    settings = SpaceSettings()
    assert settings.send_policy == SendPolicy()
    assert settings.icp.persona == "" and settings.offer == ""
    assert settings.brand_voice.is_empty


def test_banned_phrases_are_trimmed_and_deduplicated() -> None:
    settings = SpaceSettings.model_validate(
        {
            "send_policy": {
                "banned_phrases": ["  circle   back ", "", "Circle back", "synergy"]
            }
        }
    )
    assert settings.send_policy.banned_phrases == ["circle back", "synergy"]


@pytest.mark.parametrize("words", [9, 501])
def test_word_limit_outside_10_to_500_is_refused(words) -> None:
    with pytest.raises(ValidationError, match="between 10 and 500"):
        SpaceSettings.model_validate({"send_policy": {"max_words": words}})


def test_too_many_or_too_long_phrases_are_refused() -> None:
    with pytest.raises(ValidationError, match="at most 100"):
        SpaceSettings.model_validate(
            {"send_policy": {"banned_phrases": [f"p{i}" for i in range(101)]}}
        )
    with pytest.raises(ValidationError, match="longer than 200"):
        SpaceSettings.model_validate({"send_policy": {"banned_phrases": ["x" * 201]}})


async def test_a_space_banned_phrase_fails_the_check_and_blocks_approval(
    brief, draft, contact
) -> None:
    policy = SpaceSettings.model_validate(
        {"send_policy": {"banned_phrases": ["15-minute"]}}
    ).send_policy
    result, _ = await _run(brief, draft, contact, policy)
    assert not _check(result, "no_banned_phrases").passed
    with pytest.raises(ReviewError, match="no_banned_phrases"):
        approve(result.review_item, "Ana", NOW)


async def test_human_owned_from_c_level_lets_a_vp_draft_pass(
    brief, draft, contact
) -> None:
    vp = contact.model_copy(update={"seniority": Seniority.VP})
    failing, _ = await _run(brief, draft, vp, SendPolicy())
    assert not _check(failing, "recipient_not_human_owned").passed

    policy = SendPolicy(human_owned_from=Seniority.C_LEVEL)
    passing, _ = await _run(brief, draft, vp, policy)
    assert _check(passing, "recipient_not_human_owned").passed


async def test_brand_voice_reaches_the_writer_only(brief, draft, contact) -> None:
    voice = BrandVoice(tone="Plain, specific, no hype", example_email="Hi Jo, short.")
    icp = IdealCustomerProfile(target_companies="Mid-market logistics")
    result, runner = await _run(
        brief,
        draft,
        contact,
        SendPolicy(),
        icp=icp,
        brand_voice=voice,
        context_versions={"space_settings": "space_a@3"},
    )
    research_prompt, draft_prompt = runner.calls[0][1], runner.calls[1][1]
    assert "Plain, specific, no hype" in draft_prompt
    assert "Hi Jo, short." in draft_prompt
    assert "never reuse its facts" in draft_prompt
    assert "Plain, specific" not in research_prompt
    assert "Mid-market logistics" in research_prompt
    assert "Mid-market logistics" in draft_prompt
    assert result.draft.produced_by.context_versions == {
        "space_settings": "space_a@3",
        "playbook": f"account-outreach@{PLAYBOOK.version}",
        "prompt": PROMPT_VERSION,
    }


async def test_empty_space_context_adds_nothing_to_the_prompts(
    brief, draft, contact
) -> None:
    _, runner = await _run(
        brief,
        draft,
        contact,
        SendPolicy(),
        icp=IdealCustomerProfile(),
        brand_voice=BrandVoice(),
    )
    assert "Brand voice" not in runner.calls[1][1]
    assert "Ideal customer profile" not in runner.calls[0][1]


async def test_recheck_updates_a_pending_item_only(brief, draft, contact) -> None:
    result, _ = await _run(brief, draft, contact, SendPolicy())
    assert result.review_item.checks_passed

    stricter = SendPolicy(banned_phrases=["15-minute"])
    rechecked = recheck_output(result, contact, stricter)
    assert not rechecked.review_item.checks_passed
    assert rechecked.checks == rechecked.review_item.checks
    assert rechecked.draft == result.draft

    approved = result.model_copy(
        update={"review_item": approve(result.review_item, "Ana", NOW)}
    )
    kept = recheck_output(approved, contact, stricter)
    assert kept.review_item.status is ReviewStatus.APPROVED
    assert kept.review_item.checks_passed  # decided with the old checks


def test_recheck_without_a_draft_changes_nothing(contact) -> None:
    from northgtm_gtm import PlaybookRun, RunStatus

    failed = PlaybookRun(
        run_id="r1",
        playbook_id="account-outreach",
        playbook_version=2,
        status=RunStatus.FAILED,
    )
    assert recheck_output(failed, contact, SendPolicy()) is failed
