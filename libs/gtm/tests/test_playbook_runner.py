# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
from datetime import UTC, datetime
from pathlib import Path

import pytest

from northgtm_engine import ScriptedRunner
from northgtm_gtm import (
    Capability,
    MissingCapabilityError,
    PlaybookConfigError,
    PlaybookInputError,
    ReviewError,
    ReviewStatus,
    RunStatus,
    approve,
    load_playbook,
    reject,
    run_playbook,
)
from northgtm_gtm.runner import PROMPT_VERSION

NOW = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)

PLAYBOOK = load_playbook(
    Path(__file__).resolve().parents[3]
    / "content"
    / "playbooks"
    / "account-outreach.yaml"
)
INPUTS = {"company_domain": "ledgerline.example", "persona": "Head of RevOps"}
# What a host that registers the fetch tool provides.
PROVIDED = [Capability.WEB_FETCH]


def scripted(brief, draft) -> ScriptedRunner:
    runner = ScriptedRunner()
    runner.queue("scout", brief)
    runner.queue("outreach", draft)
    return runner


async def run(runner, contact, policy, inputs=None, **kwargs):
    kwargs.setdefault("capabilities", PROVIDED)
    return await run_playbook(
        PLAYBOOK,
        INPUTS if inputs is None else inputs,
        runner,
        policy=policy,
        contact=contact,
        now=NOW,
        run_id="r1",
        **kwargs,
    )


async def test_happy_path_queues_a_pending_item_with_passing_checks(
    brief, draft, contact, policy
) -> None:
    runner = scripted(brief, draft)
    result = await run(runner, contact, policy)

    assert result.status is RunStatus.COMPLETED
    assert result.review_item is not None
    assert result.review_item.status is ReviewStatus.PENDING
    assert result.review_item.checks_passed
    assert result.review_item.subject_id == result.draft.id == "r1:draft"
    assert result.review_item.id == "r1:review"
    # Nothing is approved or decided by the run itself.
    assert result.review_item.decided_by is None
    # Provenance records what actually ran.
    assert result.brief.produced_by.agent == "scout"
    assert result.brief.produced_by.created_at == NOW
    assert result.brief.produced_by.context_versions == {
        "playbook": f"account-outreach@{PLAYBOOK.version}",
        "prompt": PROMPT_VERSION,
    }
    # The draft prompt carries the brief, but not model-claimed provenance.
    draft_prompt = runner.calls[1][1]
    assert "Six SDR roles opened this quarter" in draft_prompt
    assert "produced_by" not in draft_prompt
    assert "ledgerline.example" in runner.calls[0][1]


async def test_placeholders_are_rendered_into_instructions(
    brief, draft, contact, policy
) -> None:
    from northgtm_gtm.runner import render_instructions

    step = PLAYBOOK.steps[0]
    text = render_instructions(step, {"company_domain": "x.example", "persona": "VP"})
    assert "x.example" in text and "{" not in text


def test_sentences_naming_an_empty_or_unknown_input_are_left_out() -> None:
    from northgtm_gtm.runner import render_instructions

    step = PLAYBOOK.steps[1].model_copy(
        update={
            "instructions": (
                "Write to {persona}. Pitch {angle}. Mention {nope}. Be brief."
            )
        }
    )
    assert render_instructions(step, {"persona": "VP"}) == "Write to VP. Be brief."
    assert render_instructions(step, {"persona": "VP", "angle": "  "}) == (
        "Write to VP. Be brief."
    )
    assert render_instructions(step, {"persona": "VP", "angle": "SDR coaching"}) == (
        "Write to VP. Pitch SDR coaching. Be brief."
    )


