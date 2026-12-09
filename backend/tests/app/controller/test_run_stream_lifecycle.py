# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from __future__ import annotations

import asyncio
import json

import pytest

from app.controller.chat_controller import timeout_stream_wrapper
from app.run_runtime import RunCoordinator


def _decode_sse(value: str) -> dict:
    assert value.startswith("data: ")
    return json.loads(value[6:].strip())


@pytest.mark.asyncio
async def test_idle_heartbeat_does_not_cancel_detached_execution():
    coordinator = RunCoordinator()
    release = asyncio.Event()
    completed = asyncio.Event()

    async def source():
        await release.wait()
        completed.set()
        yield "event-after-idle"

    subscription = await coordinator.start_with_subscription(
        run_id="run-1",
        stream_factory=source,
    )
    handle = subscription.handle
    stream = timeout_stream_wrapper(
        subscription,
        timeout_seconds=0.01,
        run_id="run-1",
    )

    heartbeat = _decode_sse(await stream.__anext__())
    assert heartbeat == {
        "step": "heartbeat",
        "data": {"scope": "transport", "run_id": "run-1"},
    }
    assert handle.consumer_alive is True

    await stream.aclose()
    assert handle.subscriber_count == 0
    assert handle.consumer_alive is True

    release.set()
    await handle.wait()
    assert completed.is_set()


@pytest.mark.asyncio
async def test_heartbeat_uses_rebound_follow_up_run_id():
    coordinator = RunCoordinator()

    async def source():
        await asyncio.Event().wait()
        yield "never"

    subscription = await coordinator.start_with_subscription(
        run_id="run-1",
        stream_factory=source,
    )
    await coordinator.rebind_run("run-1", "run-2")
    stream = timeout_stream_wrapper(
        subscription,
        timeout_seconds=0.01,
        run_id="run-1",
    )

    heartbeat = _decode_sse(await stream.__anext__())
    assert heartbeat["data"]["run_id"] == "run-2"

    await stream.aclose()
    await coordinator.close()
