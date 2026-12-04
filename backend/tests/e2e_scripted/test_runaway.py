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