async def test_the_offer_reaches_the_draft_agent(brief, draft, contact, policy) -> None:
    runner = scripted(brief, draft)
    offer = "Ramp coaching for new SDR hires"
    result = await run(runner, contact, policy, inputs={**INPUTS, "angle": offer})
    assert result.status is RunStatus.COMPLETED
    draft_agent, draft_prompt = runner.agents[1], runner.calls[1][1]
    assert draft_agent.name == "outreach"
    assert (
        f"Connect the offer, {offer}, to the cited claims" in draft_agent.instructions
    )
    assert f"Offer (angle): {offer}" in draft_prompt
    # Research never sees the offer: small models report it as the prospect's.
    assert offer not in runner.calls[0][1]
    assert "Offer (angle)" not in runner.calls[0][1]
    assert "Who to write to (persona): Head of RevOps" in draft_prompt


async def test_without_an_offer_the_draft_reads_sensibly(
    brief, draft, contact, policy
) -> None:
    runner = scripted(brief, draft)
    await run(runner, contact, policy)
    draft_agent, draft_prompt = runner.agents[1], runner.calls[1][1]
    assert "offer" not in draft_agent.instructions.lower()
    assert "{" not in draft_agent.instructions
    assert "Offer (angle): (not provided)" in draft_prompt


async def test_uncited_claim_fails_checks_and_cannot_be_approved(
    brief, draft, contact, policy
) -> None:
    draft = draft.model_copy(update={"claim_ids": ["c3"]})  # c3 has no source
    result = await run(scripted(brief, draft), contact, policy)

    assert result.status is RunStatus.COMPLETED
    item = result.review_item
    assert item is not None and not item.checks_passed
    with pytest.raises(ReviewError, match="claims_cited"):
        approve(item, "Ana Reviewer", NOW)
    # A person can still reject it, with a reason.
    assert reject(item, "Ana Reviewer", NOW, "Claim has no source").status is (
        ReviewStatus.REJECTED
    )


async def test_unknown_claim_id_fails_the_claims_check(
    brief, draft, contact, policy
) -> None:
    draft = draft.model_copy(update={"claim_ids": ["c1", "c42"]})
    result = await run(scripted(brief, draft), contact, policy)
    check = next(c for c in result.checks if c.name == "claims_cited")
    assert not check.passed and "c42 is not in the research brief" in check.detail


async def test_banned_phrase_fails_its_check(brief, draft, contact, policy) -> None:
    draft = draft.model_copy(update={"body": "Hi Dev, let's circle back on six SDRs."})
    result = await run(scripted(brief, draft), contact, policy)
    assert not result.review_item.checks_passed
    assert [c.name for c in result.checks if not c.passed] == ["no_banned_phrases"]


async def test_missing_required_input_runs_nothing(
    brief, draft, contact, policy
) -> None:
    runner = scripted(brief, draft)
    with pytest.raises(PlaybookInputError, match="missing required input: persona"):
        await run(runner, contact, policy, inputs={"company_domain": "x.example"})
    assert runner.calls == []


async def test_unknown_input_is_rejected(brief, draft, contact, policy) -> None:
    with pytest.raises(PlaybookInputError, match="unknown inputs: nope"):
        await run(
            scripted(brief, draft), contact, policy, inputs={**INPUTS, "nope": "x"}
        )


async def test_engine_failure_on_the_draft_step_leaves_no_review_item(
    brief, contact, policy
) -> None:
    runner = ScriptedRunner()
    runner.queue("scout", brief)  # nothing queued for the outreach agent
    result = await run(runner, contact, policy)

    assert result.status is RunStatus.FAILED
    assert result.failed_step == "draft"
    assert "no scripted output left" in result.reason
    assert result.review_item is None and result.draft is None
    assert result.brief is not None  # the research is kept, nothing is queued


async def test_engine_failure_on_the_research_step(contact, policy) -> None:
    result = await run(ScriptedRunner(), contact, policy)
    assert result.status is RunStatus.FAILED and result.failed_step == "research"
    assert result.brief is None and result.review_item is None


