# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""The pipeline digest: figures computed from deal exports, and the checks
on the summary the Analyst writes about them (ADR 0010).

The figures are computed here, in code, and each records the deals that make
it. The model only writes the summary, from the figures and at most 10 deals
per figure; **Figures traced** fails when the summary has a number that is
neither a figure nor a value of a deal the model was given.
"""

import re
from collections.abc import Iterable
from datetime import date, datetime, timedelta
from decimal import Decimal, InvalidOperation
from enum import StrEnum

from pydantic import BaseModel, Field

from .deals import Deal, StageMark
from .evidence import Provenance
from .outreach import CheckResult, SendPolicy

MAX_SUMMARY_WORDS = 200
MODEL_DEALS_PER_FIGURE = 10
CLOSING_DAYS = 30
MAX_LISTED_NUMBERS = 10


class FigureName(StrEnum):
    OPEN = "open"
    OPEN_IN_STAGE = "open_in_stage"
    CLOSING_30_DAYS = "closing_30_days"
    PAST_CLOSE_DATE = "past_close_date"
    NEW = "new"
    GONE = "gone"
    WON = "won"
    LOST = "lost"
    STAGE_CHANGED = "stage_changed"
    CLOSE_DATE_LATER = "close_date_later"
    AMOUNT_CHANGED = "amount_changed"


# Changes are counted only: a sum of the deals' current amounts says nothing
# about the change. Their deals carry the old and new values.
CHANGE_FIGURES = frozenset(
    {FigureName.STAGE_CHANGED, FigureName.CLOSE_DATE_LATER, FigureName.AMOUNT_CHANGED}
)


_LABELS = {
    FigureName.OPEN: "Open deals",
    FigureName.OPEN_IN_STAGE: "Open in {stage}",
    FigureName.CLOSING_30_DAYS: f"Closing in the next {CLOSING_DAYS} days",
    FigureName.PAST_CLOSE_DATE: "Past close date",
    FigureName.NEW: "New deals",
    FigureName.GONE: "No longer in the export",
    FigureName.WON: "Won",
    FigureName.LOST: "Lost",
    FigureName.STAGE_CHANGED: "Stage changed",
    FigureName.CLOSE_DATE_LATER: "Close date moved later",
    FigureName.AMOUNT_CHANGED: "Amount changed",
}


class DealBefore(BaseModel):
    """A changed deal's values in the previous export."""

    pipeline: str
    stage: str
    amount: Decimal | None = None
    close_date: date | None = None


class FigureDeal(Deal):
    before: DealBefore | None = None


class _FigureHead(BaseModel):
    name: FigureName
    pipeline: str | None = Field(
        default=None, description="None for all pipelines together."
    )
    stage: str | None = Field(default=None, description="Set for open_in_stage.")
    count: int
    amount: Decimal = Field(description="The sum of the deals' known amounts.")

    @property
    def label(self) -> str:
        return _LABELS[self.name].format(stage=self.stage or "")


class Figure(_FigureHead):
    """A computed figure with every deal that makes it."""

    deals: list[FigureDeal]


class DigestFigure(_FigureHead):
    """A figure as the digest keeps it: the host stores every deal apart,
    and ``top_deals`` are the ones sent to the model."""

    top_deals: list[FigureDeal] = Field(
        description=f"At most {MODEL_DEALS_PER_FIGURE}: the largest amounts "
        "first, missing amounts last, then by deal ID."
    )


class ExportRef(BaseModel):
    id: str
    name: str
    source: str
    loaded_at: datetime
    currency: str | None = None


class PipelineDigest(BaseModel):
    """Figures from one export compared with the one before it, and the
    Analyst's summary. Stored whole with the run, so deleting an export
    changes no digest."""

    id: str = ""
    export: ExportRef
    previous: ExportRef | None = None
    figures: list[DigestFigure]
    missing_amount: int = 0
    missing_close_date: int = 0
    summary: str = ""
    produced_by: Provenance | None = None


class DigestSummary(BaseModel):
    summary: str = Field(
        description=f"At most {MAX_SUMMARY_WORDS} words about the figures."
    )


def _mark(deal: Deal, marks: dict[tuple[str, str], StageMark]) -> StageMark:
    if deal.stage_mark is not None:
        return deal.stage_mark
    return marks.get((deal.pipeline, deal.stage), StageMark.OPEN)


