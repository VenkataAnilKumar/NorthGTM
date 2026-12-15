# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Files for approved review items: a battlecard as Markdown and a launch
kit's slides as a PowerPoint deck.

Only the approved output goes into a file. Text the model wrote is escaped
in Markdown, and the only links are the brief's opened http(s) sources, so a
claim can't add a link of its own. File names come from the account and the
decision date, never from model text.
"""

import io
import re
from datetime import datetime

from northgtm_gtm import Battlecard, LaunchKit, ResearchBrief, Source
from pptx import Presentation

# Inline Markdown, and a "#" that could start a heading. Addresses get an
# escaped ":" or "." so viewers that link bare URLs leave them as text.
# "@" too: GFM viewers turn a bare email address into a mailto link.
_MARKDOWN_SPECIAL = re.compile(r"([\\`*_\[\]<>|~!#@])")
_BARE_ADDRESS = re.compile(r"(?i)(://|www\.)")
_NAME_UNSAFE = re.compile(r"[^a-z0-9.-]+")
# python-pptx's default template: 0 is the title slide, 1 title and content.
_TITLE_AND_CONTENT = 1


def _escape(text: str) -> str:
    text = _MARKDOWN_SPECIAL.sub(r"\\\1", " ".join(text.split()))
    return _BARE_ADDRESS.sub(
        lambda m: "\\://" if m.group(1) == "://" else m.group(1)[:3] + "\\.",
        text,
    )


def _link_url(source: Source) -> str | None:
    url = source.url or ""
    if not url.startswith(("http://", "https://")) or any(
        ch in url for ch in " <>()"
    ):
        return None
    return url


def export_name(
    kind: str, account_id: str, decided_at: datetime, ext: str
) -> str:
    account = _NAME_UNSAFE.sub("-", account_id.lower()).strip(".-") or "export"
    return f"{kind}-{account}-{decided_at.date().isoformat()}.{ext}"


def _source_links(brief: ResearchBrief, source_ids: list[str]) -> str:
    links = []
    for source in brief.sources:
        url = _link_url(source)
        if source.id in source_ids and url:
            links.append(f"[{_escape(source.title)}](<{url}>)")
    return f" ({', '.join(links)})" if links else ""


def _cited_sources(brief: ResearchBrief, source_ids: set[str]) -> list[Source]:
    return [s for s in brief.sources if s.id in source_ids and _link_url(s)]


NOTHING_FOUND = "Nothing found on the pages opened."


def battlecard_markdown(
    card: Battlecard,
    brief: ResearchBrief,
    reviewer: str,
    decided_at: datetime,
    *,
    edited_by: str | None = None,
    edited_at: datetime | None = None,
) -> str:
    lines = [
        f"# Battlecard: {_escape(card.account_id)}",
        "",
        f"Approved by {_escape(reviewer)} on {decided_at.date().isoformat()}",
    ]
    if edited_by and edited_at:
        lines[-1] += "  "  # Markdown line break before the edit line.
        lines.append(
            f"Edited by {_escape(edited_by)} on {edited_at.date().isoformat()}."
        )
    cited: set[str] = set()

    def claim_lines(ids: list[str]) -> list[str]:
        out = []
        for claim_id in ids:
            claim = brief.claim(claim_id)
            if claim is None or not claim.is_supported:
                continue
            cited.update(claim.source_ids)
            out.append(
                f"- {_escape(claim.text)}{_source_links(brief, claim.source_ids)}"
            )
        return out

    for title, ids in (
        ("Overview", card.overview),
        ("Products and pricing", card.products_and_pricing),
        ("Who they sell to", card.who_they_sell_to),
    ):
        lines += [
            "",
            f"## {title}",
            "",
            *(claim_lines(ids) or [NOTHING_FOUND]),
        ]
    lines += ["", "## Recent changes", ""]
    if not brief.signals:
        lines.append(NOTHING_FOUND)
    for signal in brief.signals:
        cited.update(signal.source_ids)
        date = f"{signal.occurred_on}: " if signal.occurred_on else ""
        lines.append(
            f"- {date}{_escape(signal.summary)}"
            f"{_source_links(brief, signal.source_ids)}"
        )
    if card.offer:
        lines += ["", "## How we position against them", ""]
        if not card.positioning:
            lines.append(NOTHING_FOUND)
        for point in card.positioning:
            lines += [
                f"- {_escape(point.text)}",
                "",
                f"  > {_escape(point.offer_quote)}",
                "",
                *(f"  {line}" for line in claim_lines(point.claim_ids)),
            ]
        lines += ["", "## Objections and answers", ""]
        if not card.objections:
            lines.append(NOTHING_FOUND)
        for objection in card.objections:
            lines += [
                f"- **Objection:** {_escape(objection.objection)}",
                f"  **Answer:** {_escape(objection.answer)}",
                "",
                f"  > {_escape(objection.offer_quote)}",
                "",
                *(f"  {line}" for line in claim_lines(objection.claim_ids)),
            ]
    lines += ["", "## Sources", ""]
    lines += [
        f"- {_escape(source.title)}: <{_link_url(source)}>"
        for source in _cited_sources(brief, cited)
    ]
    return "\n".join(lines) + "\n"


def launch_kit_pptx(kit: LaunchKit, brief: ResearchBrief) -> bytes:
    deck = Presentation()
    layout = deck.slide_layouts[_TITLE_AND_CONTENT]
    cited: set[str] = set()

    def add(title: str, lines: list[str]) -> None:
        slide = deck.slides.add_slide(layout)
        slide.shapes.title.text = title
        body = slide.placeholders[1].text_frame
        body.text = lines[0] if lines else ""
        for line in lines[1:]:
            body.add_paragraph().text = line

    for slide in kit.slides:
        for bullet in slide.bullets:
            for claim_id in bullet.claim_ids:
                claim = brief.claim(claim_id)
                if claim is not None:
                    cited.update(claim.source_ids)
        add(slide.title, [bullet.text for bullet in slide.bullets])
    add(
        "Sources",
        [
            f"{source.title}: {_link_url(source)}"
            for source in _cited_sources(brief, cited)
        ],
    )
    out = io.BytesIO()
    deck.save(out)
    return out.getvalue()