async def test_invalid_draft_output_fails_the_run(brief, contact, policy) -> None:
    runner = ScriptedRunner()
    runner.queue("scout", brief)
    runner.queue("outreach", {"id": "d1", "body": ""})  # not a valid Draft
    result = await run(runner, contact, policy)
    assert result.status is RunStatus.FAILED and result.failed_step == "draft"
    assert result.review_item is None


async def test_draft_for_another_contact_fails_the_run(
    brief, draft, contact, policy
) -> None:
    draft = draft.model_copy(update={"contact_id": "someone-else"})
    result = await run(scripted(brief, draft), contact, policy)
    assert result.status is RunStatus.FAILED and result.failed_step == "draft"
    assert "different contact" in result.reason and result.review_item is None


async def test_research_about_another_account_fails_the_run(
    brief, draft, contact, policy
) -> None:
    brief = brief.model_copy(update={"account_id": "other"})
    result = await run(scripted(brief, draft), contact, policy)
    assert result.status is RunStatus.FAILED and result.failed_step == "research"
    assert result.review_item is None


async def test_unsupported_playbook_shape_is_a_config_error(
    brief, draft, contact, policy
) -> None:
    only_research = PLAYBOOK.model_copy(
        update={
            "steps": PLAYBOOK.steps[:1],
            "outputs": PLAYBOOK.outputs[:1],
        }
    )
    with pytest.raises(PlaybookConfigError):
        await run_playbook(
            only_research,
            INPUTS,
            scripted(brief, draft),
            policy=policy,
            contact=contact,
            now=NOW,
            capabilities=PROVIDED,
        )


async def test_verify_brief_hook_makes_unopened_sources_unapprovable(
    brief, draft, contact, policy
) -> None:
    from northgtm_gtm import restrict_to_opened_sources

    result = await run(
        scripted(brief, draft),
        contact,
        policy,
        verify_brief=lambda b: restrict_to_opened_sources(b, []),
    )
    item = result.review_item
    assert item is not None and not item.checks_passed
    with pytest.raises(ReviewError, match="claims_cited"):
        approve(item, "Ana Reviewer", NOW)


async def test_verify_brief_hook_error_is_a_failed_run(
    brief, draft, contact, policy
) -> None:
    def boom(_brief):
        raise ValueError("bad url in brief")

    result = await run(scripted(brief, draft), contact, policy, verify_brief=boom)
    assert result.status.value == "failed"
    assert result.failed_step == "research"
    assert "bad url in brief" in (result.reason or "")
    assert result.review_item is None


async def test_verify_brief_hook_cannot_swap_the_account(
    brief, draft, contact, policy
) -> None:
    result = await run(
        scripted(brief, draft),
        contact,
        policy,
        verify_brief=lambda b: b.model_copy(update={"account_id": "other"}),
    )
    assert result.status.value == "failed"
    assert result.failed_step == "research"
    assert "other" in (result.reason or "")
    assert result.review_item is None


async def test_draft_records_provenance_like_the_brief(
    brief, draft, contact, policy
) -> None:
    claimed = draft.model_copy(
        update={
            "produced_by": {
                "agent": "someone-else",
                "agent_version": "99",
                "created_at": "2020-01-01T00:00:00Z",
            }
        }
    )
    result = await run(scripted(brief, claimed), contact, policy)

    made = result.draft.produced_by
    assert made is not None
    assert made.agent == "outreach"  # the agent that really ran, not the claim
    assert made.agent_version == str(PLAYBOOK.version)
    assert made.context_versions == {
        "playbook": f"account-outreach@{PLAYBOOK.version}",
        "prompt": PROMPT_VERSION,
    }
    assert made.created_at == NOW


def test_draft_without_provenance_still_loads() -> None:
    from northgtm_gtm import Draft

    stored = {
        "id": "r0:draft",
        "account_id": "a",
        "contact_id": "c",
        "channel": "email",
        "body": "Hello",
        "claim_ids": ["c1"],
    }
    assert Draft.model_validate(stored).produced_by is None


