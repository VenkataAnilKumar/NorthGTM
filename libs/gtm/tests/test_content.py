# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
import pytest

from northgtm_gtm import (
    Battlecard,
    Channel,
    LaunchKit,
    Objection,
    OnePager,
    Paragraph,
    PositioningPoint,
    Sequence,
    SequenceEmail,
    Slide,
    check_battlecard,
    check_launch_kit,
    check_sequence,
)
from northgtm_gtm.content import LaunchEmail

OFFER = "Ramp coaching for new SDR hires, live in two weeks."


def email(day: int, claim_ids: list[str], body: str = "Hi Dev, worth a look?"):
    return SequenceEmail(
        id=f"q:day_{day}",
        account_id="ledgerline",
        contact_id="dev",
        channel=Channel.EMAIL,
        subject="Hello",
        body=body,
        claim_ids=claim_ids,
        day=day,
    )


def sequence(*emails: SequenceEmail) -> Sequence:
    return Sequence(
        id="q", account_id="ledgerline", contact_id="dev", emails=list(emails)
    )


def by(checks, name, part=None):
    return next(c for c in checks if c.name == name and c.part == part)


def test_a_sequence_runs_the_draft_checks_on_each_email(brief, contact, policy):
    checks = check_sequence(
        sequence(email(1, ["c1"]), email(4, ["c2"]), email(8, ["c1", "c3"])),
        brief,
        contact,
        policy,
    )
    assert [c.part for c in checks if c.name == "claims_cited"] == [
        "day_1",
        "day_4",
        "day_8",
    ]
    assert by(checks, "claims_cited", "day_1").passed
    # c3 has no source, so day 8 fails Claims cited but still adds a claim.
    assert not by(checks, "claims_cited", "day_8").passed
    assert by(checks, "adds_a_claim", "day_8").passed
    assert not any(c.name == "adds_a_claim" and c.part == "day_1" for c in checks)


def test_a_follow_up_that_adds_no_claim_fails(brief, contact, policy):
    checks = check_sequence(
        sequence(email(1, ["c1", "c2"]), email(4, ["c1"]), email(8, ["c2"])),
        brief,
        contact,
        policy,
    )
    assert not by(checks, "adds_a_claim", "day_4").passed
    assert by(checks, "adds_a_claim", "day_4").detail == (
        "uses no claim the earlier emails didn't"
    )


def card(**update) -> Battlecard:
    base = Battlecard(
        id="b",
        account_id="ledgerline",
        offer=OFFER,
        overview=["c1"],
        positioning=[
            PositioningPoint(
                text="They are hiring SDRs; we ramp them fast.",
                claim_ids=["c1"],
                offer_quote="ramp coaching for new SDR hires",
            )
        ],
        objections=[
            Objection(
                objection="We already have onboarding.",
                answer="Ours is live in two weeks.",
                claim_ids=["c2"],
                offer_quote="live in two weeks",
            )
        ],
    )
    return base.model_copy(update=update)


def test_a_battlecard_with_cited_points_and_offer_quotes_passes(brief, policy):
    assert all(c.passed for c in check_battlecard(card(), brief, policy))


def test_an_offer_quote_not_in_the_offer_fails_claims_cited(brief, policy):
    point = PositioningPoint(
        text="We integrate with GitHub.",
        claim_ids=["c1"],
        offer_quote="integrates with GitHub",
    )
    checks = check_battlecard(card(positioning=[point]), brief, policy)
    assert not by(checks, "claims_cited").passed
    assert "positioning point 1 quotes text that isn't in the Offer" in (
        by(checks, "claims_cited").detail
    )


def test_the_battlecard_says_which_quotes_are_in_the_offer(brief, policy):
    made_up = PositioningPoint(
        text="We integrate with GitHub.",
        claim_ids=["c1"],
        offer_quote="integrates with GitHub",
    )
    base = card()
    data = card(positioning=[*base.positioning, made_up]).model_dump(mode="json")
    assert data["positioning_in_offer"] == [True] * len(base.positioning) + [False]
    assert data["objections_in_offer"] == [True] * len(base.objections)


def test_a_quote_checked_against_the_stored_offer_not_a_new_one(brief, policy):
    assert not by(
        check_battlecard(card(offer="Something else."), brief, policy), "claims_cited"
    ).passed


def test_battlecard_sections_reject_unsupported_claims(brief, policy):
    checks = check_battlecard(card(products_and_pricing=["c3", "c9"]), brief, policy)
    detail = by(checks, "claims_cited").detail
    assert "Products and pricing: c3 has no source" in detail
    assert "Products and pricing: c9 is not in the research brief" in detail


