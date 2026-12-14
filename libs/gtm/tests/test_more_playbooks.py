# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""The runner with the Phase 4 writing steps: sequence, battlecard and launch kit."""

from datetime import UTC, datetime
from pathlib import Path

import pytest

from northgtm_engine import ScriptedRunner
from northgtm_gtm import (
    ActionKind,
    Capability,
    PlaybookInputError,
    RunStatus,
    load_playbook,
    recheck_output,
    run_playbook,
)
from northgtm_gtm.runner import WRITER_PROMPT_VERSION

NOW = datetime(2026, 12, 14, 9, 0, tzinfo=UTC)
PLAYBOOKS = Path(__file__).resolve().parents[3] / "content" / "playbooks"
SEQUENCE = load_playbook(PLAYBOOKS / "outbound-sequence.yaml")
BATTLECARD = load_playbook(PLAYBOOKS / "competitive-battlecard.yaml")
LAUNCH = load_playbook(PLAYBOOKS / "launch-kit.yaml")
OFFER = "Ramp coaching for new SDR hires, live in two weeks."


def runner_for(brief, *writes) -> ScriptedRunner:
    runner = ScriptedRunner()
    runner.queue("scout", brief)
    runner.queue("outreach", *writes)
    return runner


def emails(*claims):
    return {
        "emails": [
            {
                "subject": "Hi",
                "body": "Six SDR roles open; worth a look?",
                "claim_ids": ids,
            }
            for ids in claims
        ]
    }


async def test_a_sequence_run_queues_one_item_for_three_emails(brief, contact, policy):
    runner = runner_for(brief, emails(["c1"], ["c2"], ["c1", "c2"]))
    run = await run_playbook(
        SEQUENCE,
        {"company_domain": "ledgerline.example", "persona": "Head of RevOps"},
        runner,
        policy=policy,
        contact=contact,
        now=NOW,
        run_id="r1",
        capabilities=[Capability.WEB_FETCH],
    )
    assert run.status is RunStatus.COMPLETED
    assert run.draft is None
    assert [e.day for e in run.sequence.emails] == [1, 4, 8]
    assert [e.id for e in run.sequence.emails] == [
        "r1:sequence:day_1",
        "r1:sequence:day_4",
        "r1:sequence:day_8",
    ]
    assert run.review_item.action is ActionKind.SEND_EMAIL
    assert run.review_item.subject_id == "r1:sequence"
    # The brief has two supported claims, so the third email can add none.
    assert [(c.name, c.part) for c in run.checks if not c.passed] == [
        ("adds_a_claim", "day_8")
    ]
    assert (
        run.sequence.produced_by.context_versions["writer_prompt"]
        == WRITER_PROMPT_VERSION
    )
    assert "Write 3 emails, in order, for day 1, day 4, day 8" in runner.calls[1][1]


async def test_a_sequence_needs_a_contact(brief, policy):
    with pytest.raises(PlaybookInputError):
        await run_playbook(
            SEQUENCE,
            {"company_domain": "ledgerline.example", "persona": "VP"},
            runner_for(brief),
            policy=policy,
            now=NOW,
            capabilities=[Capability.WEB_FETCH],
        )


async def battlecard(brief, policy, answer, offer=OFFER):
    runner = runner_for(brief, answer)
    run = await run_playbook(
        BATTLECARD,
        {"competitor_domain": "ledgerline.example"},
        runner,
        policy=policy,
        now=NOW,
        account_id="ledgerline",
        offer=offer,
        run_id="b1",
        capabilities=[Capability.WEB_FETCH],
    )
    return run, runner


ANSWER = {
    "overview": ["c1"],
    "products_and_pricing": [],
    "who_they_sell_to": ["c2"],
    "positioning": [
        {
            "text": "They hire SDRs; we ramp them.",
            "claim_ids": ["c1"],
            "offer_quote": "Ramp coaching for new SDR hires",
        }
    ],
    "objections": [],
}


async def test_a_battlecard_run_has_no_contact_and_keeps_the_offer(brief, policy):
    run, runner = await battlecard(brief, policy, ANSWER)
    assert run.status is RunStatus.COMPLETED
    assert run.battlecard.offer == OFFER
    assert run.battlecard.id == "b1:battlecard"
    assert run.review_item.action is ActionKind.USE_CONTENT
    assert run.review_item.checks_passed
    research, writing = runner.calls[0][1], runner.calls[1][1]
    assert "Use account_id exactly: ledgerline" in research
    assert OFFER in writing
    assert "Offer" not in research


async def test_without_an_offer_there_is_no_positioning(brief, policy):
    run, runner = await battlecard(brief, policy, ANSWER, offer="")
    assert run.battlecard.positioning == []
    assert "positioning" not in runner.calls[1][1]


async def test_a_battlecard_about_the_wrong_competitor_fails(brief, policy):
    runner = runner_for(brief, ANSWER)
    run = await run_playbook(
        BATTLECARD,
        {"competitor_domain": "other.example"},
        runner,
        policy=policy,
        now=NOW,
        account_id="other.example",
        offer=OFFER,
        capabilities=[Capability.WEB_FETCH],
    )
    assert run.status is RunStatus.FAILED
    assert run.failed_step == "research"


async def test_a_battlecard_refuses_a_contact(brief, contact, policy):
    with pytest.raises(PlaybookInputError):
        await run_playbook(
            BATTLECARD,
            {"competitor_domain": "ledgerline.example"},
            runner_for(brief),
            policy=policy,
            now=NOW,
            contact=contact,
            account_id="ledgerline",
            capabilities=[Capability.WEB_FETCH],
        )


async def test_a_launch_kit_is_written_in_three_calls(brief, policy):
    bullet = {"text": "Six SDR roles open", "claim_ids": ["c1"]}
    runner = runner_for(
        brief,
        {"subject": "Launch", "body": "Six SDR roles open.", "claim_ids": ["c1"]},
        {"title": "Launch", "paragraphs": [bullet]},
        {"slides": [{"title": f"S{n}", "bullets": [bullet]} for n in range(5)]},
    )
    run = await run_playbook(
        LAUNCH,
        {"launch_url": "https://ledgerline.example/launch"},
        runner,
        policy=policy,
        now=NOW,
        account_id="ledgerline",
        capabilities=[Capability.WEB_FETCH],
    )
    assert run.status is RunStatus.COMPLETED
    assert len(runner.calls) == 4
    assert len(run.launch_kit.slides) == 5
    assert run.review_item.checks_passed
    assert [c.part for c in run.checks][::3] == ["email", "one_pager", "slides"]


async def test_recheck_applies_a_new_policy_to_a_battlecard(brief, policy):
    run, _ = await battlecard(brief, policy, ANSWER)
    stricter = policy.model_copy(update={"banned_phrases": ["ramp"]})
    rechecked = recheck_output(run, None, stricter)
    assert not rechecked.review_item.checks_passed