async def test_missing_capability_fails_fast_and_runs_nothing(
    brief, draft, contact, policy
) -> None:
    assert PLAYBOOK.requires == [Capability.WEB_FETCH]
    runner = scripted(brief, draft)
    with pytest.raises(MissingCapabilityError, match="web_fetch") as caught:
        await run(runner, contact, policy, capabilities=[])
    assert "provided: none" in str(caught.value)
    assert isinstance(caught.value, PlaybookConfigError)
    assert runner.calls == []


async def test_every_required_capability_must_be_provided(
    brief, draft, contact, policy
) -> None:
    needs_more = PLAYBOOK.model_copy(
        update={"requires": [Capability.WEB_FETCH, Capability.SEARCH]}
    )
    runner = scripted(brief, draft)
    with pytest.raises(MissingCapabilityError, match="search") as caught:
        await run_playbook(
            needs_more,
            INPUTS,
            runner,
            policy=policy,
            contact=contact,
            now=NOW,
            capabilities=["web_fetch"],
        )
    assert "web_fetch" not in str(caught.value).split("(provided")[0]
    assert runner.calls == []


async def test_the_draft_is_told_the_offer_is_the_senders(
    brief, draft, contact, policy
) -> None:
    # Small models wrote "ledgerline.example's build cache" for our offer.
    runner = scripted(brief, draft)
    await run(runner, contact, policy)
    draft_prompt = runner.calls[1][1]
    assert "The offer is the sender's own product or service, not " in draft_prompt
    assert "ledgerline.example is the prospect" in draft_prompt


async def test_the_brief_is_asked_to_stay_short(brief, draft, contact, policy) -> None:
    runner = scripted(brief, draft)
    await run(runner, contact, policy)
    assert "at most 8 claims, 10 signals and 5 unknowns" in runner.calls[0][1]


async def test_research_is_asked_for_signals_and_the_draft_never_sees_them(
    brief, draft, contact, policy
) -> None:
    from northgtm_gtm import Signal

    signal = Signal(
        id="g1", kind="funding", summary="Raised a round", source_ids=["s1"]
    )
    runner = scripted(brief.model_copy(update={"signals": [signal]}), draft)
    result = await run(runner, contact, policy)
    research_prompt, draft_prompt = runner.calls[0][1], runner.calls[1][1]
    assert "`signals`" in research_prompt and "occurred_on" in research_prompt
    assert result.brief.signals == [signal]
    assert "Raised a round" not in draft_prompt
    assert '"signals"' not in draft_prompt


async def test_research_is_told_its_page_and_search_budget(
    brief, draft, contact, policy
) -> None:
    from northgtm_gtm import ResearchLimits

    runner = scripted(brief, draft)
    await run(runner, contact, policy, limits=ResearchLimits(pages=12, searches=5))
    assert (
        "You can open at most 12 pages in this run, counting any page already "
        "opened for you and run at most 5 searches. A search result is not a "
        "source: open the page before you cite it."
    ) in runner.calls[0][1]

    runner = scripted(brief, draft)
    await run(runner, contact, policy, limits=ResearchLimits(pages=5, searches=0))
    prompt = runner.calls[0][1]
    assert (
        "at most 5 pages in this run, counting any page already opened for you.\n"
        in (prompt)
    )
    assert "searches" not in prompt


async def test_research_claims_come_from_pages_not_the_offer(
    brief, draft, contact, policy
) -> None:
    runner = scripted(brief, draft)
    await run(runner, contact, policy)
    research_prompt = runner.calls[0][1]
    assert "Offer (angle)" not in research_prompt
    assert "a fact about ledgerline.example taken from a page you opened" in (
        research_prompt
    )


async def test_draft_lists_the_claim_ids_it_may_cite(
    brief, draft, contact, policy
) -> None:
    runner = scripted(brief, draft)
    await run(runner, contact, policy)
    ids = ", ".join(c.id for c in brief.claims if c.source_ids)
    assert f"claim_ids may only contain these ids: {ids}." in runner.calls[1][1]
