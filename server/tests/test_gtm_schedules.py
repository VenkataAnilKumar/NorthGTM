# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Phase 9 GTM schedules on the local server, against synthetic SQLite."""

import importlib.util
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, create_engine, select

from app.core.database import session as database_session
from app.domains.trigger.api.trigger_controller import router
from app.domains.trigger.service import trigger_crud_service, trigger_schedule_service
from app.domains.trigger.service.trigger_crud_service import TriggerCrudService
from app.domains.trigger.service.trigger_schedule_service import TriggerScheduleService
from app.domains.trigger.service.trigger_service import TriggerService
from app.model.chat.chat_history import ChatHistory
from app.model.project import Project
from app.model.space import Space
from app.model.trigger.trigger import Trigger, TriggerIn, TriggerUpdate
from app.model.trigger.trigger_execution import TriggerExecution, TriggerExecutionIn
from app.shared.auth import auth_must
from app.shared.types.trigger_types import ExecutionStatus, ExecutionType, TriggerStatus, TriggerType

USER = 7
NOW = datetime(2026, 12, 14, 10, 2, tzinfo=UTC)  # a Monday
RUN = {
    "playbook_id": "account-outreach",
    "persona": "Head of RevOps",
    "angle": "",
    "title_words": "revops, revenue operations",
    "seniority": "director",
    "scope": "without_draft",
}
CAMPAIGN = {"kind": "campaign_run", "campaign_id": "campaign-1", "run": RUN}
DIGEST = {"kind": "hubspot_digest"}


@pytest.fixture
def engine(tmp_path):
    engine = create_engine(
        "sqlite:///" + str(tmp_path / "gtm-schedules.sqlite3"),
        connect_args={"check_same_thread": False},
    )
    for model in (Space, Project, ChatHistory, Trigger, TriggerExecution):
        model.__table__.create(engine)
    with Session(engine) as db:
        db.add(Space(id="space-gtm", user_id=str(USER), name="Outbound"))
        db.add(Space(id="legacy_7", user_id=str(USER), name="Legacy Space", source_type="legacy"))
        db.add(Space(id="space-other", user_id="8", name="Someone else's"))
        db.commit()
    yield engine
    engine.dispose()


@pytest.fixture
def redis(monkeypatch):
    manager = Mock()
    monkeypatch.setattr(trigger_crud_service, "get_redis_manager", lambda: manager)
    monkeypatch.setattr("app.core.redis_utils.get_redis_manager", lambda: manager)
    return manager


@pytest.fixture
def frozen_now(monkeypatch):
    class FrozenDatetime(datetime):
        @classmethod
        def now(cls, tz=None):
            return NOW if tz else NOW.replace(tzinfo=None)

    monkeypatch.setattr(trigger_schedule_service, "datetime", FrozenDatetime)


def _gtm_in(gtm=CAMPAIGN, **overrides) -> TriggerIn:
    values = dict(
        name="Weekly outreach",
        space_id="space-gtm",
        trigger_type=TriggerType.schedule,
        custom_cron_expression="0 9 * * 1",
        config={"timezone": "Europe/Berlin", "max_failure_count": 10, "gtm": gtm},
    )
    values.update(overrides)
    return TriggerIn(**values)


def _add_trigger(engine, **values) -> int:
    fields = dict(
        user_id=str(USER),
        space_id="space-gtm",
        name="Weekly outreach",
        trigger_type=TriggerType.schedule,
        status=TriggerStatus.active,
        custom_cron_expression="0 9 * * 1",
        config={"timezone": "Europe/Berlin", "max_failure_count": 3, "gtm": CAMPAIGN},
    )
    fields.update(values)
    with Session(engine) as db:
        trigger = Trigger(**fields)
        db.add(trigger)
        db.commit()
        return trigger.id


def _executions(engine, trigger_id):
    with Session(engine) as db:
        return db.exec(
            select(TriggerExecution).where(TriggerExecution.trigger_id == trigger_id).order_by(TriggerExecution.id)
        ).all()


def _trigger(engine, trigger_id) -> Trigger:
    with Session(engine) as db:
        return db.get(Trigger, trigger_id)


def _utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC)


# ---- Create, update and validation ----