def _figure(
    name: FigureName,
    deals: list[FigureDeal],
    pipeline: str | None,
    stage: str | None = None,
) -> Figure:
    return Figure(
        name=name,
        pipeline=pipeline,
        stage=stage,
        count=len(deals),
        amount=sum(
            (deal.amount for deal in deals if deal.amount is not None), Decimal(0)
        ),
        deals=deals,
    )


def _plain(deal: Deal, before: Deal | None = None) -> FigureDeal:
    return FigureDeal(
        **deal.model_dump(),
        before=DealBefore(
            pipeline=before.pipeline,
            stage=before.stage,
            amount=before.amount,
            close_date=before.close_date,
        )
        if before is not None
        else None,
    )


def _scope_figures(
    current: list[Deal],
    previous: list[Deal] | None,
    marks: dict[tuple[str, str], StageMark],
    as_of: date,
    pipeline: str | None,
) -> list[Figure]:
    def here(deal: Deal) -> bool:
        return pipeline is None or deal.pipeline == pipeline

    now = [deal for deal in current if here(deal)]
    open_now = [deal for deal in now if _mark(deal, marks) is StageMark.OPEN]
    figures = [_figure(FigureName.OPEN, [_plain(d) for d in open_now], pipeline)]
    stages = list(dict.fromkeys(deal.stage for deal in open_now))
    for stage in stages:
        figures.append(
            _figure(
                FigureName.OPEN_IN_STAGE,
                [_plain(d) for d in open_now if d.stage == stage],
                pipeline,
                stage,
            )
        )
    horizon = as_of + timedelta(days=CLOSING_DAYS)
    figures.append(
        _figure(
            FigureName.CLOSING_30_DAYS,
            [
                _plain(d)
                for d in open_now
                if d.close_date is not None and as_of <= d.close_date <= horizon
            ],
            pipeline,
        )
    )
    figures.append(
        _figure(
            FigureName.PAST_CLOSE_DATE,
            [
                _plain(d)
                for d in open_now
                if d.close_date is not None and d.close_date < as_of
            ],
            pipeline,
        )
    )
    if previous is None:
        return figures

    before = {deal.deal_id: deal for deal in previous}
    current_ids = {deal.deal_id for deal in current}
    new = [_plain(d) for d in now if d.deal_id not in before]
    gone = [
        _plain(d)
        for d in previous
        if d.deal_id not in current_ids and (pipeline is None or d.pipeline == pipeline)
    ]

    def closed_since(mark: StageMark) -> list[FigureDeal]:
        return [
            _plain(d, before.get(d.deal_id))
            for d in now
            if _mark(d, marks) is mark
            and (
                d.deal_id not in before
                or _mark(before[d.deal_id], marks) is StageMark.OPEN
            )
        ]

    paired = [(d, before[d.deal_id]) for d in now if d.deal_id in before]
    stage_changed = [
        _plain(d, b)
        for d, b in paired
        if (d.pipeline, d.stage) != (b.pipeline, b.stage)
    ]
    later = [
        _plain(d, b)
        for d, b in paired
        if _mark(d, marks) is StageMark.OPEN
        and d.close_date is not None
        and b.close_date is not None
        and d.close_date > b.close_date
    ]
    amount_changed = [_plain(d, b) for d, b in paired if d.amount != b.amount]
    figures += [
        _figure(FigureName.NEW, new, pipeline),
        _figure(FigureName.GONE, gone, pipeline),
        _figure(FigureName.WON, closed_since(StageMark.WON), pipeline),
        _figure(FigureName.LOST, closed_since(StageMark.LOST), pipeline),
        _figure(FigureName.STAGE_CHANGED, stage_changed, pipeline),
        _figure(FigureName.CLOSE_DATE_LATER, later, pipeline),
        _figure(FigureName.AMOUNT_CHANGED, amount_changed, pipeline),
    ]
    return figures


def compute_figures(
    current: list[Deal],
    previous: list[Deal] | None,
    marks: dict[tuple[str, str], StageMark],
    as_of: datetime,
) -> list[Figure]:
    """Every figure for all pipelines together, then for each pipeline when
    the export has more than one, in the order pipelines first appear.

    ``marks`` gives a CSV stage's mark by ``(pipeline, stage)``; a deal's own
    ``stage_mark`` (from HubSpot) wins, and anything unmarked is open. With
    ``previous`` None, only the figures that need one export are computed.
    ``as_of`` is when the export was loaded."""
    day = as_of.date()
    figures = _scope_figures(current, previous, marks, day, None)
    pipelines = list(dict.fromkeys(deal.pipeline for deal in current))
    if previous is not None:
        for deal in previous:
            if deal.pipeline not in pipelines:
                pipelines.append(deal.pipeline)
    if len(pipelines) > 1:
        for pipeline in pipelines:
            figures += _scope_figures(current, previous, marks, day, pipeline)
    return figures


