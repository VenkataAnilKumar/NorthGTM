# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""A model that never stops calling tools must not run a session forever."""

from __future__ import annotations

from pathlib import Path

from .brain import Brain
from .fake_openai import FakeOpenAI, call, has_tool, no_tools, say


def test_runaway_tool_loop_is_capped(
    brain: Brain, fake_model: FakeOpenAI, workspace: Path
):
    fake_model.when(no_tools, [say("Loop|A looping model.")])
    # After the title/summary replies, answer every agent request with the
    # same read-only tool call, forever.
    fake_model.when(
        has_tool("glob_files"), [], then=call("glob_files", pattern="*")
    )

    body = brain.chat_body("Look around", space_root_path=str(workspace))
    stream = brain.start_chat(body)
    stream.finish(timeout=180)

    agent_requests = [
        r for r in fake_model.requests if "glob_files" in str(r.get("tools"))
    ]
    assert stream.of("end"), stream.steps()[-10:]
    assert len(agent_requests) <= 14, len(agent_requests)
