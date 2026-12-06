# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Opt-in: the draft step against a real local model (Ollama), no tools.

Skipped unless NORTHGTM_E2E_OLLAMA_URL is set (e.g. http://127.0.0.1:11434/v1);
model from NORTHGTM_E2E_OLLAMA_MODEL (default qwen2.5:3b). A small model is not
deterministic, so this asserts the invariant, not the wording: either the draft
validates and is checked, or the run fails cleanly. An unvalidated draft never
reaches the review queue.
"""

import os
from datetime import UTC, datetime
from pathlib import Path

import pytest

URL = os.environ.get("NORTHGTM_E2E_OLLAMA_URL")
MODEL = os.environ.get("NORTHGTM_E2E_OLLAMA_MODEL", "qwen2.5:3b")

pytestmark = pytest.mark.skipif(not URL, reason="set NORTHGTM_E2E_OLLAMA_URL")

if URL:
    from camel.models import ModelFactory
    from camel.types import ModelPlatformType

    from northgtm_engine import ScriptedRunner
    from northgtm_engine.camel_adapter import CamelRunner
    from northgtm_gtm import ReviewStatus, RunStatus, load_playbook, run_playbook


NOW = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)


class _Hybrid:
    """Research is scripted (a fixture brief); drafting uses the real model."""

    def __init__(self, brief) -> None:
        self.scripted = ScriptedRunner({"scout": [brief]})
        self.camel = CamelRunner(
            lambda spec: ModelFactory.create(
                model_platform=ModelPlatformType.OPENAI_COMPATIBLE_MODEL,
                model_type=MODEL,
                api_key="ollama",
                url=URL,
                model_config_dict={"temperature": 0},
            ),
            max_iteration=3,
        )

    async def run(self, agent, prompt, output_type):
        runner = self.scripted if agent.name == "scout" else self.camel
        return await runner.run(agent, prompt, output_type)


async def test_real_model_draft_is_validated_or_fails_cleanly(
    brief, contact, policy
) -> None:
    playbook = load_playbook(
        Path(__file__).resolve().parents[3]
        / "content"
        / "playbooks"
        / "account-outreach.yaml"
    )
    result = await run_playbook(
        playbook,
        {"company_domain": "ledgerline.example", "persona": "Head of RevOps"},
        _Hybrid(brief),
        policy=policy,
        contact=contact,
        now=NOW,
        run_id="real",
        # The scripted research stands in for the fetch-backed research step.
        capabilities=["web_fetch"],
    )
    print("REAL-MODEL RESULT:", result.model_dump_json(indent=1))

    if result.status is RunStatus.COMPLETED:
        assert result.draft is not None and result.review_item is not None
        assert result.review_item.status is ReviewStatus.PENDING
        assert result.checks, "a queued draft must have been checked"
        assert result.review_item.checks == result.checks
    else:
        assert result.failed_step == "draft" and result.reason
        assert result.review_item is None
