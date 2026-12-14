# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Outputs other than a single draft: an outbound sequence, a competitive
battlecard and a launch kit, with the checks a reviewer sees for each.

Every statement in them names the brief's claims it relies on; the checks
fail when a named claim is missing or has no source. Like ``check_draft``,
the checks are pure functions of the output, the brief and the send policy.
"""

from collections.abc import Iterable

from pydantic import BaseModel, Field, computed_field

from .accounts import Contact
from .evidence import Provenance, ResearchBrief, normalize_quote_text
from .outreach import _MERGE_FIELD, CheckResult, Draft, SendPolicy, check_draft

SEQUENCE_DAYS = (1, 4, 8)
MAX_BATTLECARD_POINTS = 3
MAX_POINT_WORDS = 60
MAX_ONE_PAGER_WORDS = 400
MIN_SLIDES = 5
MAX_SLIDES = 8
MAX_SLIDE_BULLETS = 4
MAX_BULLET_WORDS = 15


def _words(text: str) -> int:
    return len(text.split())


def _claim_problems(
    claim_ids: list[str], brief: ResearchBrief, where: str
) -> list[str]:
    if not claim_ids:
        return [f"{where} relies on no researched claim"]
    problems = []
    for claim_id in claim_ids:
        claim = brief.claim(claim_id)
        if claim is None:
            problems.append(f"{where}: {claim_id} is not in the research brief")
        elif not claim.is_supported:
            problems.append(f"{where}: {claim_id} has no source")
    return problems


def _claims_result(problems: list[str], part: str | None = None) -> CheckResult:
    return CheckResult(
        name="claims_cited",
        passed=not problems,
        detail="; ".join(problems) if problems else "every statement cited",
        part=part,
    )


def _banned_result(
    texts: Iterable[str], policy: SendPolicy, part: str | None = None
) -> CheckResult:
    text = "\n".join(texts).lower()
    found = [phrase for phrase in policy.banned_phrases if phrase.lower() in text]
    return CheckResult(
        name="no_banned_phrases",
        passed=not found,
        detail=f"found: {', '.join(found)}" if found else "0 matches",
        part=part,
    )


def _length_result(
    problems: list[str], detail: str, part: str | None = None
) -> CheckResult:
    return CheckResult(
        name="length",
        passed=not problems,
        detail="; ".join(problems) if problems else detail,
        part=part,
    )


# --- Outbound sequence -------------------------------------------------------


class SequenceEmail(Draft):
    day: int = Field(description="The day the email is meant for: 1, 4 or 8.")


class Sequence(BaseModel):
    """Three emails to one contact, reviewed and decided together."""

    id: str
    account_id: str
    contact_id: str
    emails: list[SequenceEmail] = Field(min_length=1)
    produced_by: Provenance | None = None


class SequenceEmailAnswer(BaseModel):
    subject: str | None = None
    body: str = Field(min_length=1)
    claim_ids: list[str] = Field(default_factory=list)


class SequenceAnswer(BaseModel):
    """What the model writes; the runner adds ids, days and provenance."""

    emails: list[SequenceEmailAnswer] = Field(
        min_length=len(SEQUENCE_DAYS), max_length=len(SEQUENCE_DAYS)
    )


def check_sequence(
    sequence: Sequence,
    brief: ResearchBrief,
    contact: Contact,
    policy: SendPolicy,
) -> list[CheckResult]:
    """The five draft checks on every email, then **Adds a claim** on every
    email after the first: it fails when the email uses no claim an earlier
    email didn't."""
    results: list[CheckResult] = []
    used: set[str] = set()
    for index, email in enumerate(sequence.emails):
        part = f"day_{email.day}"
        results.extend(
            check.model_copy(update={"part": part})
            for check in check_draft(email, brief, contact, policy)
        )
        new = [claim_id for claim_id in email.claim_ids if claim_id not in used]
        if index:
            results.append(
                CheckResult(
                    name="adds_a_claim",
                    passed=bool(new),
                    detail=(
                        f"adds {', '.join(new)}"
                        if new
                        else "uses no claim the earlier emails didn't"
                    ),
                    part=part,
                )
            )
        used.update(email.claim_ids)
    return results


# --- Competitive battlecard --------------------------------------------------


