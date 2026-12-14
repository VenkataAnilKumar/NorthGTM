# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""account-outreach's research and draft prompts must stay byte for byte what
they were before Phase 4 (P-4). The fixture was written by the Phase 3.6
runner; regenerate it only when a prompt change is intended and versioned."""

import json
import os
from pathlib import Path

from test_playbook_runner import INPUTS, run, scripted

FIXTURE = Path(__file__).parent / "fixtures" / "account-outreach-prompts.json"


async def test_account_outreach_prompts_are_unchanged(
    brief, draft, contact, policy
) -> None:
    runner = scripted(brief, draft)
    await run(runner, contact, policy, inputs={**INPUTS, "angle": "SDR coaching"})
    prompts = [prompt for _, prompt in runner.calls]
    if os.environ.get("WRITE_PROMPT_FIXTURE"):
        FIXTURE.write_text(json.dumps(prompts, indent=1) + "\n")
    assert prompts == json.loads(FIXTURE.read_text())
