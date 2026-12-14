# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
import io
from datetime import UTC, datetime

from northgtm_gtm import (
    Battlecard,
    Claim,
    LaunchKit,
    OnePager,
    Paragraph,
    PositioningPoint,
    Provenance,
    ResearchBrief,
    Slide,
    Source,
    SourceOrigin,
)
from northgtm_gtm.content import LaunchEmail
from pptx import Presentation

from app.gtm.exports import battlecard_markdown, export_name, launch_kit_pptx

NOW = datetime(2026, 12, 14, 9, 0, tzinfo=UTC)
BRIEF = ResearchBrief(
    account_id="rival.example",
    sources=[
        Source(
            id="s1",
            title="Pricing [beta]",
            origin=SourceOrigin.WEB,
            url="https://rival.example/pricing",
            retrieved_at=NOW,
        ),
        Source(
            id="s2",
            title="Odd",
            origin=SourceOrigin.WEB,
            url="javascript:alert(1)",
            retrieved_at=NOW,
        ),
    ],
    claims=[
        Claim(
            id="c1",
            text="See [deal](https://evil.example) at www.evil.example"
            " or sales@evil.example",
            source_ids=["s1", "s2"],
        ),
        Claim(id="c2", text="Unsourced claim"),
    ],
    produced_by=Provenance(agent="scout", agent_version="1", created_at=NOW),
)


def test_model_text_cannot_add_links_to_the_markdown() -> None:
    card = Battlecard(
        id="b",
        account_id="rival.example",
        overview=["c1", "c2"],
        offer="Our *offer*.",
        positioning=[
            PositioningPoint(
                text="# Heading?", claim_ids=["c1"], offer_quote="Our *offer*"
            )
        ],
    )
    text = battlecard_markdown(card, BRIEF, "Ana", NOW)
    assert "\\[deal\\](https\\://evil.example)" in text
    assert "www\\.evil.example" in text
    assert "sales\\@evil.example" in text
    assert "javascript" not in text
    assert "Unsourced claim" not in text
    assert "- \\# Heading?" in text
    assert "> Our \\*offer\\*" in text
    assert "[Pricing \\[beta\\]](<https://rival.example/pricing>)" in text
    assert text.rstrip().endswith(
        "- Pricing \\[beta\\]: <https://rival.example/pricing>"
    )


def test_a_battlecard_without_an_offer_has_no_positioning_sections() -> None:
    card = Battlecard(id="b", account_id="rival.example", overview=["c1"])
    text = battlecard_markdown(card, BRIEF, "Ana", NOW)
    assert "How we position" not in text
    assert "Objections" not in text


def test_an_empty_section_says_nothing_was_found() -> None:
    card = Battlecard(
        id="b", account_id="rival.example", overview=["c1"], offer="Our offer."
    )
    text = battlecard_markdown(card, BRIEF, "Ana", NOW)
    for heading in (
        "Products and pricing",
        "Who they sell to",
        "Recent changes",
        "How we position against them",
        "Objections and answers",
    ):
        assert f"## {heading}\n\nNothing found on the pages opened.\n" in text
    assert "## Overview\n\nNothing found" not in text


def test_file_names_come_from_the_account_and_date() -> None:
    assert export_name("battlecard", "Rival.Example", NOW, "md") == (
        "battlecard-rival.example-2026-12-14.md"
    )
    assert export_name("launch-kit", '../"x y"', NOW, "pptx") == (
        "launch-kit-x-y-2026-12-14.pptx"
    )


def test_the_deck_has_the_slides_and_a_sources_slide() -> None:
    bullet = Paragraph(text="Six roles", claim_ids=["c1"])
    kit = LaunchKit(
        id="k",
        account_id="rival.example",
        email=LaunchEmail(subject="s", body="b", claim_ids=["c1"]),
        one_pager=OnePager(title="t", paragraphs=[bullet]),
        slides=[Slide(title=f"Slide {n}", bullets=[bullet]) for n in range(5)],
    )
    deck = Presentation(io.BytesIO(launch_kit_pptx(kit, BRIEF)))
    assert [s.shapes.title.text for s in deck.slides][-1] == "Sources"
    assert len(deck.slides) == 6
    sources = deck.slides[-1].placeholders[1].text_frame.text
    assert sources == "Pricing [beta]: https://rival.example/pricing"