class PositioningPoint(BaseModel):
    text: str = Field(min_length=1)
    claim_ids: list[str] = Field(default_factory=list)
    offer_quote: str = Field(
        default="", description="Text copied word for word from the Offer."
    )


class Objection(BaseModel):
    objection: str = Field(min_length=1)
    answer: str = Field(min_length=1)
    claim_ids: list[str] = Field(default_factory=list)
    offer_quote: str = Field(
        default="", description="Text copied word for word from the Offer."
    )


class BattlecardAnswer(BaseModel):
    """What the model writes. The first three sections are claim ids from the
    brief, so they hold only checked claims; Recent changes is the brief's
    signals and is not the model's choice."""

    overview: list[str] = Field(default_factory=list)
    products_and_pricing: list[str] = Field(default_factory=list)
    who_they_sell_to: list[str] = Field(default_factory=list)
    positioning: list[PositioningPoint] = Field(default_factory=list)
    objections: list[Objection] = Field(default_factory=list)


class Battlecard(BattlecardAnswer):
    id: str
    account_id: str
    offer: str = Field(
        default="",
        description="The Space's Offer when the battlecard was written; its "
        "quotes are checked against this copy.",
    )
    produced_by: Provenance | None = None

    @computed_field  # type: ignore[prop-decorator]
    @property
    def positioning_in_offer(self) -> list[bool]:
        """Whether each positioning point's quote is in the stored Offer, so
        the app labels only real Offer text as coming from Space settings."""
        return [quote_in_offer(p.offer_quote, self.offer) for p in self.positioning]

    @computed_field  # type: ignore[prop-decorator]
    @property
    def objections_in_offer(self) -> list[bool]:
        return [quote_in_offer(o.offer_quote, self.offer) for o in self.objections]


def quote_in_offer(quote: str, offer: str) -> bool:
    wanted = normalize_quote_text(quote)
    return bool(wanted) and wanted in normalize_quote_text(offer)


def _offer_problem(quote: str, offer: str, where: str) -> str | None:
    if not normalize_quote_text(quote):
        return f"{where} quotes nothing from the Offer"
    if not quote_in_offer(quote, offer):
        return f"{where} quotes text that isn't in the Offer"
    return None


def check_battlecard(
    card: Battlecard, brief: ResearchBrief, policy: SendPolicy
) -> list[CheckResult]:
    if card.account_id != brief.account_id:
        raise ValueError("battlecard and research brief belong to different accounts")
    claims: list[str] = []
    sections = {
        "Overview": card.overview,
        "Products and pricing": card.products_and_pricing,
        "Who they sell to": card.who_they_sell_to,
    }
    for name, ids in sections.items():
        for claim_id in ids:
            claims.extend(_claim_problems([claim_id], brief, name))
    if not any(sections.values()) and not card.positioning and not card.objections:
        claims.append("the battlecard relies on no researched claim")
    points: list[tuple[str, list[str], str, str]] = [
        (f"positioning point {n}", p.claim_ids, p.offer_quote, p.text)
        for n, p in enumerate(card.positioning, 1)
    ] + [
        (f"objection {n}", o.claim_ids, o.offer_quote, f"{o.objection} {o.answer}")
        for n, o in enumerate(card.objections, 1)
    ]
    length: list[str] = []
    for label, count in (
        ("positioning points", len(card.positioning)),
        ("objections", len(card.objections)),
    ):
        if count > MAX_BATTLECARD_POINTS:
            length.append(f"{count} {label} (limit {MAX_BATTLECARD_POINTS})")
    for where, ids, quote, text in points:
        claims.extend(_claim_problems(ids, brief, where))
        problem = _offer_problem(quote, card.offer, where)
        if problem:
            claims.append(problem)
        if _words(text) > MAX_POINT_WORDS:
            length.append(f"{where}: {_words(text)} words (limit {MAX_POINT_WORDS})")
    return [
        _claims_result(claims),
        _banned_result((text for *_, text in points), policy),
        _length_result(
            length,
            f"{len(points)} points, each at most {MAX_POINT_WORDS} words",
        ),
    ]


# --- Launch kit ----------------------------------------------------------------


class LaunchEmail(BaseModel):
    subject: str = Field(min_length=1)
    body: str = Field(min_length=1)
    claim_ids: list[str] = Field(default_factory=list)