def _amount_key(deal: FigureDeal) -> tuple[int, Decimal, str]:
    if deal.amount is None:
        return (1, Decimal(0), deal.deal_id)
    return (0, -deal.amount, deal.deal_id)


def top_deals(deals: list[FigureDeal]) -> list[FigureDeal]:
    """The deals sent to the model for a figure: the 10 with the largest
    amounts (missing amounts last), then by deal ID."""
    return sorted(deals, key=_amount_key)[:MODEL_DEALS_PER_FIGURE]


def build_digest(
    export: ExportRef,
    previous: ExportRef | None,
    figures: list[Figure],
    *,
    missing_amount: int,
    missing_close_date: int,
) -> PipelineDigest:
    """The digest, without a summary, for computed ``figures``; each keeps
    its top deals, and the host stores every deal apart."""
    return PipelineDigest(
        export=export,
        previous=previous,
        figures=[
            DigestFigure(
                **figure.model_dump(exclude={"deals"}),
                top_deals=top_deals(figure.deals),
            )
            for figure in figures
        ],
        missing_amount=missing_amount,
        missing_close_date=missing_close_date,
    )


_MODEL_LABELS = {
    **_LABELS,
    FigureName.WON: "Won since the previous export",
    FigureName.LOST: "Lost since the previous export",
}


def _model_deal(deal: FigureDeal) -> str:
    parts = [deal.stage]
    parts.append(f"amount {deal.amount}" if deal.amount is not None else "no amount")
    parts.append(
        f"close date {deal.close_date.isoformat()}"
        if deal.close_date is not None
        else "no close date"
    )
    text = f"{deal.deal_id} {deal.name} ({', '.join(parts)})"
    before = deal.before
    if before is None:
        return text
    was = []
    if before.pipeline != deal.pipeline:
        was.append(f"pipeline {before.pipeline}")
    if before.stage != deal.stage:
        was.append(f"stage {before.stage}")
    if before.amount != deal.amount:
        was.append(
            f"amount {before.amount}" if before.amount is not None else "no amount"
        )
    if before.close_date != deal.close_date:
        was.append(
            f"close date {before.close_date.isoformat()}"
            if before.close_date is not None
            else "no close date"
        )
    return f"{text}, was {', '.join(was)}" if was else text


def model_text(digest: PipelineDigest) -> str:
    """The figures as the model reads them: one block per scope, all
    pipelines first, each figure on its own line with its model deals."""
    blocks: list[str] = []
    scope: object = object()
    for figure in digest.figures:
        if figure.pipeline != scope:
            scope = figure.pipeline
            title = (
                "All pipelines together"
                if figure.pipeline is None
                else f"Pipeline {figure.pipeline or '(none)'}"
            )
            blocks.append(f"\n{title}:")
        label = _MODEL_LABELS[figure.name].format(stage=figure.stage or "")
        deals = "deal" if figure.count == 1 else "deals"
        line = f"- {label}: {figure.count} {deals}"
        if figure.count and figure.name not in CHANGE_FIGURES:
            line += f", amount {figure.amount}"
        if figure.top_deals:
            line += ". " + "; ".join(_model_deal(d) for d in figure.top_deals)
        blocks.append(line)
    return "\n".join(blocks).strip()


_NUMBER = re.compile(r"\d+(?:[.,]\d+)*")


def _value(text: str) -> Decimal | None:
    try:
        return Decimal(text.replace(",", ""))
    except InvalidOperation:
        return None


def _date_numbers(value: date | None) -> Iterable[Decimal]:
    if value is None:
        return ()
    return (Decimal(value.year), Decimal(value.month), Decimal(value.day))


def allowed_numbers(
    digest: PipelineDigest,
) -> tuple[set[Decimal], list[str], set[str]]:
    """The values a summary may state, and the deal names and IDs a number
    may come from: within a name, or a whole ID."""
    values: set[Decimal] = {Decimal(CLOSING_DAYS)}
    texts: list[str] = []
    ids: set[str] = set()
    for ref in (digest.export, digest.previous):
        if ref is not None:
            values.update(_date_numbers(ref.loaded_at.date()))
    for figure in digest.figures:
        values.add(Decimal(figure.count))
        if figure.name not in CHANGE_FIGURES:
            values.add(figure.amount)
        for deal in figure.top_deals:
            texts.append(deal.name)
            ids.add(deal.deal_id)
            if deal.amount is not None:
                values.add(deal.amount)
            values.update(_date_numbers(deal.close_date))
            if deal.before is not None:
                if deal.before.amount is not None:
                    values.add(deal.before.amount)
                values.update(_date_numbers(deal.before.close_date))
    return values, texts, ids


