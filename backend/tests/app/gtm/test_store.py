# ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

from datetime import UTC, datetime

import pytest
from northgtm_gtm import (
    ActionKind,
    CheckResult,
    PlaybookRun,
    ReviewError,
    ReviewItem,
    ReviewStatus,
    RunStatus,
    approve,
    reject,
)

from app.gtm.store import (
    GtmStore,
    ReviewItemNotFoundError,
    RunNotFoundError,
    RunNotRunningError,
    RunState,
    TooManyRunsError,
)

NOW = datetime(2026, 12, 4, tzinfo=UTC)


def completed(run_id="r1", passed=True) -> PlaybookRun:
    item = ReviewItem(
        id=f"{run_id}:review",
        action=ActionKind.SEND_EMAIL,
        subject_id=f"{run_id}:draft",
        checks=[CheckResult(name="claims_cited", passed=passed, detail="x")],
    )
    return PlaybookRun(
        run_id=run_id,
        playbook_id="account-outreach",
        playbook_version=1,
        status=RunStatus.COMPLETED,
        review_item=item,
    )


@pytest.fixture
def store(tmp_path) -> GtmStore:
    return GtmStore(tmp_path / "gtm.sqlite3")


def test_completed_run_queues_a_pending_item(store):
    store.create_run("r1", "account-outreach", {"inputs": {}})
    assert store.get_run("r1").state is RunState.RUNNING

    record = store.finish_run("r1", completed())
    assert record.state is RunState.COMPLETED
    assert record.result.review_item.status is ReviewStatus.PENDING
    [queued] = store.list_review_items(ReviewStatus.PENDING)
    assert queued.run_id == "r1" and queued.item.id == "r1:review"


def test_failed_run_has_no_review_item(store):
    store.create_run("r1", "account-outreach", {})
    failed = PlaybookRun(
        run_id="r1",
        playbook_id="account-outreach",
        playbook_version=1,
        status=RunStatus.FAILED,
        failed_step="research",
        reason="engine error",
    )
    assert store.finish_run("r1", failed).state is RunState.FAILED
    assert store.list_review_items() == []


def test_a_new_item_cannot_arrive_already_decided(store):
    store.create_run("r1", "account-outreach", {})
    result = completed()
    result.review_item = approve(result.review_item, "Ana", NOW)
    with pytest.raises(ValueError, match="must be pending"):
        store.finish_run("r1", result)
    assert store.list_review_items() == []


def test_approve_persists_and_decisions_are_final(store):
    store.create_run("r1", "account-outreach", {})
    store.finish_run("r1", completed())

    decided = store.decide("r1:review", lambda i: approve(i, "Ana", NOW))
    assert (
        decided.status is ReviewStatus.APPROVED and decided.decided_by == "Ana"
    )
    assert (
        store.get_review_item("r1:review").item.status is ReviewStatus.APPROVED
    )
    assert store.list_review_items(ReviewStatus.PENDING) == []

    with pytest.raises(ReviewError, match="already approved"):
        store.decide(
            "r1:review", lambda i: reject(i, "Bo", NOW, "changed my mind")
        )
    assert store.get_review_item("r1:review").item.decided_by == "Ana"


def test_failing_checks_cannot_be_approved_but_can_be_rejected(store):
    store.create_run("r1", "account-outreach", {})
    store.finish_run("r1", completed(passed=False))

    with pytest.raises(ReviewError, match="claims_cited"):
        store.decide("r1:review", lambda i: approve(i, "Ana", NOW))
    assert (
        store.get_review_item("r1:review").item.status is ReviewStatus.PENDING
    )

    rejected = store.decide(
        "r1:review", lambda i: reject(i, "Ana", NOW, "no source")
    )
    assert rejected.reason == "no source"


def test_unknown_ids(store):
    with pytest.raises(RunNotFoundError):
        store.get_run("nope")
    with pytest.raises(ReviewItemNotFoundError):
        store.decide("nope", lambda i: i)


def test_interrupted_runs_are_failed_on_restart(store, tmp_path):
    store.create_run("r1", "account-outreach", {})
    reopened = GtmStore(tmp_path / "gtm.sqlite3")
    assert reopened.fail_interrupted() == 1
    record = reopened.get_run("r1")
    assert record.state is RunState.FAILED and "restart" in record.error


def test_data_persists_across_store_instances(store, tmp_path):
    store.create_run("r1", "account-outreach", {})
    store.finish_run("r1", completed())
    again = GtmStore(tmp_path / "gtm.sqlite3")
    assert [r.id for r in again.list_runs()] == ["r1"]
    assert len(again.list_review_items()) == 1


def test_review_views_join_the_run_in_one_query(store):
    for run_id in ("r1", "r2"):
        store.create_run(run_id, "account-outreach", {})
        store.finish_run(run_id, completed(run_id))
    views = store.list_review_views(ReviewStatus.PENDING)
    assert {record.run_id for record, _ in views} == {"r1", "r2"}
    assert all(
        result is not None and result.run_id == record.run_id
        for record, result in views
    )
    store.decide("r1:review", lambda item: approve(item, "Ana", NOW))
    [(only, _)] = store.list_review_views(ReviewStatus.PENDING)
    assert only.run_id == "r2"


def test_cancel_is_terminal_and_a_late_result_queues_nothing(store):
    store.create_run("r1", "account-outreach", {})
    record = store.cancel_run("r1")
    assert record.state is RunState.CANCELLED and record.error == "Cancelled"

    # The run finishing afterwards changes nothing and queues no item.
    assert store.finish_run("r1", completed()).state is RunState.CANCELLED
    assert store.get_run("r1").result is None
    assert store.list_review_items() == []
    assert store.fail_run("r1", "late failure") is False
    assert store.get_run("r1").error == "Cancelled"


def test_only_running_runs_can_be_cancelled(store):
    store.create_run("r1", "account-outreach", {})
    store.finish_run("r1", completed())
    with pytest.raises(RunNotRunningError):
        store.cancel_run("r1")
    assert store.get_run("r1").state is RunState.COMPLETED
    with pytest.raises(RunNotFoundError):
        store.cancel_run("missing")


def test_create_run_enforces_the_running_limit_atomically(store):
    store.create_run("r1", "account-outreach", {}, max_running=2)
    store.create_run("r2", "account-outreach", {}, max_running=2)
    with pytest.raises(TooManyRunsError):
        store.create_run("r3", "account-outreach", {}, max_running=2)
    assert {r.id for r in store.list_runs()} == {"r1", "r2"}
    store.cancel_run("r1")
    store.create_run("r3", "account-outreach", {}, max_running=2)
    assert store.count_running() == 2


def test_startup_recovery_leaves_cancelled_runs_alone(store, tmp_path):
    store.create_run("r1", "account-outreach", {})
    store.create_run("r2", "account-outreach", {})
    store.cancel_run("r2")
    assert GtmStore(tmp_path / "gtm.sqlite3").fail_interrupted() == 1
    assert store.get_run("r1").state is RunState.FAILED
    assert store.get_run("r2").state is RunState.CANCELLED