@pytest.mark.parametrize("gtm", [CAMPAIGN, DIGEST])
def test_gtm_schedule_is_created_without_a_session(engine, gtm):
    with Session(engine) as db:
        result = TriggerCrudService.create(_gtm_in(gtm), USER, db)

    assert result["success"], result
    out = result["trigger_out"]
    assert out.project_id is None
    assert out.space_id == "space-gtm"
    assert out.status == TriggerStatus.active
    assert out.config["gtm"] == gtm
    assert out.config["max_failure_count"] == 3
    assert out.next_run_at is not None
    with Session(engine) as db:
        assert db.exec(select(Project)).all() == []
        assert db.exec(select(ChatHistory)).all() == []


@pytest.mark.parametrize(
    "gtm",
    [
        {"kind": "campaign_run", "run": RUN},
        {"kind": "campaign_run", "campaign_id": "campaign-1"},
        {"kind": "hubspot_digest", "campaign_id": "campaign-1"},
        {"kind": "hubspot_digest", "run": RUN},
        {"kind": "weekly_report"},
        {**CAMPAIGN, "run": {**RUN, "playbook_id": "launch-kit"}},
        {**CAMPAIGN, "run": {**RUN, "persona": ""}},
        {**CAMPAIGN, "run": {**RUN, "persona": "x" * 2001}},
        {**CAMPAIGN, "run": {**RUN, "angle": "x" * 2001}},
        {**CAMPAIGN, "run": {**RUN, "title_words": ""}},
        {**CAMPAIGN, "run": {**RUN, "title_words": " , ,"}},
        {**CAMPAIGN, "run": {**RUN, "seniority": "vp-ish"}},
        {**CAMPAIGN, "run": {**RUN, "scope": "some"}},
        {**CAMPAIGN, "run": {k: v for k, v in RUN.items() if k != "seniority"}},
        {**CAMPAIGN, "extra": True},
    ],
)
def test_invalid_gtm_spec_is_refused(engine, gtm):
    with Session(engine) as db:
        result = TriggerCrudService.create(_gtm_in(gtm), USER, db)
        assert result["status_code"] == 400, result
        assert db.exec(select(Trigger)).all() == []


@pytest.mark.parametrize(
    "overrides,status_code",
    [
        (dict(config={"timezone": "UTC"}), 400),  # neither project_id nor gtm
        (dict(project_id="project-1"), 400),  # both
        (dict(trigger_type=TriggerType.webhook), 400),
        (dict(space_id=None), 400),
        (dict(space_id="legacy_7"), 403),
        (dict(space_id="space-missing"), 404),
        (dict(space_id="space-other"), 404),
    ],
)
def test_create_refusals(engine, overrides, status_code):
    with Session(engine) as db:
        result = TriggerCrudService.create(_gtm_in(**overrides), USER, db)
        assert result["success"] is False
        assert result["status_code"] == status_code
        assert db.exec(select(Trigger)).all() == []


def test_per_user_limit_applies_to_gtm_schedules(engine):
    for _ in range(25):
        _add_trigger(engine)
    with Session(engine) as db:
        result = TriggerCrudService.create(_gtm_in(), USER, db)
    assert result["trigger_out"].status == TriggerStatus.inactive


def test_update_keeps_failure_count_and_kind(engine):
    gtm_id = _add_trigger(engine)
    session_id = _add_trigger(engine, project_id="project-1", config={"timezone": "UTC"})
    with Session(engine) as db:
        updated = TriggerCrudService.update(
            gtm_id,
            TriggerUpdate(config={"timezone": "UTC", "max_failure_count": 9, "gtm": DIGEST}),
            USER,
            db,
        )
        assert updated["success"], updated
        assert updated["trigger_out"].config == {"timezone": "UTC", "max_failure_count": 3, "gtm": DIGEST}

        assert TriggerCrudService.update(gtm_id, TriggerUpdate(config={"timezone": "UTC"}), USER, db)[
            "status_code"
        ] == 400
        assert TriggerCrudService.update(gtm_id, TriggerUpdate(config=None), USER, db)["status_code"] == 400
        assert TriggerCrudService.update(
            session_id, TriggerUpdate(config={"timezone": "UTC", "gtm": DIGEST}), USER, db
        )["status_code"] == 400
        assert TriggerCrudService.update(gtm_id, TriggerUpdate(space_id="legacy_7"), USER, db)["status_code"] == 403
        assert TriggerCrudService.update(gtm_id, TriggerUpdate(space_id=None), USER, db)["status_code"] == 400
        # On and off only through activate and deactivate.
        assert (
            TriggerCrudService.update(gtm_id, TriggerUpdate(status=TriggerStatus.inactive), USER, db)["status_code"]
            == 400
        )
    assert _trigger(engine, session_id).config == {"timezone": "UTC"}
    assert _trigger(engine, gtm_id).space_id == "space-gtm"
    assert _trigger(engine, gtm_id).status == TriggerStatus.active


