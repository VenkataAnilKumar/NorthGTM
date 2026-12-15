# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Editing a pending item before approval (Phase 4.5, ADR 0006)."""

from datetime import UTC, datetime
from pathlib import Path

import pytest

from northgtm_engine import ScriptedRunner
from northgtm_gtm import (
    ActionKind,
    Capability,
    Channel,
    DraftEdit,
    EditError,
    LaunchKitEdit,
    ReviewError,
    ReviewItem,
    apply_edit,
    approve,
    check_output,
    current_output,
    discard_edit,
    load_playbook,
    recheck_output,
    require_revision,
    run_playbook,
)
from northgtm_gtm.content import BattlecardAnswer, SequenceAnswer

NOW = datetime(2026, 12, 15, 9, 0, tzinfo=UTC)
LATER = datetime(2026, 12, 15, 10, 0, tzinfo=UTC)
PLAYBOOKS = Path(__file__).resolve().parents[3] / "content" / "playbooks"
OFFER = "Ramp coaching for new SDR hires, live in two weeks."
BULLET = {"text": "Six SDR roles open", "claim_ids": ["c1"]}


def scripted(brief, *writes) -> ScriptedRunner:
    runner = ScriptedRunner()
    runner.queue("scout", brief)
    runner.queue("outreach", *writes)
    return runner


async def draft_run(brief, draft, contact, policy):
    return await run_playbook(
        load_playbook(PLAYBOOKS / "account-outreach.yaml"),
        {"company_domain": "ledgerline.example", "persona": "Head of RevOps"},
        scripted(brief, draft),
        policy=policy,
        contact=contact,
        now=NOW,
        run_id="r1",
        capabilities=[Capability.WEB_FETCH],
    )


async def sequence_run(brief, contact, policy):
    email = {"subject": "Hi", "body": "Six SDR roles open.", "claim_ids": ["c1"]}
    return await run_playbook(
        load_playbook(PLAYBOOKS / "outbound-sequence.yaml"),
        {"company_domain": "ledgerline.example", "persona": "Head of RevOps"},
        scripted(brief, {"emails": [email, email, email]}),
        policy=policy,
        contact=contact,
        now=NOW,
        run_id="s1",
        capabilities=[Capability.WEB_FETCH],
    )


