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

"""A single agent session, end to end through the real Brain.

The Brain runs as a real process; only the model is scripted. Each test
asserts on the SSE events the desktop UI would receive and on what really
happened on disk and in the durable Run record.
"""

from __future__ import annotations

from pathlib import Path

from .brain import Brain
from .fake_openai import (
    FakeOpenAI,
    call,
    has_tool,
    last_user_text,
    no_tools,
    say,
    tool_names,
)


def script_summary(fake: FakeOpenAI) -> None:
    """The title/summary call every finished run makes (an agent with no tools)."""
    fake.when(no_tools, [say("Greeting|A short scripted greeting.")])


def test_single_agent_answers(
    brain: Brain, fake_model: FakeOpenAI, workspace: Path
):
    script_summary(fake_model)
    fake_model.when(
        has_tool("write_to_file"), [say("Hello from the scripted model.")]
    )

    body, stream = brain.run_chat("Say hello", space_root_path=str(workspace))

    assert stream.of("end")[0]["message"] == "Hello from the scripted model."
    assert stream.of("error") == []
    steps = stream.steps()
    assert steps[0] == "confirmed"
    assert steps.index("activate_agent") < steps.index("deactivate_agent")
    assert steps[-1] == "end"
    assert any(
        a["agent_name"] == "single_agent" for a in stream.of("create_agent")
    )

    # The agent saw the user's question, with its tools.
    agent_requests = [
        r for r in fake_model.requests if "write_to_file" in tool_names(r)
    ]
    assert len(agent_requests) == 1
    assert last_user_text(agent_requests[0]).endswith("Say hello")

    # The durable record agrees with the stream.
    run = brain.get(f"/runs/{body['task_id']}").json()
    assert run["status"] == "completed"
    assert run["project_id"] == body["project_id"]


def test_write_waits_for_approval_then_lands_on_disk(
    brain: Brain, fake_model: FakeOpenAI, workspace: Path
):
    script_summary(fake_model)
    fake_model.when(
        has_tool("write_to_file"),
        [
            call(
                "write_to_file",
                title="Note",
                content="hello e2e",
                filename="note.md",
            ),
            say("Saved note.md."),
        ],
    )
    body = brain.chat_body("Save a note", space_root_path=str(workspace))
    stream = brain.start_chat(body)

    ask = stream.wait_for("ask")
    assert ask["title"] == "Allow write_to_file?"
    assert ask["safety_class"] == "unsafe_write"
    # Nothing is written until a person approves.
    assert not (workspace / "note.md").exists()
    assert stream.of("end") == []

    brain.decide(body["task_id"], ask)
    stream.finish()

    assert (workspace / "note.md").read_text() == "hello e2e"
    assert stream.of("write_file"), stream.steps()
    assert stream.of("end")[0]["message"] == "Saved note.md."
    assert (
        brain.get(f"/runs/{body['task_id']}").json()["status"] == "completed"
    )


def test_rejected_write_never_touches_disk(
    brain: Brain, fake_model: FakeOpenAI, workspace: Path
):
    script_summary(fake_model)
    fake_model.when(
        has_tool("write_to_file"),
        [
            call(
                "write_to_file",
                title="Note",
                content="secret",
                filename="nope.md",
            ),
            say("Understood, I did not save it."),
        ],
    )
    body = brain.chat_body("Save a note", space_root_path=str(workspace))
    stream = brain.start_chat(body)

    brain.decide(body["task_id"], stream.wait_for("ask"), approve=False)
    stream.finish()

    assert not (workspace / "nope.md").exists()
    assert stream.of("write_file") == []
    assert stream.of("end")[0]["message"] == "Understood, I did not save it."
    # The model was told the action was refused, not left waiting.
    follow_up = [
        r
        for r in fake_model.requests
        if any(m["role"] == "tool" for m in r["messages"])
    ]
    assert follow_up, "the agent never saw the outcome of the rejected call"


def test_invalid_tool_arguments_are_rejected_before_anything_runs(
    brain: Brain, fake_model: FakeOpenAI, workspace: Path
):
    script_summary(fake_model)
    fake_model.when(
        has_tool("write_to_file"),
        [
            # 'file_path' is not an argument of write_to_file.
            call("write_to_file", file_path="bad.md", content="x"),
            say("I will retry with the right arguments."),
        ],
    )

    _, stream = brain.run_chat("Save a note", space_root_path=str(workspace))

    assert stream.of("ask") == [], (
        "a malformed call must not reach the approval step"
    )
    assert not (workspace / "bad.md").exists()
    tool_messages = [
        m["content"]
        for r in fake_model.requests
        for m in r["messages"]
        if m["role"] == "tool"
    ]
    assert any("was not run" in str(content) for content in tool_messages)
    assert (
        stream.of("end")[0]["message"]
        == "I will retry with the right arguments."
    )
