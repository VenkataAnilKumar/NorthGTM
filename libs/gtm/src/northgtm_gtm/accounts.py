# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Accounts, contacts and buying signals."""

from datetime import date
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, Field, field_validator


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


# The kinds research can find on public pages. The others need a data
# provider (job changes, web visits, product usage).
ResearchSignalKind = Literal[
    SignalKind.FUNDING,
    SignalKind.HIRING,
    SignalKind.LEADERSHIP_CHANGE,
    SignalKind.PRICING_CHANGE,
    SignalKind.OTHER,
]

MAX_SIGNAL_SUMMARY_CHARS = 300


class Signal(BaseModel):
    """An event a cited page states, which suggests an account may be ready
    to buy. ``occurred_on`` is the date at the precision the page gives
    (``YYYY``, ``YYYY-MM`` or ``YYYY-MM-DD``), or null when it gives none."""

    id: str
    kind: ResearchSignalKind
    summary: str = Field(min_length=1, max_length=MAX_SIGNAL_SUMMARY_CHARS)
    occurred_on: str | None = Field(default=None, pattern=r"^\d{4}(-\d{2}(-\d{2})?)?$")
    source_ids: list[str] = Field(min_length=1)
    quote: str | None = Field(
        default=None,
        description="Text copied word for word from a page this cites.",
    )
    quote_source_id: str | None = Field(
        default=None,
        description="Set by NorthGTM to the source the quote was found on; leave null.",
    )

    @field_validator("occurred_on")
    @classmethod
    def _real_date(cls, value: str | None) -> str | None:
        if value is not None:
            year, month, day = (value.split("-") + ["01", "01"])[:3]
            date(int(year), int(month), int(day))  # ValueError if not a date
        return value
