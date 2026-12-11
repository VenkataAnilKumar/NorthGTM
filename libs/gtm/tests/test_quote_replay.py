# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Replay a Phase 3 brief from qwen2.5 3B against the homepage it cited.

The brief restated the Space's target companies and the persona as facts
about the account. ``posthog-home.txt`` is that homepage's visible text, cut
to the 3,000 characters a local model gets.
"""

from pathlib import Path

import pytest

from northgtm_gtm import ResearchBrief, check_quotes

FIXTURES = Path(__file__).parent / "fixtures"
PAGES = {"https://posthog.com": [(FIXTURES / "posthog-home.txt").read_text()]}


@pytest.fixture
def replayed() -> ResearchBrief:
    return ResearchBrief.model_validate_json(
        (FIXTURES / "posthog-brief-phase-3.json").read_text()
    )


def _with_quotes(brief: ResearchBrief, quotes: dict[str, str]) -> ResearchBrief:
    claims = [c.model_copy(update={"quote": quotes.get(c.id)}) for c in brief.claims]
    return brief.model_copy(update={"claims": claims})


def test_the_phase_3_brief_as_written_keeps_no_claim_or_signal(replayed) -> None:
    result = check_quotes(replayed, PAGES)
    assert all(not c.is_supported for c in result.claims)
    assert result.signals == []
    noted = {u.topic for u in result.unknowns}
    assert {f"claim {c.id}" for c in replayed.claims} <= noted
    assert {f"signal {g.id}" for g in replayed.signals} <= noted


def test_quoting_the_space_settings_does_not_make_a_claim_supported(
    replayed,
) -> None:
    # A model that "quotes" the target companies or persona it was given.
    restated = {
        "b2b_solutions": "B2B software companies with 50 to 500 people",
        "b2_b_b_solutions_segment": "target market segment is B2B software",
        "head_of_engineering_or_vp_engineering_looks_for": (
            "hands-on and involved in the company's CI pipelines"
        ),
    }
    result = check_quotes(_with_quotes(replayed, restated), PAGES)
    assert all(not c.is_supported for c in result.claims)


def test_a_quote_the_homepage_does_contain_keeps_its_claim(replayed) -> None:
    quoted = _with_quotes(
        replayed,
        {"b2b_solutions": "Join 500,000+ teams already shipping with PostHog."},
    )
    result = check_quotes(quoted, PAGES)
    assert [c.id for c in result.claims if c.is_supported] == ["b2b_solutions"]