class Paragraph(BaseModel):
    text: str = Field(min_length=1)
    claim_ids: list[str] = Field(default_factory=list)


class OnePager(BaseModel):
    title: str = Field(min_length=1)
    paragraphs: list[Paragraph] = Field(min_length=1)


class Slide(BaseModel):
    title: str = Field(min_length=1)
    bullets: list[Paragraph] = Field(default_factory=list)


class Slides(BaseModel):
    slides: list[Slide] = Field(min_length=1)


class LaunchKit(BaseModel):
    id: str
    account_id: str
    email: LaunchEmail
    one_pager: OnePager
    slides: list[Slide]
    produced_by: Provenance | None = None


def _merge_result(texts: Iterable[str], part: str) -> CheckResult:
    unfilled = [m for text in texts for m in _MERGE_FIELD.findall(text)]
    return CheckResult(
        name="merge_fields_filled",
        passed=not unfilled,
        detail=f"unfilled: {', '.join(unfilled)}" if unfilled else "all filled",
        part=part,
    )


def check_launch_kit(
    kit: LaunchKit, brief: ResearchBrief, policy: SendPolicy
) -> list[CheckResult]:
    """Claims cited, No banned phrases, Merge fields filled and Length for
    each of the three pieces, in the order they are shown."""
    if kit.account_id != brief.account_id:
        raise ValueError("launch kit and research brief belong to different accounts")
    email_words = _words(kit.email.body)
    pager_words = sum(_words(p.text) for p in kit.one_pager.paragraphs)
    slide_length: list[str] = []
    if not MIN_SLIDES <= len(kit.slides) <= MAX_SLIDES:
        slide_length.append(
            f"{len(kit.slides)} slides ({MIN_SLIDES} to {MAX_SLIDES} allowed)"
        )
    slide_claims: list[str] = []
    for n, slide in enumerate(kit.slides, 1):
        if len(slide.bullets) > MAX_SLIDE_BULLETS:
            slide_length.append(
                f"slide {n}: {len(slide.bullets)} bullets (limit {MAX_SLIDE_BULLETS})"
            )
        if not slide.bullets:
            slide_claims.append(f"slide {n} has no bullet, so it cites no claim")
        for m, bullet in enumerate(slide.bullets, 1):
            where = f"slide {n}, bullet {m}"
            slide_claims.extend(_claim_problems(bullet.claim_ids, brief, where))
            if _words(bullet.text) > MAX_BULLET_WORDS:
                slide_length.append(
                    f"{where}: {_words(bullet.text)} words (limit {MAX_BULLET_WORDS})"
                )
    pager_claims = [
        problem
        for n, paragraph in enumerate(kit.one_pager.paragraphs, 1)
        for problem in _claim_problems(paragraph.claim_ids, brief, f"paragraph {n}")
    ]
    email_texts = (kit.email.subject, kit.email.body)
    pager_texts = [kit.one_pager.title, *(p.text for p in kit.one_pager.paragraphs)]
    slide_texts = [
        text for s in kit.slides for text in (s.title, *(b.text for b in s.bullets))
    ]
    return [
        _claims_result(
            _claim_problems(kit.email.claim_ids, brief, "the email"), "email"
        ),
        _banned_result(email_texts, policy, "email"),
        _merge_result(email_texts, "email"),
        _length_result(
            [f"{email_words} words (limit {policy.max_words})"]
            if email_words > policy.max_words
            else [],
            f"{email_words} words (limit {policy.max_words})",
            "email",
        ),
        _claims_result(pager_claims, "one_pager"),
        _banned_result(pager_texts, policy, "one_pager"),
        _merge_result(pager_texts, "one_pager"),
        _length_result(
            [f"{pager_words} words (limit {MAX_ONE_PAGER_WORDS})"]
            if pager_words > MAX_ONE_PAGER_WORDS
            else [],
            f"{pager_words} words (limit {MAX_ONE_PAGER_WORDS})",
            "one_pager",
        ),
        _claims_result(slide_claims, "slides"),
        _banned_result(slide_texts, policy, "slides"),
        _merge_result(slide_texts, "slides"),
        _length_result(slide_length, f"{len(kit.slides)} slides", "slides"),
    ]
