# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Evidence: sources, cited claims, and the research brief built from them.

The rule this module enforces is "no evidence, no claim": a claim either
cites sources the brief actually contains, or it is reported as unsupported.
What could not be found is recorded as an Unknown instead of being guessed.
"""

from collections.abc import Collection
from datetime import datetime
from enum import StrEnum
from urllib.parse import urlsplit

from pydantic import BaseModel, Field, model_validator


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


class ResearchBrief(BaseModel):
    """Cited research about one account."""

    account_id: str
    claims: list[Claim] = Field(default_factory=list)
    unknowns: list[Unknown] = Field(default_factory=list)
    sources: list[Source] = Field(default_factory=list)
    produced_by: Provenance

    @model_validator(mode="after")
    def _citations_resolve(self) -> "ResearchBrief":
        source_ids = {source.id for source in self.sources}
        if len(source_ids) != len(self.sources):
            raise ValueError("source ids must be unique")
        claim_ids = [claim.id for claim in self.claims]
        if len(set(claim_ids)) != len(claim_ids):
            raise ValueError("claim ids must be unique")
        for claim in self.claims:
            missing = [sid for sid in claim.source_ids if sid not in source_ids]
            if missing:
                raise ValueError(f"claim {claim.id!r} cites unknown sources: {missing}")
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
    brief: ResearchBrief, opened_urls: Collection[str]
) -> ResearchBrief:
    """Drop web sources the research never opened, and the claims' reliance on them.

    A model can cite a URL it never read. Given the URLs the tools really
    fetched, remove every other web source from the brief and from claim
    citations. A claim left with no source becomes unsupported, so a draft
    that relies on it fails the ``claims_cited`` check. The removal is
    recorded as an unknown, so the reviewer can see it happened.
    """
    opened = {n for n in (normalize_url(url) for url in opened_urls) if n}
    unopened = {
        source.id
        for source in brief.sources
        if source.origin is SourceOrigin.WEB
        and (source.url is None or (normalize_url(source.url) or "") not in opened)
    }
    if not unopened:
        return brief
    kept_sources = [s for s in brief.sources if s.id not in unopened]
    claims = [
        claim.model_copy(
            update={"source_ids": [i for i in claim.source_ids if i not in unopened]}
        )
        for claim in brief.claims
    ]
    notes = [
        Unknown(
            topic=f"source {source.id}",
            note=f"cited {source.url or 'a web source with no url'} but it was "
            "not opened during research; claims relying only on it are unsupported",
        )
        for source in brief.sources
        if source.id in unopened
    ]
    return brief.model_copy(
        update={
            "sources": kept_sources,
            "claims": claims,
            "unknowns": [*brief.unknowns, *notes],
        }
    )
