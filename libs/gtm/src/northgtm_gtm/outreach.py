# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Outreach drafts and the checks a draft must pass before human review.

Checks are pure functions so they run identically in the local runtime, the
hosted platform and tests. Passing every check makes a draft *eligible* for
review; nothing here sends anything.
"""

import re
from enum import StrEnum

from pydantic import BaseModel, Field
from pydantic.json_schema import SkipJsonSchema

from .accounts import Contact, Seniority
from .evidence import Provenance, ResearchBrief
from .mail import is_suppressed


class Channel(StrEnum):
    EMAIL = "email"
    LINKEDIN = "linkedin"


class Draft(BaseModel):
    id: str
    account_id: str
    contact_id: str
    channel: Channel
    subject: str | None = None
    body: str = Field(min_length=1)
    claim_ids: list[str] = Field(
        default_factory=list,
        description="Claims from the research brief this draft relies on.",
    )
    produced_by: Provenance | None = Field(
        default=None,
        description="Set by the playbook runner from what actually ran. "
        "Drafts stored before provenance was recorded have none.",
    )


class SendPolicy(BaseModel):
    """Rules every draft is checked against. Values come from Space context."""

    max_words: int = Field(default=90, gt=0)
    banned_phrases: list[str] = Field(default_factory=list)
    human_owned_from: Seniority = Field(
        default=Seniority.VP,
        description="Recipients at or above this seniority are human-written.",
    )
    suppressed: SkipJsonSchema[frozenset[str]] = Field(
        default=frozenset(),
        exclude=True,
        description="The Space's suppression list, filled from its own store "
        "for each check; never saved with the settings.",
    )


class CheckResult(BaseModel):
    name: str
    passed: bool
    detail: str = ""
    part: str | None = Field(
        default=None,
        description="The part of a larger output the check is about, such as "
        "day_4 of a sequence or the slides of a launch kit.",
    )


_MERGE_FIELD = re.compile(r"\{\{\s*[\w.-]+\s*\}\}")


def _check_claims(draft: Draft, brief: ResearchBrief) -> CheckResult:
    if not draft.claim_ids:
        return CheckResult(
            name="claims_cited",
            passed=False,
            detail="the draft relies on no researched claim",
        )
    problems: list[str] = []
    for claim_id in draft.claim_ids:
        claim = brief.claim(claim_id)
        if claim is None:
            problems.append(f"{claim_id} is not in the research brief")
        elif not claim.is_supported:
            problems.append(f"{claim_id} has no source")
    if problems:
        return CheckResult(
            name="claims_cited", passed=False, detail="; ".join(problems)
        )
    return CheckResult(
        name="claims_cited",
        passed=True,
        detail=f"{len(draft.claim_ids)} of {len(draft.claim_ids)} cited",
    )


def _check_banned_phrases(draft: Draft, policy: SendPolicy) -> CheckResult:
    text = f"{draft.subject or ''}\n{draft.body}".lower()
    found = [phrase for phrase in policy.banned_phrases if phrase.lower() in text]
    return CheckResult(
        name="no_banned_phrases",
        passed=not found,
        detail=f"found: {', '.join(found)}" if found else "0 matches",
    )


def _check_merge_fields(draft: Draft) -> CheckResult:
    unfilled = _MERGE_FIELD.findall(f"{draft.subject or ''}\n{draft.body}")
    return CheckResult(
        name="merge_fields_filled",
        passed=not unfilled,
        detail=f"unfilled: {', '.join(unfilled)}" if unfilled else "all filled",
    )


def _check_recipient(contact: Contact, policy: SendPolicy) -> CheckResult:
    human_owned = contact.seniority.rank >= policy.human_owned_from.rank
    return CheckResult(
        name="recipient_not_human_owned",
        passed=not human_owned,
        detail=(
            f"{contact.seniority.value} is human-owned"
            if human_owned
            else contact.seniority.value
        ),
    )


def _check_suppressed(contact: Contact, policy: SendPolicy) -> CheckResult:
    entry = is_suppressed(contact.email, policy.suppressed) if contact.email else None
    return CheckResult(
        name="recipient_not_suppressed",
        passed=entry is None,
        detail=f"{entry} is on the suppression list" if entry else "not on the list",
    )


def _check_length(draft: Draft, policy: SendPolicy) -> CheckResult:
    words = len(draft.body.split())
    return CheckResult(
        name="length",
        passed=words <= policy.max_words,
        detail=f"{words} words (limit {policy.max_words})",
    )


def check_draft(
    draft: Draft,
    brief: ResearchBrief,
    contact: Contact,
    policy: SendPolicy,
) -> list[CheckResult]:
    """Run every check. The order is the order shown to the reviewer."""
    if draft.account_id != brief.account_id:
        raise ValueError("draft and research brief belong to different accounts")
    if draft.contact_id != contact.id:
        raise ValueError("draft is addressed to a different contact")
    return [
        _check_claims(draft, brief),
        _check_banned_phrases(draft, policy),
        _check_merge_fields(draft),
        _check_recipient(contact, policy),
        _check_suppressed(contact, policy),
        _check_length(draft, policy),
    ]


def all_passed(results: list[CheckResult]) -> bool:
    return all(result.passed for result in results)
