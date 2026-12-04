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

"""Opt-in smoke test against a real local model (Ollama).

Skipped unless ``NORTHGTM_E2E_OLLAMA_URL`` is set, for example::

    NORTHGTM_E2E_OLLAMA_URL=http://127.0.0.1:11434/v1 \\
    NORTHGTM_E2E_OLLAMA_MODEL=qwen2.5:3b \\
        uv run pytest tests/e2e_scripted/test_real_model.py -p no:cacheprovider

A small model is not deterministic, so these tests assert what must hold for
any model: the run reaches a terminal state, tool calls go through the
approval gate, and an approved write really lands on disk.
"""

from __future__ import annotations

import os
from pathlib import Path

import pytest

from .brain import Brain

URL = os.environ.get("NORTHGTM_E2E_OLLAMA_URL")
MODEL = os.environ.get("NORTHGTM_E2E_OLLAMA_MODEL", "qwen2.5:3b")

pytestmark = pytest.mark.skipif(
    not URL, reason="set NORTHGTM_E2E_OLLAMA_URL to run against a real model"
)

SLOW = 600.0  # CPU inference


@pytest.fixture
def real_brain(tmp_path: Path):
    instance = Brain(tmp_path, URL or "")
    instance.start()
    try:
        yield instance
    finally:
        instance.stop()


def real_body(brain: Brain, question: str, workspace: Path) -> dict:
    return brain.chat_body(
        question,
        model_type=MODEL,
        api_key="ollama",
        space_root_path=str(workspace),
    )


def test_real_model_answers_a_question(real_brain: Brain, tmp_path: Path):
    workspace = real_brain.new_workspace("answer")
    body = real_body(
        real_brain, "In one short sentence, what is 2 + 2?", workspace
    )
    stream = real_brain.start_chat(body)
    stream.finish(timeout=SLOW)

    assert stream.of("end"), stream.steps()
    assert not stream.of("error"), stream.of("error")
    run = real_brain.get(f"/runs/{body['task_id']}").json()
    assert run["status"] == "completed", run


def test_real_model_write_goes_through_approval(
    real_brain: Brain, tmp_path: Path
):
    workspace = real_brain.new_workspace("write")
    body = real_body(
        real_brain,
        "Use the write_to_file tool to save a file named note.md whose "
        "content is exactly: hello e2e",
        workspace,
    )
    stream = real_brain.start_chat(body)
    ask = stream.wait_for("ask", timeout=SLOW)
    assert "write" in ask["title"].lower(), ask
    # Nothing is written until a person approves.
    assert not list(workspace.glob("note*"))

    real_brain.decide(body["task_id"], ask)
    # Do not wait for the run to end: a 3B model may keep calling tools after
    # the write (observed with qwen2.5:3b), which is not what this checks.
    stream.wait_for("write_file", timeout=SLOW)
    written = list(workspace.rglob("note*"))
    assert written, f"no file written; steps={stream.steps()}"
