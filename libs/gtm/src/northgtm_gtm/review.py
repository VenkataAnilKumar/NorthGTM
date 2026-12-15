# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""The review queue: every external action waits here for a person.

Nothing reaches a prospect or a CRM unless a ReviewItem was approved by a
person. Transitions return new items; they never mutate in place.
"""

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, Field

from .outreach import CheckResult, all_passed


class ActionKind(StrEnum):
    SEND_EMAIL = "send_email"
    SEND_LINKEDIN = "send_linkedin"
    CRM_WRITE = "crm_write"
    USE_CONTENT = "use_content"


class ReviewStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class ReviewItem(BaseModel):
    id: str
    action: ActionKind
    subject_id: str = Field(
        description="The draft, sequence, battlecard, launch kit or CRM change "
        "under review."
    )
    checks: list[CheckResult] = Field(default_factory=list)
    status: ReviewStatus = ReviewStatus.PENDING
    decided_by: str | None = None
    decided_at: datetime | None = None
    reason: str | None = None
    revision: int = Field(
        default=0,
        description="Raised by every saved or discarded edit; a save or "
        "decision made against an older revision is refused.",
    )

    @property
    def checks_passed(self) -> bool:
        return all_passed(self.checks)


class ReviewError(ValueError):
    pass


def _require_pending(item: ReviewItem) -> None:
    if item.status is not ReviewStatus.PENDING:
        raise ReviewError(f"review item {item.id!r} is already {item.status.value}")


def approve(item: ReviewItem, reviewer: str, at: datetime) -> ReviewItem:
    """Approve a pending item. Items with failing checks cannot be approved;
    they must be edited and re-checked, or rejected."""
    _require_pending(item)
    if not reviewer.strip():
        raise ReviewError("an approval needs a named reviewer")
    if not item.checks_passed:
        failed = [check.name for check in item.checks if not check.passed]
        raise ReviewError(f"checks failing: {', '.join(failed)}")
    return item.model_copy(
        update={
            "status": ReviewStatus.APPROVED,
            "decided_by": reviewer,
            "decided_at": at,
        }
    )


def reject(item: ReviewItem, reviewer: str, at: datetime, reason: str) -> ReviewItem:
    _require_pending(item)
    if not reviewer.strip():
        raise ReviewError("a rejection needs a named reviewer")
    if not reason.strip():
        raise ReviewError("a rejection needs a reason, so the play can learn")
    return item.model_copy(
        update={
            "status": ReviewStatus.REJECTED,
            "decided_by": reviewer,
            "decided_at": at,
            "reason": reason,
        }
    )


def require_revision(item: ReviewItem, revision: int) -> None:
    """Refuse a save or decision made against a version the caller hasn't
    seen: someone saved or discarded an edit after it was loaded."""
    if revision != item.revision:
        raise ReviewError(
            f"review item {item.id!r} changed after you opened it "
            f"(revision {item.revision}, yours {revision})"
        )
