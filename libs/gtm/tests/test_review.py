# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
from datetime import UTC, datetime

import pytest

from northgtm_gtm import (
    ActionKind,
    CheckResult,
    ReviewError,
    ReviewItem,
    ReviewStatus,
    approve,
    reject,
)

AT = datetime(2026, 12, 2, 10, 0, tzinfo=UTC)


def item(*, passing: bool = True) -> ReviewItem:
    return ReviewItem(
        id="r1",
        action=ActionKind.SEND_EMAIL,
        subject_id="d1",
        checks=[
            CheckResult(name="claims_cited", passed=True),
            CheckResult(name="length", passed=passing),
        ],
    )


def test_approve_records_reviewer_and_does_not_mutate() -> None:
    original = item()
    approved = approve(original, "you@example.com", AT)
    assert approved.status is ReviewStatus.APPROVED
    assert (approved.decided_by, approved.decided_at) == ("you@example.com", AT)
    assert original.status is ReviewStatus.PENDING


def test_failing_checks_block_approval() -> None:
    with pytest.raises(ReviewError, match="checks failing: length"):
        approve(item(passing=False), "you@example.com", AT)


def test_reject_needs_a_reason() -> None:
    with pytest.raises(ReviewError, match="needs a reason"):
        reject(item(), "you@example.com", AT, "  ")
    rejected = reject(item(), "you@example.com", AT, "wrong persona")
    assert rejected.status is ReviewStatus.REJECTED
    assert rejected.reason == "wrong persona"


def test_decisions_are_final() -> None:
    approved = approve(item(), "you@example.com", AT)
    with pytest.raises(ReviewError, match="already approved"):
        reject(approved, "you@example.com", AT, "changed my mind")


def test_decisions_need_a_named_reviewer() -> None:
    with pytest.raises(ReviewError, match="named reviewer"):
        approve(item(), "", AT)