def _within(token: str, text: str) -> bool:
    """``token`` is in ``text`` with no digit right before or after it."""
    return re.search(rf"(?<!\d){re.escape(token)}(?!\d)", text) is not None


def untraced_numbers(summary: str, digest: PipelineDigest) -> list[str]:
    """The numbers in ``summary``, in order and once each, that are neither
    a figure nor a value of a deal the model was given."""
    values, texts, ids = allowed_numbers(digest)
    found: list[str] = []
    for match in _NUMBER.finditer(summary):
        token = match.group()
        value = _value(token)
        if value is not None and value in values:
            continue
        if token in ids or any(_within(token, text) for text in texts):
            continue
        if token not in found:
            found.append(token)
    return found


def check_digest(digest: PipelineDigest, policy: SendPolicy) -> list[CheckResult]:
    """Figures traced, No banned phrases and Length for the digest's
    summary."""
    untraced = untraced_numbers(digest.summary, digest)
    if untraced:
        shown = ", ".join(untraced[:MAX_LISTED_NUMBERS])
        more = len(untraced) - MAX_LISTED_NUMBERS
        detail = f"not a figure or a deal value: {shown}" + (
            f", and {more} more" if more > 0 else ""
        )
    else:
        detail = "every number traced"
    text = digest.summary.lower()
    banned = [p for p in policy.banned_phrases if p.lower() in text]
    words = len(digest.summary.split())
    problems = []
    if not words:
        problems.append("the summary is empty")
    elif words > MAX_SUMMARY_WORDS:
        problems.append(f"the summary has {words} words; at most {MAX_SUMMARY_WORDS}")
    return [
        CheckResult(name="figures_traced", passed=not untraced, detail=detail),
        CheckResult(
            name="no_banned_phrases",
            passed=not banned,
            detail=f"found: {', '.join(banned)}" if banned else "0 matches",
        ),
        CheckResult(
            name="length",
            passed=not problems,
            detail="; ".join(problems) if problems else f"{words} words",
        ),
    ]


def _money(amount: Decimal | None, currency: str | None) -> str:
    if amount is None:
        return ""
    text = f"{amount:,}"
    return f"{currency} {text}" if currency else text


def digest_markdown(
    digest: PipelineDigest, summary: str, deals: list[list[FigureDeal]]
) -> str:
    """The digest as Markdown: the summary, each scope's figures, and each
    figure's deals (``deals``, in figure order) by deal ID and name."""
    currency = digest.export.currency
    lines = [f"# Pipeline digest: {digest.export.name}", ""]
    loaded = digest.export.loaded_at.date().isoformat()
    if digest.previous is not None:
        lines.append(
            f"{digest.export.name} ({loaded}) compared with "
            f"{digest.previous.name} "
            f"({digest.previous.loaded_at.date().isoformat()})."
        )
    else:
        lines.append(
            f"{digest.export.name} ({loaded}). No earlier export to compare with."
        )
    lines += ["", summary.strip(), ""]
    if digest.missing_amount:
        lines.append(f"Deals with no amount: {digest.missing_amount}.")
    if digest.missing_close_date:
        lines.append(f"Deals with no close date: {digest.missing_close_date}.")
    scopes = list(dict.fromkeys(f.pipeline for f in digest.figures))
    for scope in scopes:
        lines += [
            "",
            f"## {scope if scope is not None else 'All pipelines'}",
            "",
            "| Figure | Deals | Amount |",
            "| --- | ---: | ---: |",
        ]
        for figure in digest.figures:
            if figure.pipeline == scope:
                amount = (
                    ""
                    if figure.name in CHANGE_FIGURES
                    else _money(figure.amount, currency)
                )
                lines.append(f"| {figure.label} | {figure.count} | {amount} |")
    lines += ["", "## Deals behind each figure"]
    for figure, figure_deals in zip(digest.figures, deals, strict=True):
        if not figure_deals:
            continue
        scope = figure.pipeline if figure.pipeline is not None else "All pipelines"
        lines += ["", f"### {figure.label} ({scope})", ""]
        lines += [f"- {deal.deal_id}: {deal.name}" for deal in figure_deals]
    return "\n".join(lines).rstrip() + "\n"
