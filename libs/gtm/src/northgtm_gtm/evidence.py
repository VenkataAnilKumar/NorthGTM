# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Evidence: sources, cited claims, and the research brief built from them.

The rule this module enforces is "no evidence, no claim": a claim either
cites sources the brief actually contains, or it is reported as unsupported.
What could not be found is recorded as an Unknown instead of being guessed.
"""

import re
import unicodedata
from collections.abc import Collection, Mapping, Sequence
from datetime import datetime
from enum import StrEnum
from typing import Any
from urllib.parse import urlsplit

from pydantic import BaseModel, Field, model_validator

from .accounts import Signal


class SourceOrigin(StrEnum):
    WEB = "web"
    CRM = "crm"
    FILE = "file"
    HUMAN = "human"


class Source(BaseModel):
    """Where a fact came from, and when it was read."""

    id: str
    title: str
    origin: SourceOrigin
    url: str | None = None
    retrieved_at: datetime


class Claim(BaseModel):
    """A single statement about an account, with the sources behind it."""

    id: str
    text: str = Field(min_length=1)
    source_ids: list[str] = Field(default_factory=list)
    quote: str | None = Field(
        default=None,
        description="Text copied word for word from a page this cites.",
    )
    quote_source_id: str | None = Field(
        default=None,
        description="Set by NorthGTM to the source the quote was found on; leave null.",
    )

    @property
    def is_supported(self) -> bool:
        return bool(self.source_ids)


class Unknown(BaseModel):
    """Something the research looked for and could not establish."""

    topic: str
    note: str = ""


class Provenance(BaseModel):
    """Which agent, at which version, with which context produced an output."""

    agent: str
    agent_version: str
    context_versions: dict[str, str] = Field(default_factory=dict)
    created_at: datetime


MAX_BRIEF_SIGNALS = 10


def _signal_removed(signal_id: object, summary: object, why: str) -> Unknown:
    return Unknown(topic=f"signal {signal_id}", note=f"{summary}: {why}")


class ResearchBrief(BaseModel):
    """Cited research about one account.

    Signals are kept apart from claims and, unlike claims, always cite a
    source: a signal that cites none is removed when the brief is read and
    recorded as an unknown.
    """

    account_id: str
    claims: list[Claim] = Field(default_factory=list)
    signals: list[Signal] = Field(default_factory=list, max_length=MAX_BRIEF_SIGNALS)
    unknowns: list[Unknown] = Field(default_factory=list)
    sources: list[Source] = Field(default_factory=list)
    produced_by: Provenance

    @model_validator(mode="before")
    @classmethod
    def _uncited_signals_become_unknowns(cls, data: Any) -> Any:
        if not isinstance(data, dict) or not isinstance(data.get("signals"), list):
            return data
        kept: list[Any] = []
        removed: list[Unknown] = []
        for signal in data["signals"]:
            if isinstance(signal, dict) and not signal.get("source_ids"):
                removed.append(
                    _signal_removed(
                        signal.get("id"),
                        signal.get("summary"),
                        "cited no source, so it was removed",
                    )
                )
            else:
                kept.append(signal)
        if not removed:
            return data
        unknowns = data.get("unknowns")
        return {
            **data,
            "signals": kept,
            "unknowns": [*(unknowns if isinstance(unknowns, list) else []), *removed],
        }

    @model_validator(mode="after")
    def _citations_resolve(self) -> "ResearchBrief":
        source_ids = {source.id for source in self.sources}
        if len(source_ids) != len(self.sources):
            raise ValueError("source ids must be unique")
        claim_ids = [claim.id for claim in self.claims]
        if len(set(claim_ids)) != len(claim_ids):
            raise ValueError("claim ids must be unique")
        signal_ids = [signal.id for signal in self.signals]
        if len(set(signal_ids)) != len(signal_ids):
            raise ValueError("signal ids must be unique")
        for claim in self.claims:
            missing = [sid for sid in claim.source_ids if sid not in source_ids]
            if missing:
                raise ValueError(f"claim {claim.id!r} cites unknown sources: {missing}")
        for signal in self.signals:
            missing = [sid for sid in signal.source_ids if sid not in source_ids]
            if missing:
                raise ValueError(
                    f"signal {signal.id!r} cites unknown sources: {missing}"
                )
        return self

    def claim(self, claim_id: str) -> Claim | None:
        return next((c for c in self.claims if c.id == claim_id), None)

    def unsupported_claims(self) -> list[Claim]:
        return [claim for claim in self.claims if not claim.is_supported]


_DEFAULT_PORTS = {"http": 80, "https": 443}


def normalize_url(url: str) -> str | None:
    """Compare URLs ignoring scheme case, default ports, fragments, trailing slash.

    A port is dropped only when it is the default for the URL's own scheme, so
    ``http://a:443`` and ``https://a`` stay different. Returns ``None`` for a
    URL that cannot be parsed (bad port, malformed host): such a URL never
    matches anything.
    """
    try:
        parts = urlsplit(url.strip())
        scheme = parts.scheme.lower()
        host = (parts.hostname or "").lower()
        port = parts.port
    except ValueError:
        return None
    if not scheme or not host:
        return None
    shown = f":{port}" if port not in (None, _DEFAULT_PORTS.get(scheme)) else ""
    path = parts.path.rstrip("/")
    query = f"?{parts.query}" if parts.query else ""
    return f"{scheme}://{host}{shown}{path}{query}"


def restrict_to_opened_sources(
    brief: ResearchBrief,
    opened_urls: Collection[str],
    *,
    verified_origins: Collection[SourceOrigin] = (),
) -> ResearchBrief:
    """Drop sources the research cannot show it read, and claims' reliance on them.

    A model can cite a URL it never read, or name a CRM record, file or person
    no tool gave it. Given the URLs the tools really fetched:

    - a ``web`` source is kept only if its URL is among ``opened_urls``;
    - a source of any other origin is kept only if its origin is listed in
      ``verified_origins``, meaning the host has its own verifier for it. No
      such verifier exists for GTM runs yet, so by default every ``crm``,
      ``file`` and ``human`` source is dropped.

    Each dropped source is removed from the brief and from claim and signal
    citations. A claim left with no source becomes unsupported, so a draft
    that relies on it fails the ``claims_cited`` check. A signal left with no
    source is removed. Each removal is recorded as an unknown, so the
    reviewer can see it happened.
    """
    opened = {n for n in (normalize_url(url) for url in opened_urls) if n}
    trusted = set(verified_origins) - {SourceOrigin.WEB}
    notes: dict[str, Unknown] = {}
    for source in brief.sources:
        if source.origin is SourceOrigin.WEB:
            if source.url is not None and normalize_url(source.url) in opened:
                continue
            note = (
                f"cited {source.url or 'a web source with no url'} but it was "
                "not opened during research; claims relying only on it are "
                "unsupported"
            )
        elif source.origin in trusted:
            continue
        else:
            note = (
                f"cited a {source.origin.value} source ({source.title}) but no "
                f"tool can verify {source.origin.value} sources yet; claims "
                "relying only on it are unsupported"
            )
        notes[source.id] = Unknown(topic=f"source {source.id}", note=note)
    if not notes:
        return brief
    claims = [
        claim.model_copy(
            update={"source_ids": [i for i in claim.source_ids if i not in notes]}
        )
        for claim in brief.claims
    ]
    signals = []
    removed = []
    for signal in brief.signals:
        cited = [i for i in signal.source_ids if i not in notes]
        if cited:
            signals.append(signal.model_copy(update={"source_ids": cited}))
        else:
            removed.append(
                _signal_removed(
                    signal.id,
                    signal.summary,
                    "cited no page opened during research, so it was removed",
                )
            )
    return brief.model_copy(
        update={
            "sources": [s for s in brief.sources if s.id not in notes],
            "claims": claims,
            "signals": signals,
            "unknowns": [*brief.unknowns, *notes.values(), *removed],
        }
    )


MIN_QUOTE_CHARS = 20
MAX_QUOTE_CHARS = 300

_QUOTE_CHARS = str.maketrans(
    {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2013": "-",
        "\u2014": "-",
    }
)
# Page text writes each link as "text (https://...)"; drop the whole group.
_LINKED_ADDRESS = re.compile(r"\(\s*https?://[^\s)]*\s*\)")
_WEB_ADDRESS = re.compile(r"https?://\S+")
_SPACES = re.compile(r"\s+")
# Page text puts a space after every text node, so "<b>$49</b>." reads
# "$49 ."; spacing next to punctuation is ignored on both sides.
_SPACE_BEFORE = re.compile(r" (?=[.,;:!?)\]])")
_SPACE_AFTER = re.compile(r"(?<=[(\[]) ")


def normalize_quote_text(text: str) -> str:
    """The form quotes and pages are compared in: NFKC, lower case, straight
    quotes, plain dashes, no web addresses, single spaces and no space next
    to punctuation. Addresses go because page text carries its links, and a
    link would always match."""
    text = unicodedata.normalize("NFKC", text).lower().translate(_QUOTE_CHARS)
    text = _WEB_ADDRESS.sub(" ", _LINKED_ADDRESS.sub(" ", text))
    text = _SPACES.sub(" ", text).strip()
    return _SPACE_AFTER.sub("", _SPACE_BEFORE.sub("", text))


def _quote_source(
    quote: str | None,
    source_ids: Sequence[str],
    source_urls: Mapping[str, str | None],
    pages: Mapping[str, Sequence[str]],
) -> str | None:
    """The first cited source whose page text contains ``quote``, or None."""
    wanted = normalize_quote_text(quote or "")
    if not MIN_QUOTE_CHARS <= len(wanted) <= MAX_QUOTE_CHARS:
        return None
    for source_id in source_ids:
        url = source_urls.get(source_id)
        key = normalize_url(url) if url else None
        for text in pages.get(key, ()) if key else ():
            if wanted in normalize_quote_text(text):
                return source_id
    return None


def _quote_problem(quote: str | None) -> str:
    if not (quote or "").strip():
        return "no quote from a cited page"
    shown = quote.strip()
    if len(shown) > MAX_QUOTE_CHARS:
        shown = shown[:MAX_QUOTE_CHARS].rstrip() + "\u2026"
    length = len(normalize_quote_text(quote))
    if not MIN_QUOTE_CHARS <= length <= MAX_QUOTE_CHARS:
        return (
            f"the quote \u201c{shown}\u201d isn't {MIN_QUOTE_CHARS} to "
            f"{MAX_QUOTE_CHARS} characters"
        )
    return f"the quote \u201c{shown}\u201d isn't on any page it cites"


def check_quotes(
    brief: ResearchBrief, pages: Mapping[str, Sequence[str]]
) -> ResearchBrief:
    """Keep a claim's sources and a signal only when its quote is on a page it
    cites.

    ``pages`` maps each opened URL, normalized with ``normalize_url``, to the
    texts the research tools returned for it. Run it after
    ``restrict_to_opened_sources``. A claim whose quote is missing, out of
    range or on none of its pages loses its sources, so it is unsupported; a
    signal is removed. Each is recorded as an unknown. A match sets
    ``quote_source_id``.
    """
    source_urls = {source.id: source.url for source in brief.sources}
    unknowns: list[Unknown] = []
    claims = []
    for claim in brief.claims:
        if not claim.source_ids:
            claims.append(claim.model_copy(update={"quote_source_id": None}))
            continue
        matched = _quote_source(claim.quote, claim.source_ids, source_urls, pages)
        if matched is not None:
            claims.append(claim.model_copy(update={"quote_source_id": matched}))
            continue
        claims.append(
            claim.model_copy(update={"source_ids": [], "quote_source_id": None})
        )
        unknowns.append(
            Unknown(
                topic=f"claim {claim.id}",
                note=f"{claim.text}: {_quote_problem(claim.quote)}, so it is "
                "unsupported",
            )
        )
    signals = []
    for signal in brief.signals:
        matched = _quote_source(signal.quote, signal.source_ids, source_urls, pages)
        if matched is not None:
            signals.append(signal.model_copy(update={"quote_source_id": matched}))
            continue
        unknowns.append(
            _signal_removed(
                signal.id,
                signal.summary,
                f"{_quote_problem(signal.quote)}, so it was removed",
            )
        )
    return brief.model_copy(
        update={
            "claims": claims,
            "signals": signals,
            "unknowns": [*brief.unknowns, *unknowns],
        }
    )
