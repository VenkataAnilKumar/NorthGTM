# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""The pipeline digest: figures against a hand-checked pair of exports,
Figures traced, the Analyst's run, editing and the Markdown export."""

from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path

import pytest

from northgtm_engine import ScriptedRunner
from northgtm_gtm import (
    ActionKind,
    DigestEdit,
    EditError,
    PlaybookConfigError,
    RunStatus,
    SendPolicy,
    apply_edit,
    is_digest,
    load_playbook,
    run_digest,
)
from northgtm_gtm.deals import Deal, StageMark
from northgtm_gtm.digest import (
    ExportRef,
    FigureName,
    PipelineDigest,
    build_digest,
    check_digest,
    compute_figures,
    digest_markdown,
    model_text,
    top_deals,
    untraced_numbers,
)
from northgtm_gtm.runner import DIGEST_PROMPT_VERSION

PLAYBOOKS = Path(__file__).resolve().parents[3] / "content" / "playbooks"
DIGEST = load_playbook(PLAYBOOKS / "pipeline-digest.yaml")
BEFORE_AT = datetime(2026, 12, 10, 9, 0, tzinfo=UTC)
NOW_AT = datetime(2026, 12, 17, 9, 0, tzinfo=UTC)
MARKS = {
    ("Sales", "Closed won"): StageMark.WON,
    ("Renewals", "Closed lost"): StageMark.LOST,
}


def deal(deal_id, name, pipeline, stage, amount, close, row=None):
    return Deal(
        row=row,
        deal_id=deal_id,
        name=name,
        pipeline=pipeline,
        stage=stage,
        amount=Decimal(amount) if amount is not None else None,
        close_date=date.fromisoformat(close) if close else None,
    )


PREVIOUS = [
    deal("A", "Alpha", "Sales", "Proposal", "1000", "2026-12-20"),
    deal("B", "Beta", "Sales", "Negotiation", "2000", "2026-12-15"),
    deal("C", "Q4 Expansion", "Sales", "Proposal", "500", "2026-12-05"),
    deal("D", "Delta", "Sales", "Discovery", "300", "2027-01-30"),
    deal("E", "Echo", "Renewals", "Renewal due", "700", "2026-12-31"),
]
CURRENT = [
    deal("A", "Alpha", "Sales", "Negotiation", "1000", "2026-12-20", 2),
    deal("B", "Beta", "Sales", "Closed won", "2000", "2026-12-15", 3),
    deal("C", "Q4 Expansion", "Sales", "Proposal", "800", "2027-01-10", 4),
    deal("E", "Echo", "Renewals", "Closed lost", "700", "2026-12-31", 5),
    deal("F", "Foxtrot", "Sales", "Discovery", None, "2026-12-01", 6),
    deal("G", "Golf", "Renewals", "Renewal due", "400", None, 7),
]


def table(figures):
    return [
        (f.pipeline, f.name, f.stage, f.count, f.amount, [d.deal_id for d in f.deals])
        for f in figures
    ]


