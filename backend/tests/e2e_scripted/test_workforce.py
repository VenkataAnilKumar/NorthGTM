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

"""A multi-agent (workforce) session, end to end through the real Brain.

The scripted model plays every role: the complexity classifier, the task
planner, the coordinator that assigns sub-tasks to workers, and the workers
that do the work. The test confirms the plan like the Start button does.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from .brain import Brain
from .fake_openai import (
    FakeOpenAI,
    Reply,
    call,
    has_tool,
    has_tool_result,
    json_block,
    last_user_text,
    say,
)


def script_workforce(fake: FakeOpenAI, files: dict[str, str]) -> None:
    """Plan one sub-task per file; the Document Agent writes each file."""
    fake.when(
        lambda b: "complex task or a simple question" in last_user_text(b),
        [say("yes")],
    )
    fake.when(
        lambda b: "short and descriptive name" in last_user_text(b),
        [say("Notes|Two notes were written.")],
    )
    # The closing report, written from the workers' results.
    fake.when(
        lambda b: "professional summarizer" in last_user_text(b),
        [say("Both notes were written: alpha.md and beta.md.")],
    )
    tasks = "".join(
        f"<task>Write {name} containing: {text}</task>"
        for name, text in files.items()
    )
    fake.when(
        lambda b: (
            "task planner" in str(b["messages"][0]["content"])
            and "decompose a complex task" in last_user_text(b)
        ),
        [say(f"<tasks>{tasks}</tasks>")],
    )

    fake.when(
        lambda b: "evaluate its quality" in last_user_text(b),
        [],
        then=json_block(
            {
                "reasoning": "The file was written as asked.",
                "issues": [],
                "recovery_strategy": None,
                "modified_task_content": None,
                "quality_score": 95,
            }
        ),
    )

    def assign(body: dict[str, Any]) -> Reply:
        prompt = last_user_text(body)
        task_ids = re.findall(r"Task ID: (\S+)", prompt)
        document_agent = re.search(
            r"<([0-9a-f-]{36})>:<Document Agent", prompt
        )
        assert document_agent, "no Document Agent among the workers"
        return json_block(
            {
                "assignments": [
                    {
                        "task_id": tid,
                        "assignee_id": document_agent.group(1),
                        "dependencies": [],
                    }
                    for tid in task_ids
                ]
            }
        )

    fake.respond(
        lambda b: "assign multiple tasks to worker nodes" in last_user_text(b),
        assign,
    )

    def work(body: dict[str, Any]) -> Reply:
        if has_tool_result(body):
            return json_block(
                {"content": "Wrote the file as asked.", "failed": False}
            )
        task = last_user_text(body)
        name = next(n for n in files if n in task)
        return call(
            "write_to_file", title=name, content=files[name], filename=name
        )

    # Workers are the agents that hold the file tools.
    fake.respond(has_tool("write_to_file"), work)


def test_workforce_plans_assigns_and_writes_files(
    brain: Brain, fake_model: FakeOpenAI, workspace: Path
):
    files = {"alpha.md": "notes about alpha", "beta.md": "notes about beta"}
    script_workforce(fake_model, files)

    body = brain.chat_body(
        "Write two short notes, alpha and beta",
        session_mode="workforce",
        space_root_path=str(workspace),
    )
    stream = brain.start_chat(body)
    approvals = brain.auto_approve(stream, body["task_id"])
    try:
        # 1. The planner proposes the sub-tasks and waits for the user.
        plan = stream.wait_for("to_sub_tasks")
        proposed = [item["content"] for item in plan["sub_tasks"]]
        assert len(proposed) == 2
        assert all(name in " ".join(proposed) for name in files)
        assert not list(workspace.glob("*.md")), (
            "work started before the plan was confirmed"
        )

        # 2. Confirming the plan starts the workers.
        brain.confirm_plan(body["project_id"], plan["sub_tasks"])
        end = stream.finish(timeout=120)
    finally:
        approvals.set()

    assert stream.of("error") == []
    assert end == "Both notes were written: alpha.md and beta.md."
    assert {"coordinator_agent", "document_agent"} <= {
        a["agent_name"] for a in stream.of("create_agent")
    }
    assert fake_model.unmatched == [], "a request had no scripted answer"
    for name, text in files.items():
        assert (workspace / name).read_text() == text
    # Every sub-task was assigned and reported back through the stream.
    assert stream.of("assign_task"), stream.steps()
    assert (
        brain.get(f"/runs/{body['task_id']}").json()["status"] == "completed"
    )