async def battlecard_run(brief, policy):
    answer = {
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
    return await run_playbook(
        load_playbook(PLAYBOOKS / "competitive-battlecard.yaml"),
        {"competitor_domain": "ledgerline.example"},
        scripted(brief, answer),
        policy=policy,
        now=NOW,
        account_id="ledgerline",
        offer=OFFER,
        run_id="b1",
        capabilities=[Capability.WEB_FETCH],
    )


async def launch_run(brief, policy):
    return await run_playbook(
        load_playbook(PLAYBOOKS / "launch-kit.yaml"),
        {"launch_url": "https://ledgerline.example/launch"},
        scripted(
            brief,
            {"subject": "Launch", "body": "Six SDR roles open.", "claim_ids": ["c1"]},
            {"title": "Launch", "paragraphs": [BULLET]},
            {"slides": [{"title": f"S{n}", "bullets": [BULLET]} for n in range(5)]},
        ),
        policy=policy,
        now=NOW,
        account_id="ledgerline",
        run_id="l1",
        capabilities=[Capability.WEB_FETCH],
    )


async def test_a_draft_edit_keeps_the_original_and_reruns_checks(
    brief, draft, contact, policy
):
    run = await draft_run(brief, draft, contact, policy)
    assert run.review_item.checks_passed
    change = DraftEdit(subject="New subject", body="Hi Dev, synergy?", claim_ids=["c1"])
    edited = apply_edit(run, change, " Dana ", LATER, contact, policy)
    assert edited.draft == run.draft  # the original is untouched
    assert edited.edit.draft.body == "Hi Dev, synergy?"
    assert edited.edit.draft.id == run.draft.id
    assert (edited.edit.editor, edited.edit.edited_at) == ("Dana", LATER)
    assert current_output(edited) is edited.edit
    failed = [c.name for c in edited.review_item.checks if not c.passed]
    assert failed == ["no_banned_phrases"]
    assert edited.review_item.revision == 1
    with pytest.raises(ReviewError, match="checks failing"):
        approve(edited.review_item, "Dana", LATER)


async def test_an_edit_citing_an_unknown_or_unsupported_claim_fails(
    brief, draft, contact, policy
):
    run = await draft_run(brief, draft, contact, policy)
    for claims in (["c9"], ["c3"]):
        edited = apply_edit(
            run,
            DraftEdit(subject="S", body="B", claim_ids=claims),
            "D",
            LATER,
            contact,
            policy,
        )
        assert not edited.review_item.checks_passed, claims


async def test_empty_fields_and_a_linkedin_subject_are_refused(
    brief, draft, contact, policy
):
    run = await draft_run(brief, draft, contact, policy)
    with pytest.raises(EditError) as raised:
        apply_edit(run, DraftEdit(subject="S", body="  "), "D", LATER, contact, policy)
    assert raised.value.field == "body"
    with pytest.raises(EditError) as raised:
        apply_edit(run, DraftEdit(subject=" ", body="B"), "D", LATER, contact, policy)
    assert raised.value.field == "subject"
    linkedin = await draft_run(
        brief,
        draft.model_copy(update={"channel": Channel.LINKEDIN, "subject": None}),
        contact,
        policy,
    )
    with pytest.raises(EditError) as raised:
        apply_edit(
            linkedin, DraftEdit(subject="S", body="B"), "D", LATER, contact, policy
        )
    assert raised.value.field == "subject"
    with pytest.raises(ReviewError, match="named editor"):
        apply_edit(run, DraftEdit(subject="S", body="B"), " ", LATER, contact, policy)


async def test_a_sequence_edit_keeps_days_and_checks_each_email(brief, contact, policy):
    run = await sequence_run(brief, contact, policy)
    change = SequenceAnswer.model_validate(
        {
            "emails": [
                {"subject": "A", "body": "One.", "claim_ids": ["c1"]},
                {"subject": "B", "body": "Two.", "claim_ids": ["c2"]},
                {"subject": "C", "body": "Three.", "claim_ids": ["c1", "c2"]},
            ]
        }
    )
    edited = apply_edit(run, change, "D", LATER, contact, policy)
    assert [e.day for e in edited.edit.sequence.emails] == [1, 4, 8]
    assert [e.id for e in edited.edit.sequence.emails] == [
        e.id for e in run.sequence.emails
    ]
    assert [(c.name, c.part) for c in edited.checks if not c.passed] == [
        ("adds_a_claim", "day_8")
    ]


async def test_a_battlecard_edit_keeps_the_stored_offer(brief, policy):
    run = await battlecard_run(brief, policy)
    answer = BattlecardAnswer.model_validate(
        {
            "overview": [],
            "who_they_sell_to": ["c2"],
            "positioning": [
                {
                    "text": "We ramp new reps.",
                    "claim_ids": ["c1"],
                    "offer_quote": "Not in the offer at all",
                }
            ],
        }
    )
    edited = apply_edit(run, answer, "D", LATER, None, policy)
    assert edited.edit.battlecard.offer == OFFER
    assert edited.edit.battlecard.positioning_in_offer == [False]
    assert not next(c for c in edited.checks if c.name == "claims_cited").passed
    added = answer.model_copy(update={"products_and_pricing": ["c1"]})
    with pytest.raises(EditError) as raised:
        apply_edit(run, added, "D", LATER, None, policy)
    assert raised.value.field == "products_and_pricing"


async def test_a_launch_kit_edit_fails_length_for_too_many_slides(brief, policy):
    run = await launch_run(brief, policy)
    kit = run.launch_kit
    change = LaunchKitEdit(
        email=kit.email,
        one_pager=kit.one_pager,
        slides=[*kit.slides, *kit.slides],  # 10 slides
    )
    edited = apply_edit(run, change, "D", LATER, None, policy)
    length = next(c for c in edited.checks if c.name == "length" and c.part == "slides")
    assert not length.passed
    assert edited.edit.launch_kit.produced_by == kit.produced_by
    empty = change.model_copy(
        update={"slides": [kit.slides[0].model_copy(update={"title": " "})]}
    )
    with pytest.raises(EditError) as raised:
        apply_edit(run, empty, "D", LATER, None, policy)
    assert raised.value.field == "slides.0.title"


async def test_a_kind_mismatch_is_refused(brief, policy):
    run = await battlecard_run(brief, policy)
    with pytest.raises(EditError, match="battlecard"):
        apply_edit(run, DraftEdit(subject="S", body="B"), "D", LATER, None, policy)


async def test_discard_returns_to_the_original_and_rechecks(
    brief, draft, contact, policy
):
    run = await draft_run(brief, draft, contact, policy)
    edited = apply_edit(
        run, DraftEdit(subject="S", body="synergy"), "D", LATER, contact, policy
    )
    back = discard_edit(edited, contact, policy)
    assert back.edit is None
    assert back.review_item.checks_passed
    assert back.review_item.revision == 2
    with pytest.raises(ReviewError, match="no edit"):
        discard_edit(back, contact, policy)


async def test_a_decided_item_cant_be_edited(brief, draft, contact, policy):
    run = await draft_run(brief, draft, contact, policy)
    decided = run.model_copy(
        update={"review_item": approve(run.review_item, "Dana", LATER)}
    )
    with pytest.raises(ReviewError, match="already approved"):
        apply_edit(
            decided, DraftEdit(subject="S", body="B"), "D", LATER, contact, policy
        )


async def test_recheck_checks_the_edit(brief, draft, contact, policy):
    run = await draft_run(brief, draft, contact, policy)
    edited = apply_edit(
        run, DraftEdit(subject="S", body="Let's ramp."), "D", LATER, contact, policy
    )
    assert edited.review_item.checks_passed is False  # no claim cited
    edited = apply_edit(
        run,
        DraftEdit(subject="S", body="Let's ramp.", claim_ids=["c1"]),
        "D",
        LATER,
        contact,
        policy,
    )
    assert edited.review_item.checks_passed
    stricter = policy.model_copy(update={"banned_phrases": ["ramp"]})
    assert not recheck_output(edited, contact, stricter).review_item.checks_passed
    assert check_output(run, contact, stricter)  # the original still checks


def test_a_stale_revision_is_refused():
    item = ReviewItem(id="i", action=ActionKind.SEND_EMAIL, subject_id="d1", revision=2)
    require_revision(item, 2)
    with pytest.raises(ReviewError, match="changed after you opened it"):
        require_revision(item, 1)