def test_read_only_space_refuses_every_change(engine):
    trigger_id = _add_trigger(engine, space_id="legacy_7")
    with Session(engine) as db:
        assert TriggerCrudService.update(trigger_id, TriggerUpdate(name="Renamed"), USER, db)["status_code"] == 403
        assert TriggerCrudService.activate(trigger_id, USER, db)["status_code"] == 403
        assert TriggerCrudService.deactivate(trigger_id, USER, db)["status_code"] == 403

    app = FastAPI()
    app.include_router(router)

    def fixture_session():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[database_session] = fixture_session
    app.dependency_overrides[auth_must] = lambda: SimpleNamespace(id=USER)
    response = TestClient(app).delete(f"/trigger/{trigger_id}")
    assert response.status_code == 403, response.text

    trigger = _trigger(engine, trigger_id)
    assert (trigger.name, trigger.status) == ("Weekly outreach", TriggerStatus.active)

    other_id = _add_trigger(engine)
    assert TestClient(app).delete(f"/trigger/{other_id}").status_code == 204


def test_activate_resets_failures_and_moves_next_run_on(engine):
    old_run = datetime(2026, 1, 5, 8, tzinfo=UTC)
    gtm_id = _add_trigger(
        engine,
        status=TriggerStatus.inactive,
        consecutive_failures=3,
        auto_disabled_at=datetime(2026, 1, 19, tzinfo=UTC),
        next_run_at=old_run,
    )
    session_id = _add_trigger(
        engine,
        project_id="project-1",
        config={"max_failure_count": 3},
        status=TriggerStatus.inactive,
        consecutive_failures=3,
        auto_disabled_at=datetime(2026, 1, 19, tzinfo=UTC),
        next_run_at=old_run,
    )
    with Session(engine) as db:
        out = TriggerCrudService.activate(gtm_id, USER, db)["trigger_out"]
        assert TriggerCrudService.activate(session_id, USER, db)["success"]

    assert out.status == TriggerStatus.active
    assert out.consecutive_failures == 0
    assert out.auto_disabled_at is None
    assert _utc(out.next_run_at) > datetime.now(UTC)
    session_trigger = _trigger(engine, session_id)
    assert session_trigger.consecutive_failures == 3
    assert session_trigger.auto_disabled_at is not None
    assert _utc(session_trigger.next_run_at) == old_run


# ---- The poll ----


def test_late_gtm_schedule_is_recorded_as_missed_without_dispatch(engine, redis, frozen_now):
    trigger_id = _add_trigger(engine, next_run_at=datetime(2026, 11, 30, 8, tzinfo=UTC))

    with Session(engine) as db:
        dispatched, _ = TriggerScheduleService(db).poll_and_execute_due_triggers()

    assert dispatched == 0
    redis.publish_execution_event.assert_not_called()
    executions = _executions(engine, trigger_id)
    assert [e.status for e in executions] == [ExecutionStatus.missed] * 3
    assert [e.input_data["scheduled_at"] for e in executions] == [
        "2026-11-30T08:00:00+00:00",
        "2026-12-07T08:00:00+00:00",
        "2026-12-14T08:00:00+00:00",
    ]
    assert all(_utc(e.completed_at) == NOW for e in executions)
    assert all(e.output_data is None for e in executions)
    trigger = _trigger(engine, trigger_id)
    assert _utc(trigger.next_run_at) == datetime(2026, 12, 21, 8, tzinfo=UTC)
    assert trigger.status == TriggerStatus.active
    assert trigger.consecutive_failures == 0
    assert trigger.last_execution_status == "missed"


