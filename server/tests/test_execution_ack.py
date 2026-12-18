# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Acknowledging an execution over the subscribe WebSocket."""

from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError
from sqlmodel import Session, create_engine

import app.core.database as database
import app.shared.auth.user_auth as user_auth
from app.domains.trigger.api import trigger_execution_controller as controller
from app.model.trigger.trigger import Trigger
from app.model.trigger.trigger_execution import TriggerExecution
from app.model.user.user import User
from app.shared.types.trigger_types import ExecutionStatus, ExecutionType, TriggerType

USER = 7


@pytest.fixture
def engine(tmp_path):
    engine = create_engine(
        "sqlite:///" + str(tmp_path / "ack.sqlite3"),
        connect_args={"check_same_thread": False},
    )
    for model in (User, Trigger, TriggerExecution):
        model.__table__.create(engine)
    with Session(engine) as db:
        db.add(User(id=USER, email="owner@example.test", username="owner"))
        db.add(Trigger(id=1, user_id=str(USER), name="Digest", trigger_type=TriggerType.schedule))
        for execution_id in ("exec-a", "exec-b"):
            db.add(
                TriggerExecution(
                    trigger_id=1,
                    execution_id=execution_id,
                    execution_type=ExecutionType.scheduled,
                    status=ExecutionStatus.pending,
                )
            )
        db.commit()
    yield engine
    engine.dispose()


@pytest.fixture
def sessions(engine, monkeypatch):
    """Every database session the WebSocket opens, in order."""
    opened: list[Session] = []
    fail_on: set[int] = set()

    def session_make():
        if len(opened) in fail_on:
            opened.append(None)
            raise OperationalError("SELECT", {}, Exception("connection ended"))
        db = Session(engine)
        opened.append(db)
        return db

    async def no_listener():
        return None

    monkeypatch.setattr(database, "session_make", session_make)
    monkeypatch.setattr(controller, "start_pubsub_listener", no_listener)
    monkeypatch.setattr(controller, "get_redis_manager", lambda: Mock())
    monkeypatch.setattr(
        user_auth.V1UserAuth, "decode_token", staticmethod(lambda token: SimpleNamespace(id=USER))
    )
    monkeypatch.setattr(user_auth, "_get_jti", lambda token: None)
    return SimpleNamespace(opened=opened, fail_on=fail_on)


def client() -> TestClient:
    api = FastAPI()
    api.include_router(controller.router)
    return TestClient(api)


def status_of(engine, execution_id: str) -> ExecutionStatus:
    with Session(engine) as db:
        return db.exec(
            TriggerExecution.__table__.select().where(TriggerExecution.execution_id == execution_id)
        ).first().status


def subscribe(ws) -> None:
    ws.send_json({"type": "subscribe", "session_id": "s1", "auth_token": "token"})
    assert ws.receive_json()["type"] == "connected"


def test_ack_holds_no_session_open_between_messages(engine, sessions):
    """Postgres ends a connection idle in a transaction after 60 s, so no
    session may stay open while the socket waits for the next message."""
    with client().websocket_connect("/execution/subscribe") as ws:
        subscribe(ws)
        assert sessions.opened and all(not db.in_transaction() for db in sessions.opened)
        ws.send_json({"type": "ack", "execution_id": "exec-a"})
        assert ws.receive_json() == {
            "type": "ack_confirmed",
            "execution_id": "exec-a",
            "status": "running",
        }
        assert all(not db.in_transaction() for db in sessions.opened)
    assert status_of(engine, "exec-a") == ExecutionStatus.running


def test_failed_ack_keeps_reading_later_acks(engine, sessions):
    sessions.fail_on.add(1)  # 0 is the sign-in lookup; 1 is the first ack
    with client().websocket_connect("/execution/subscribe") as ws:
        subscribe(ws)
        ws.send_json({"type": "ack", "execution_id": "exec-a"})
        ws.send_json({"type": "ack", "execution_id": "exec-b"})
        assert ws.receive_json()["execution_id"] == "exec-b"
    assert status_of(engine, "exec-a") == ExecutionStatus.pending
    assert status_of(engine, "exec-b") == ExecutionStatus.running