def test_every_figure_against_a_hand_checked_pair_of_exports():
    figures = compute_figures(CURRENT, PREVIOUS, MARKS, NOW_AT)
    d = Decimal
    expected_all = [
        (None, FigureName.OPEN, None, 4, d(2200), ["A", "C", "F", "G"]),
        (None, FigureName.OPEN_IN_STAGE, "Negotiation", 1, d(1000), ["A"]),
        (None, FigureName.OPEN_IN_STAGE, "Proposal", 1, d(800), ["C"]),
        (None, FigureName.OPEN_IN_STAGE, "Discovery", 1, d(0), ["F"]),
        (None, FigureName.OPEN_IN_STAGE, "Renewal due", 1, d(400), ["G"]),
        (None, FigureName.CLOSING_30_DAYS, None, 2, d(1800), ["A", "C"]),
        (None, FigureName.PAST_CLOSE_DATE, None, 1, d(0), ["F"]),
        (None, FigureName.NEW, None, 2, d(400), ["F", "G"]),
        (None, FigureName.GONE, None, 1, d(300), ["D"]),
        (None, FigureName.WON, None, 1, d(2000), ["B"]),
        (None, FigureName.LOST, None, 1, d(700), ["E"]),
        (None, FigureName.STAGE_CHANGED, None, 3, d(3700), ["A", "B", "E"]),
        (None, FigureName.CLOSE_DATE_LATER, None, 1, d(800), ["C"]),
        (None, FigureName.AMOUNT_CHANGED, None, 1, d(800), ["C"]),
    ]
    expected_sales = [
        ("Sales", FigureName.OPEN, None, 3, d(1800), ["A", "C", "F"]),
        ("Sales", FigureName.OPEN_IN_STAGE, "Negotiation", 1, d(1000), ["A"]),
        ("Sales", FigureName.OPEN_IN_STAGE, "Proposal", 1, d(800), ["C"]),
        ("Sales", FigureName.OPEN_IN_STAGE, "Discovery", 1, d(0), ["F"]),
        ("Sales", FigureName.CLOSING_30_DAYS, None, 2, d(1800), ["A", "C"]),
        ("Sales", FigureName.PAST_CLOSE_DATE, None, 1, d(0), ["F"]),
        ("Sales", FigureName.NEW, None, 1, d(0), ["F"]),
        ("Sales", FigureName.GONE, None, 1, d(300), ["D"]),
        ("Sales", FigureName.WON, None, 1, d(2000), ["B"]),
        ("Sales", FigureName.LOST, None, 0, d(0), []),
        ("Sales", FigureName.STAGE_CHANGED, None, 2, d(3000), ["A", "B"]),
        ("Sales", FigureName.CLOSE_DATE_LATER, None, 1, d(800), ["C"]),
        ("Sales", FigureName.AMOUNT_CHANGED, None, 1, d(800), ["C"]),
    ]
    expected_renewals = [
        ("Renewals", FigureName.OPEN, None, 1, d(400), ["G"]),
        ("Renewals", FigureName.OPEN_IN_STAGE, "Renewal due", 1, d(400), ["G"]),
        ("Renewals", FigureName.CLOSING_30_DAYS, None, 0, d(0), []),
        ("Renewals", FigureName.PAST_CLOSE_DATE, None, 0, d(0), []),
        ("Renewals", FigureName.NEW, None, 1, d(400), ["G"]),
        ("Renewals", FigureName.GONE, None, 0, d(0), []),
        ("Renewals", FigureName.WON, None, 0, d(0), []),
        ("Renewals", FigureName.LOST, None, 1, d(700), ["E"]),
        ("Renewals", FigureName.STAGE_CHANGED, None, 1, d(700), ["E"]),
        ("Renewals", FigureName.CLOSE_DATE_LATER, None, 0, d(0), []),
        ("Renewals", FigureName.AMOUNT_CHANGED, None, 0, d(0), []),
    ]
    assert table(figures) == expected_all + expected_sales + expected_renewals


def test_a_deal_closing_on_the_export_day_is_closing_not_past():
    today = [deal("T", "Today", "", "Open", "100", "2026-12-17")]
    figures = {f.name: f for f in compute_figures(today, None, {}, NOW_AT)}
    assert figures[FigureName.CLOSING_30_DAYS].count == 1
    assert figures[FigureName.PAST_CLOSE_DATE].count == 0


def test_a_changed_deal_records_its_values_before():
    figures = compute_figures(CURRENT, PREVIOUS, MARKS, NOW_AT)
    later = next(f for f in figures if f.name is FigureName.CLOSE_DATE_LATER)
    before = later.deals[0].before
    assert (before.stage, before.amount, before.close_date) == (
        "Proposal",
        Decimal(500),
        date(2026, 12, 5),
    )
    assert later.deals[0].row == 4


def test_without_a_previous_export_only_the_one_export_figures_are_computed():
    figures = compute_figures(CURRENT, None, MARKS, NOW_AT)
    names = {f.name for f in figures}
    assert names == {
        FigureName.OPEN,
        FigureName.OPEN_IN_STAGE,
        FigureName.CLOSING_30_DAYS,
        FigureName.PAST_CLOSE_DATE,
    }


def test_one_pipeline_has_no_separate_scope():
    sales = [d for d in CURRENT if d.pipeline == "Sales"]
    figures = compute_figures(sales, None, MARKS, NOW_AT)
    assert {f.pipeline for f in figures} == {None}


def test_a_hubspot_stage_mark_wins_over_the_spaces_marks():
    won = CURRENT[0].model_copy(update={"stage_mark": StageMark.WON})
    figures = compute_figures([won], None, {}, NOW_AT)
    assert figures[0].count == 0


def test_a_deal_already_closed_before_isnt_won_again():
    figures = compute_figures(CURRENT, CURRENT, MARKS, NOW_AT)
    won = next(f for f in figures if f.name is FigureName.WON)
    assert won.count == 0


def digest_for(summary: str = "", previous=PREVIOUS) -> PipelineDigest:
    figures = compute_figures(CURRENT, previous, MARKS, NOW_AT)
    digest = build_digest(
        ExportRef(
            id="x2", name="deals-17.csv", source="csv", loaded_at=NOW_AT, currency="USD"
        ),
        ExportRef(id="x1", name="deals-10.csv", source="csv", loaded_at=BEFORE_AT)
        if previous
        else None,
        figures,
        missing_amount=1,
        missing_close_date=1,
    )
    return digest.model_copy(update={"summary": summary})


