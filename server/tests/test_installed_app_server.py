# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""The server as the installed app runs it: one process, no Redis, no Celery."""

import json
import threading

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core import redis_client
from app.core.database import session
from app.core.in_process_scheduler import InProcessScheduler
from app.core.redis_client import MEMORY_URL, connect, connect_async
from app.core.redis_utils import RedisSessionManager
from app.domains.remote_control.api.remote_control_controller import RATE_LIMIT_HIT_LUA
from app.shared.auth import local_capability


@pytest.fixture(autouse=True)
def empty_memory_server():
    redis_client._memory_server.cache_clear()
    yield
    redis_client._memory_server.cache_clear()


@pytest.mark.asyncio
async def test_sync_and_async_clients_share_one_memory_store():
    await connect_async(MEMORY_URL).set("key", "value", ex=60)

    client = connect(MEMORY_URL, socket_connect_timeout=5)
    assert client.get("key") == "value"
    assert 0 < client.ttl("key") <= 60


def test_memory_store_runs_the_rate_limit_script():
    client = connect(MEMORY_URL)
    assert [client.eval(RATE_LIMIT_HIT_LUA, 1, "rate", 60) for _ in range(3)] == [1, 2, 3]
    assert client.ttl("rate") > 0


def test_memory_store_delivers_published_messages():
    pubsub = connect(MEMORY_URL).pubsub()
    pubsub.psubscribe("rc:cmd:*")
    connect(MEMORY_URL).publish("rc:cmd:1", json.dumps({"id": 1}))

    message = pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0) or pubsub.get_message(timeout=1.0)
    assert message["channel"] == "rc:cmd:1"
    assert json.loads(message["data"]) == {"id": 1}


def test_session_manager_works_without_redis():
    manager = RedisSessionManager(MEMORY_URL)
    manager.client.sadd("ws:user:sessions:1", "session")
    assert RedisSessionManager(MEMORY_URL).client.smembers("ws:user:sessions:1") == {"session"}


def test_scheduler_keeps_running_after_a_job_fails():
    ran_twice = threading.Event()
    runs = []

    def failing():
        raise RuntimeError("database is away")

    def counting():
        runs.append(1)
        if len(runs) == 2:
            ran_twice.set()

    scheduler = InProcessScheduler([failing, counting], interval_seconds=0.01)
    scheduler.start()
    assert ran_twice.wait(5)
    assert scheduler.last_pass_at is not None
    assert scheduler.is_running()

    scheduler.stop()
    scheduler._thread.join(5)
    assert not scheduler.is_running()


class _NoUsers:
    """Fails the test if a refused request reaches the database."""

    def __getattr__(self, name):
        raise AssertionError(f"database used: {name}")


@pytest.mark.parametrize("header", [None, "wrong", "wröng"])
def test_auto_login_refuses_a_caller_without_the_apps_capability(monkeypatch, header):
    from app.domains.user.api.login_controller import router

    monkeypatch.setenv(local_capability.CAPABILITY_ENV, "c" * 43)
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[session] = _NoUsers
    headers = {local_capability.CAPABILITY_HEADER: header.encode()} if header else {}

    assert TestClient(app).post("/user/auto-login", headers=headers).status_code == 401


@pytest.mark.parametrize(("configured", "sent"), [("c" * 43, "c" * 43), (None, None)])
def test_capability_accepts_the_app_and_a_server_run_from_source(monkeypatch, configured, sent):
    monkeypatch.delenv(local_capability.CAPABILITY_ENV, raising=False)
    if configured:
        monkeypatch.setenv(local_capability.CAPABILITY_ENV, configured)
    request = type("Request", (), {"headers": {local_capability.CAPABILITY_HEADER: sent} if sent else {}})()

    assert local_capability.require_local_capability(request) is None