def test_battlecard_length_limits(brief, policy):
    long = PositioningPoint(
        text=" ".join(["word"] * 61), claim_ids=["c1"], offer_quote="live in two weeks"
    )
    checks = check_battlecard(card(positioning=[long] * 4), brief, policy)
    detail = by(checks, "length").detail
    assert "4 positioning points (limit 3)" in detail
    assert "positioning point 1: 61 words (limit 60)" in detail


def test_banned_phrases_in_a_battlecard(brief, policy):
    point = PositioningPoint(
        text="Let's circle back on ramp.",
        claim_ids=["c1"],
        offer_quote="live in two weeks",
    )
    assert not by(
        check_battlecard(card(positioning=[point]), brief, policy), "no_banned_phrases"
    ).passed


def test_an_empty_battlecard_fails(brief, policy):
    empty = Battlecard(id="b", account_id="ledgerline")
    assert not by(check_battlecard(empty, brief, policy), "claims_cited").passed


def test_a_battlecard_about_another_account_is_refused(brief, policy):
    with pytest.raises(ValueError):
        check_battlecard(card(account_id="other"), brief, policy)


def kit(**update) -> LaunchKit:
    slides = [
        Slide(
            title=f"Slide {n}",
            bullets=[Paragraph(text="Six SDR roles open", claim_ids=["c1"])],
        )
        for n in range(5)
    ]
    base = LaunchKit(
        id="k",
        account_id="ledgerline",
        email=LaunchEmail(
            subject="Launch", body="Six SDR roles open.", claim_ids=["c1"]
        ),
        one_pager=OnePager(
            title="Launch",
            paragraphs=[Paragraph(text="Six SDR roles.", claim_ids=["c1"])],
        ),
        slides=slides,
    )
    return base.model_copy(update=update)


def test_a_launch_kit_is_checked_piece_by_piece(brief, policy):
    checks = check_launch_kit(kit(), brief, policy)
    assert [(c.name, c.part) for c in checks] == [
        (name, part)
        for part in ("email", "one_pager", "slides")
        for name in (
            "claims_cited",
            "no_banned_phrases",
            "merge_fields_filled",
            "length",
        )
    ]
    assert all(c.passed for c in checks)


def test_a_slide_without_bullets_cites_nothing(brief, policy):
    slides = [*kit().slides[:-1], Slide(title="We cut costs 80%")]
    checks = check_launch_kit(kit(slides=slides), brief, policy)
    assert "slide 5 has no bullet, so it cites no claim" in (
        by(checks, "claims_cited", "slides").detail
    )


def test_a_launch_kit_placeholder_fails_merge_fields(brief, policy):
    base = kit()
    email = base.email.model_copy(update={"body": "Hi {{first_name}}, it's out."})
    checks = check_launch_kit(kit(email=email), brief, policy)
    assert not by(checks, "merge_fields_filled", "email").passed
    assert by(checks, "merge_fields_filled", "one_pager").passed


def test_every_launch_kit_bullet_and_paragraph_needs_a_supported_claim(brief, policy):
    pager = OnePager(title="T", paragraphs=[Paragraph(text="Unsourced.", claim_ids=[])])
    slides = [Slide(title="S", bullets=[Paragraph(text="x", claim_ids=["c3"])])] * 5
    checks = check_launch_kit(kit(one_pager=pager, slides=slides), brief, policy)
    assert by(checks, "claims_cited", "one_pager").detail == (
        "paragraph 1 relies on no researched claim"
    )
    assert (
        "slide 1, bullet 1: c3 has no source"
        in by(checks, "claims_cited", "slides").detail
    )


def test_launch_kit_length_limits(brief, policy):
    bullet = Paragraph(text=" ".join(["w"] * 16), claim_ids=["c1"])
    slides = [Slide(title="S", bullets=[bullet] * 5)] * 9
    detail = by(
        check_launch_kit(kit(slides=slides), brief, policy), "length", "slides"
    ).detail
    assert "9 slides (5 to 8 allowed)" in detail
    assert "slide 1: 5 bullets (limit 4)" in detail
    assert "slide 1, bullet 1: 16 words (limit 15)" in detail


def test_banned_phrases_in_slide_titles(brief, policy):
    slides = [Slide(title="Synergy", bullets=[])] * 5
    assert not by(
        check_launch_kit(kit(slides=slides), brief, policy),
        "no_banned_phrases",
        "slides",
    ).passed