def test_missed_times_are_capped_at_the_latest_twenty(engine, redis, frozen_now):
    trigger_id = _add_trigger(
        engine,
        custom_cron_expression="0 9 * * *",
        next_run_at=datetime(2026, 11, 14, 8, tzinfo=UTC),
    )

    with Session(engine) as db:
        TriggerScheduleService(db).poll_and_execute_due_triggers()

    times = [e.input_data["scheduled_at"] for e in _executions(engine, trigger_id)]
    assert len(times) == 20
    assert times[0] == "2026-11-25T08:00:00+00:00"
    assert times[-1] == "2026-12-14T08:00:00+00:00"
    assert _utc(_trigger(engine, trigger_id).next_run_at) == datetime(2026, 12, 15, 8, tzinfo=UTC)


def test_missed_one_time_gtm_schedule_is_done(engine, redis, frozen_now):
    trigger_id = _add_trigger(
        engine,
        custom_cron_expression="0 9 13 12 *",
        is_single_execution=True,
        config={"timezone": "Europe/Berlin", "date": "2026-12-13", "max_failure_count": 3, "gtm": DIGEST},
        next_run_at=datetime(2026, 12, 13, 8, tzinfo=UTC),
    )

    with Session(engine) as db:
        TriggerScheduleService(db).poll_and_execute_due_triggers()

    assert [e.input_data["scheduled_at"] for e in _executions(engine, trigger_id)] == ["2026-12-13T08:00:00+00:00"]
    trigger = _trigger(engine, trigger_id)
    assert trigger.status == TriggerStatus.inactive
    # Read by the app as ended, not paused.
    assert _utc(trigger.last_executed_at) == NOW
    redis.publish_execution_event.assert_not_called()


def test_missed_times_stop_at_the_end_date(engine, redis, frozen_now):
    trigger_id = _add_trigger(
        engine,
        config={"timezone": "Europe/Berlin", "expirationDate": "2026-12-08", "max_failure_count": 3, "gtm": DIGEST},
        next_run_at=datetime(2026, 11, 30, 8, tzinfo=UTC),
    )

    with Session(engine) as db:
        TriggerScheduleService(db).poll_and_execute_due_triggers()

    assert [e.input_data["scheduled_at"] for e in _executions(engine, trigger_id)] == [
        "2026-11-30T08:00:00+00:00",
        "2026-12-07T08:00:00+00:00",
    ]
    assert _trigger(engine, trigger_id).status == TriggerStatus.completed


def test_on_time_gtm_schedule_dispatches_with_its_scheduled_time(engine, redis, frozen_now):
    trigger_id = _add_trigger(
        engine,
        custom_cron_expression="0 10 * * *",
        config={"timezone": "UTC", "max_failure_count": 3, "gtm": CAMPAIGN},
        next_run_at=NOW - timedelta(minutes=2),
    )

    with Session(engine) as db:
        dispatched, _ = TriggerScheduleService(db).poll_and_execute_due_triggers()

    assert dispatched == 1
    (execution,) = _executions(engine, trigger_id)
    assert execution.status == ExecutionStatus.pending
    assert execution.input_data == {"scheduled_at": "2026-12-14T10:00:00+00:00"}
    event = redis.publish_execution_event.call_args.args[0]
    assert event["type"] == "execution_created"
    assert event["execution_id"] == execution.execution_id
    assert event["gtm"] == CAMPAIGN
    assert event["trigger_name"] == "Weekly outreach"
    assert event["project_id"] is None
    assert event["input_data"] == {"scheduled_at": "2026-12-14T10:00:00+00:00"}
    assert _utc(_trigger(engine, trigger_id).next_run_at) == datetime(2026, 12, 15, 10, tzinfo=UTC)


def test_late_session_schedule_still_dispatches(engine, redis, frozen_now):
    trigger_id = _add_trigger(
        engine,
        project_id="project-1",
        config={"timezone": "Europe/Berlin"},
        next_run_at=datetime(2026, 11, 30, 8, tzinfo=UTC),
    )

    with Session(engine) as db:
        dispatched, _ = TriggerScheduleService(db).poll_and_execute_due_triggers()

    assert dispatched == 1
    (execution,) = _executions(engine, trigger_id)
    assert execution.status == ExecutionStatus.pending
    assert execution.input_data == {"scheduled_at": NOW.isoformat()}
    event = redis.publish_execution_event.call_args.args[0]
    assert (event["gtm"], event["project_id"]) == (None, "project-1")


# ---- Counting ----


def _execution(engine, trigger_id, execution_id) -> None:
    with Session(engine) as db:
        db.add(
            TriggerExecution(
                trigger_id=trigger_id,
                execution_id=execution_id,
                execution_type=ExecutionType.scheduled,
                status=ExecutionStatus.running,
            )
        )
        db.commit()


