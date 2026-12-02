# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Accounts, contacts and buying signals."""

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, Field


class Seniority(StrEnum):
    """Ordered from most junior to most senior."""

    INDIVIDUAL = "individual"
    MANAGER = "manager"
    DIRECTOR = "director"
    VP = "vp"
    C_LEVEL = "c_level"

    @property
    def rank(self) -> int:
        return list(Seniority).index(self)


class FitScore(BaseModel):
    """How well an account matches the ICP, with the reasons for the score."""

    score: int = Field(ge=0, le=100)
    reasons: list[str] = Field(default_factory=list)


class Account(BaseModel):
    id: str
    name: str = Field(min_length=1)
    domain: str | None = None
    segment: str | None = None
    fit: FitScore | None = None


class Contact(BaseModel):
    id: str
    account_id: str
    name: str = Field(min_length=1)
    title: str | None = None
    seniority: Seniority
    email: str | None = None


class SignalKind(StrEnum):
    FUNDING = "funding"
    HIRING = "hiring"
    LEADERSHIP_CHANGE = "leadership_change"
    JOB_CHANGE = "job_change"
    PRICING_CHANGE = "pricing_change"
    WEB_VISIT = "web_visit"
    PRODUCT_USAGE = "product_usage"
    OTHER = "other"


class Signal(BaseModel):
    """An event that suggests an account may be ready to buy."""

    id: str
    account_id: str
    kind: SignalKind
    summary: str = Field(min_length=1)
    observed_at: datetime
    source_id: str | None = None