def test_model_deals_are_the_largest_ten_then_by_id():
    many = [deal(f"d{n:02}", f"Deal {n}", "", "Open", str(n), None) for n in range(15)]
    many.append(deal("z", "No amount", "", "Open", None, None))
    figures = compute_figures(many, None, {}, NOW_AT)
    chosen = top_deals(figures[0].deals)
    assert [d.deal_id for d in chosen] == [f"d{n:02}" for n in range(14, 4, -1)]


def test_the_model_reads_each_scope_and_figure_with_values_before():
    lines = model_text(digest_for()).split("\n")
    assert lines[0] == "All pipelines together:"
    assert "Pipeline Sales:" in lines and "Pipeline Renewals:" in lines
    won = next(line for line in lines if line.startswith("- Won since"))
    assert won == (
        "- Won since the previous export: 1 deal, amount 2000. B Beta "
        "(Closed won, amount 2000, close date 2026-12-15), was stage Negotiation"
    )
    later = next(line for line in lines if line.startswith("- Close date moved"))
    # Changes are counted only; their deals carry the values.
    assert later.startswith("- Close date moved later: 1 deal. C Q4")
    assert later.endswith(
        "C Q4 Expansion (Proposal, amount 800, close date 2027-01-10), "
        "was amount 500, close date 2026-12-05"
    )
    assert "- Past close date: 1 deal, amount 0. F Foxtrot (Discovery, no amount" in (
        "\n".join(lines)
    )


def test_figures_traced_passes_for_figures_and_deal_values():
    summary = (
        "4 open deals are worth USD 2,200 across the pipeline. Beta was won "
        "for 2,000 and Echo was lost (700). Q4 Expansion moved its close date "
        "from 2026-12-05 to 2027-01-10 and its amount from 500 to 800.00. "
        "2 deals close in the next 30 days."
    )
    assert untraced_numbers(summary, digest_for(summary)) == []


def test_figures_traced_names_numbers_that_arent_figures():
    summary = "Pipeline grew 23% to 1.2M, with 99 deals; 4 are open."
    assert untraced_numbers(summary, digest_for(summary)) == ["23", "1.2", "99"]
    checks = {c.name: c for c in check_digest(digest_for(summary), SendPolicy())}
    assert not checks["figures_traced"].passed
    assert (
        checks["figures_traced"].detail == "not a figure or a deal value: 23, 1.2, 99"
    )


def test_a_sum_over_changed_deals_isnt_a_figure():
    # 3700 is the current amounts of the 3 deals whose stage changed.
    summary = "3 deals changed stage, worth 3700."
    assert untraced_numbers(summary, digest_for(summary)) == ["3700"]


def test_a_number_inside_a_deal_id_or_name_number_doesnt_trace():
    hub = [
        deal("18299731045", "Acme 2027 renewal", "", "Open", "100", None),
        deal("7", "Beta", "", "Open", "200", None),
    ]
    figures = compute_figures(hub, None, {}, NOW_AT)
    digest = build_digest(
        ExportRef(id="h", name="HubSpot", source="hubspot", loaded_at=NOW_AT),
        None,
        figures,
        missing_amount=0,
        missing_close_date=2,
    )

    def untraced(summary):
        return untraced_numbers(summary, digest.model_copy(update={"summary": summary}))

    # 99 and 202 are inside the ID and the name's 2027; neither is a figure.
    assert untraced("99 deals slipped and 202 moved.") == ["99", "202"]
    # A whole ID, and a whole number in a deal's name, trace.
    assert untraced("Deal 18299731045, the Acme 2027 renewal, is open.") == []


def test_figures_traced_lists_at_most_ten_numbers():
    summary = " ".join(str(n) for n in range(901, 915))
    check = check_digest(digest_for(summary), SendPolicy())[0]
    assert check.detail.endswith("910, and 4 more")


def test_a_deal_the_model_wasnt_sent_doesnt_trace():
    digest = digest_for("Delta was 300.")
    unsent = digest.model_copy(
        update={
            "figures": [f.model_copy(update={"top_deals": []}) for f in digest.figures]
        }
    )
    assert untraced_numbers(unsent.summary, unsent) == []  # 300 is a figure
    unsent = unsent.model_copy(update={"summary": "Alpha closes on day 20."})
    assert untraced_numbers(unsent.summary, unsent) == ["20"]
    sent = digest.model_copy(update={"summary": "Alpha closes on day 20."})
    assert untraced_numbers(sent.summary, sent) == []


