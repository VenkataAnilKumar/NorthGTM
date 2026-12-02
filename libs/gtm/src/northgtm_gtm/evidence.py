# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Evidence: sources, cited claims, and the research brief built from them.

The rule this module enforces is "no evidence, no claim": a claim either
cites sources the brief actually contains, or it is reported as unsupported.
What could not be found is recorded as an Unknown instead of being guessed.
"""

from datetime import datetime
from enum import StrEnum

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