def _settle(engine, execution_id, status) -> None:
    with Session(engine) as db:
        execution = db.exec(select(TriggerExecution).where(TriggerExecution.execution_id == execution_id)).one()
        TriggerService(db).update_execution_status(execution, status, error_message="no_model")


def test_gtm_failures_count_and_turn_off_at_three(engine):
    trigger_id = _add_trigger(engine, consecutive_failures=0)
    outcomes = [
        (ExecutionStatus.failed, 1),
        (ExecutionStatus.missed, 1),
        (ExecutionStatus.cancelled, 1),
        (ExecutionStatus.completed, 0),
        (ExecutionStatus.failed, 1),
        (ExecutionStatus.failed, 2),
        (ExecutionStatus.cancelled, 2),
    ]
    for index, (status, expected) in enumerate(outcomes):
        _execution(engine, trigger_id, f"execution-{index}")
        _settle(engine, f"execution-{index}", status)
        trigger = _trigger(engine, trigger_id)
        assert trigger.consecutive_failures == expected, status
        assert trigger.status == TriggerStatus.active

    _execution(engine, trigger_id, "execution-third-failure")
    _settle(engine, "execution-third-failure", ExecutionStatus.failed)
    trigger = _trigger(engine, trigger_id)
    assert trigger.consecutive_failures == 3
    assert trigger.status == TriggerStatus.inactive
    assert trigger.auto_disabled_at is not None


def test_session_missed_still_counts(engine):
    trigger_id = _add_trigger(engine, project_id="project-1", config={"max_failure_count": 2})
    for index in range(2):
        _execution(engine, trigger_id, f"execution-{index}")
        _settle(engine, f"execution-{index}", ExecutionStatus.missed)
    trigger = _trigger(engine, trigger_id)
    assert trigger.consecutive_failures == 2
    assert trigger.status == TriggerStatus.inactive


# ---- Events ----


@pytest.mark.parametrize(
    "values,gtm",
    [(dict(), CAMPAIGN), (dict(project_id="project-1", config={"timezone": "UTC"}), None)],
)
def test_execution_created_event_carries_gtm_and_name(engine, redis, values, gtm):
    trigger_id = _add_trigger(engine, **values)
    with Session(engine) as db:
        result = TriggerCrudService.create_execution(
            TriggerExecutionIn(trigger_id=trigger_id, execution_id="manual-1", execution_type=ExecutionType.manual),
            USER,
            db,
        )
    assert result["success"]
    event = redis.publish_execution_event.call_args.args[0]
    assert event["type"] == "execution_created"
    assert event["gtm"] == gtm
    assert event["trigger_name"] == "Weekly outreach"
    assert event["project_id"] == values.get("project_id")


# ---- Migration ----


def test_migration_makes_project_optional_and_downgrade_drops_gtm_schedules(tmp_path):
    path = Path(__file__).parents[1] / "alembic/versions/2026_12_18_1200-trigger_project_optional.py"
    spec = importlib.util.spec_from_file_location("trigger_project_optional", path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    assert migration.down_revision == "provider_execution_revision"

    engine = create_engine("sqlite:///" + str(tmp_path / "migration.sqlite3"))
    with engine.begin() as connection:
        connection.execute(
            text("CREATE TABLE trigger (id INTEGER PRIMARY KEY, user_id VARCHAR NOT NULL, project_id VARCHAR NOT NULL)")
        )
        connection.execute(text("CREATE TABLE trigger_execution (id INTEGER PRIMARY KEY, trigger_id INTEGER)"))
        connection.execute(text("INSERT INTO trigger VALUES (1, '7', 'project-1')"))
        with Operations.context(MigrationContext.configure(connection)):
            migration.upgrade()
            connection.execute(text("INSERT INTO trigger VALUES (2, '7', NULL)"))
            connection.execute(text("INSERT INTO trigger_execution VALUES (1, 1), (2, 2)"))
            migration.downgrade()
        assert connection.execute(text("SELECT id FROM trigger")).scalars().all() == [1]
        assert connection.execute(text("SELECT trigger_id FROM trigger_execution")).scalars().all() == [1]
        with pytest.raises(IntegrityError):
            connection.execute(text("INSERT INTO trigger VALUES (3, '7', NULL)"))
    engine.dispose()