def test_the_digest_keeps_at_most_ten_deals_per_figure():
    many = [deal(f"d{n:02}", f"Deal {n}", "", "Open", str(n), None) for n in range(15)]
    figures = compute_figures(many, None, {}, NOW_AT)
    digest = build_digest(
        ExportRef(id="x", name="x.csv", source="csv", loaded_at=NOW_AT),
        None,
        figures,
        missing_amount=0,
        missing_close_date=0,
    )
    assert digest.figures[0].count == 15
    assert len(digest.figures[0].top_deals) == 10
    assert "deals" not in digest.figures[0].model_dump()


def test_length_and_banned_phrases():
    long = digest_for("word " * 201)
    checks = {
        c.name: c for c in check_digest(long, SendPolicy(banned_phrases=["word"]))
    }
    assert not checks["length"].passed
    assert checks["length"].detail == "the summary has 201 words; at most 200"
    assert not checks["no_banned_phrases"].passed
    empty = {c.name: c for c in check_digest(digest_for(""), SendPolicy())}
    assert empty["length"].detail == "the summary is empty"


def test_the_digest_playbook_is_one_analyst_step():
    assert is_digest(DIGEST)
    assert DIGEST.steps[0].agent == "analyst"
    assert DIGEST.inputs[0].type == "export"


async def test_the_analyst_writes_the_summary_and_it_goes_to_review():
    runner = ScriptedRunner()
    runner.queue("analyst", {"summary": "4 open deals worth 2,200. Beta was won."})
    run = await run_digest(
        DIGEST, digest_for(), runner, policy=SendPolicy(), now=NOW_AT, run_id="r9"
    )
    assert run.status is RunStatus.COMPLETED
    assert run.digest.id == "r9:pipeline_digest"
    assert run.digest.summary == "4 open deals worth 2,200. Beta was won."
    assert run.review_item.action is ActionKind.USE_CONTENT
    assert run.review_item.subject_id == "r9:pipeline_digest"
    assert all(c.passed for c in run.checks)
    assert (
        run.digest.produced_by.context_versions["digest_prompt"]
        == DIGEST_PROMPT_VERSION
    )
    prompt = runner.calls[0][1]
    assert "compared with 'deals-10.csv'" in prompt
    assert "All pipelines together:\n- Open deals: " in prompt
    assert "Delta" in prompt  # gone deals are sent with their figure


async def test_an_engine_failure_fails_the_run_at_its_step():
    runner = ScriptedRunner()
    run = await run_digest(
        DIGEST, digest_for(), runner, policy=SendPolicy(), now=NOW_AT
    )
    assert run.status is RunStatus.FAILED
    assert run.failed_step == "summary"


async def test_a_research_playbook_isnt_a_digest():
    other = load_playbook(PLAYBOOKS / "account-outreach.yaml")
    assert not is_digest(other)
    with pytest.raises(PlaybookConfigError):
        await run_digest(
            other, digest_for(), ScriptedRunner(), policy=SendPolicy(), now=NOW_AT
        )


async def test_editing_changes_only_the_summary_and_checks_again():
    runner = ScriptedRunner()
    runner.queue("analyst", {"summary": "4 open deals."})
    run = await run_digest(
        DIGEST, digest_for(), runner, policy=SendPolicy(), now=NOW_AT
    )
    edited = apply_edit(
        run, DigestEdit(summary=" 77 deals. "), "Sam", NOW_AT, None, SendPolicy()
    )
    assert edited.edit.digest.summary == "77 deals."
    assert edited.edit.digest.figures == run.digest.figures
    assert run.digest.summary == "4 open deals."
    assert not edited.review_item.checks[0].passed
    assert edited.review_item.revision == 1
    with pytest.raises(EditError):
        apply_edit(run, DigestEdit(summary="  "), "Sam", NOW_AT, None, SendPolicy())


def test_markdown_has_the_summary_figures_and_their_deals():
    deals = [f.deals for f in compute_figures(CURRENT, PREVIOUS, MARKS, NOW_AT)]
    text = digest_markdown(digest_for(), "4 open deals.", deals)
    assert text.startswith("# Pipeline digest: deals-17.csv\n")
    assert "deals-17.csv (2026-12-17) compared with deals-10.csv (2026-12-10)." in text
    assert "| Open deals | 4 | USD 2,200 |" in text
    assert "| Stage changed | 3 |  |" in text
    assert "## Renewals" in text
    assert "### Won (All pipelines)\n\n- B: Beta" in text
    assert "Deals with no amount: 1." in text
    first_deals = [f.deals for f in compute_figures(CURRENT, None, MARKS, NOW_AT)]
    first = digest_markdown(digest_for(previous=None), "x", first_deals)
    assert "No earlier export to compare with." in first
