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

"""Run lifecycle through the real Brain: cancel, replay, restart, crash, resume."""

from __future__ import annotations

import threading
import time
from pathlib import Path

from .brain import Brain
from .fake_openai import (
    FakeOpenAI,
    Reply,
    call,
    has_tool,
    no_tools,
    say,
    tool_names,
)


def wait_for_agent_request(fake: FakeOpenAI, timeout: float = 30.0) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if any("write_to_file" in tool_names(r) for r in fake.requests):
            return
        time.sleep(0.05)
    raise AssertionError("the agent never called the model")


def test_cancel_mid_run_discards_the_late_model_reply(
    brain: Brain, fake_model: FakeOpenAI, workspace: Path
):
    release = threading.Event()
    fake_model.when(no_tools, [say("Slow|A slow job.")])
    fake_model.when(
        has_tool("write_to_file"),
        [
            # The model answers only after the user has already pressed Stop,
            # and asks to write a file.
            Reply(
                tool_calls=call(
                    "write_to_file",
                    title="N",
                    content="late",
                    filename="late.md",
                ).tool_calls,
                gate=release,
            )
        ],
    )
    body = brain.chat_body("Do a slow job", space_root_path=str(workspace))
    stream = brain.start_chat(body)
    wait_for_agent_request(fake_model)
    run_url = f"/runs/{body['task_id']}"
    assert brain.get(run_url).json()["status"] == "running"

    assert (
        brain.client.delete(f"/chat/{body['project_id']}").status_code == 204
    )
    release.set()
    time.sleep(1.5)  # give a wrongly-surviving agent time to act on the reply

    run = brain.get(run_url).json()
    assert run["status"] == "cancelled"
    assert run["terminal_reason"] == "user_cancelled"
    assert stream.of("ask") == [], "a cancelled run asked for approval"
    assert stream.of("end") == [] and stream.of("error") == []
    assert not (workspace / "late.md").exists()
    stream.close()


def test_finished_run_can_be_replayed_from_the_journal(
    brain: Brain, fake_model: FakeOpenAI, workspace: Path
):
    fake_model.when(no_tools, [say("Hi|A greeting.")])
    fake_model.when(has_tool("write_to_file"), [say("Hello.")])
    body, _ = brain.run_chat("Say hello", space_root_path=str(workspace))
    run_id = body["task_id"]

    committed = brain.run_events(run_id)
    types = [event["event_type"] for event in committed]
    assert types[0] == "run.environment_resolved"
    assert "user.message" in types and "assistant.final" in types
    assert types[-1] == "run.completed"
    sequences = [event["sequence"] for event in committed]
    assert sequences == sorted(sequences) and len(set(sequences)) == len(
        sequences
    )

    # A client that reconnects gets the same history from the stream, in order.
    replayed = brain.replay(run_id)
    assert [e["sequence"] for e in replayed] == sequences
    # ...and can pick up from where it left off.
    tail = brain.replay(run_id, after_sequence=sequences[-3])
    assert [e["sequence"] for e in tail] == sequences[-2:]


def test_finished_run_cannot_be_resumed(
    brain: Brain, fake_model: FakeOpenAI, workspace: Path
):
    fake_model.when(no_tools, [say("Hi|A greeting.")])
    fake_model.when(has_tool("write_to_file"), [say("Hello.")])
    body, _ = brain.run_chat("Say hello", space_root_path=str(workspace))

    response = brain.client.post(
        f"/runs/{body['task_id']}/resume", json={"request_id": "resume-1"}
    )

    # A conflict the client can show, not a server error.
    assert response.status_code == 409, response.text
    assert (
        brain.get(f"/runs/{body['task_id']}").json()["status"] == "completed"
    )


def test_history_survives_a_brain_restart(
    fresh_brain: Brain, fake_model: FakeOpenAI
):
    fake_model.when(no_tools, [say("Hi|A greeting.")])
    fake_model.when(has_tool("write_to_file"), [say("Hello.")])
    body, _ = fresh_brain.run_chat(
        "Say hello", space_root_path=str(fresh_brain.new_workspace("w"))
    )
    before = fresh_brain.run_events(body["task_id"])

    fresh_brain.restart()

    assert (
        fresh_brain.get(f"/runs/{body['task_id']}").json()["status"]
        == "completed"
    )
    assert fresh_brain.run_events(body["task_id"]) == before
    runs = fresh_brain.runs_for_project(body["project_id"])
    assert [run["run_id"] for run in runs] == [body["task_id"]]


def test_crash_mid_run_is_recorded_and_can_be_resumed_to_completion(
    fresh_brain: Brain, fake_model: FakeOpenAI
):
    brain = fresh_brain
    never = threading.Event()
    fake_model.when(no_tools, [say("Job|A long job.")])
    fake_model.when(
        has_tool("write_to_file"), [Reply(content="unreachable", gate=never)]
    )
    body = brain.chat_body(
        "Do a long job", space_root_path=str(brain.new_workspace("w"))
    )
    run_url = f"/runs/{body['task_id']}"
    stream = brain.start_chat(body)
    wait_for_agent_request(fake_model)

    brain.restart(kill=True)  # SIGKILL: no shutdown handlers run
    stream.close()
    never.set()

    # The Brain notices on startup that the Run was cut off.
    run = brain.get(run_url).json()
    assert run["status"] == "interrupted"
    assert run["latest_attempt"]["status"] == "interrupted"

    # Resume is explicit and durable: a second Attempt, still pending.
    resumed = brain.client.post(
        f"{run_url}/resume", json={"request_id": "resume-1"}
    )
    assert resumed.status_code == 202, resumed.text
    assert resumed.json()["attempt"]["attempt_number"] == 2
    assert resumed.json()["attempt"]["status"] == "pending"

    # The client then reconnects with the same request id; the run finishes.
    fake_model.reset()
    fake_model.when(no_tools, [say("Job|A long job.")])
    fake_model.when(
        has_tool("write_to_file"), [say("Finished after the restart.")]
    )
    second = brain.start_chat(dict(body, resume_request_id="resume-1"))
    assert second.finish()["message"] == "Finished after the restart."

    run = brain.get(run_url).json()
    assert run["status"] == "completed"
    assert run["latest_attempt"]["attempt_number"] == 2
    # The model was given the earlier history, not a blank slate.
    agent_request = next(
        r for r in fake_model.requests if "write_to_file" in tool_names(r)
    )
    assert "Recovery Context" in str(agent_request["messages"][-1]["content"])
    assert "Do a long job" in str(agent_request["messages"][-1]["content"])
