# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
import pytest
from pydantic import BaseModel

from northgtm_engine import AgentRunner, AgentSpec, EngineError, ScriptedRunner

SCOUT = AgentSpec(name="scout", version="5", instructions="Research accounts.")


class Verdict(BaseModel):
    sells_to_banks: bool
    source: str


def test_scripted_runner_satisfies_the_protocol() -> None:
    runner: AgentRunner = ScriptedRunner()
    assert callable(runner.run)


async def test_returns_typed_output_with_provenance() -> None:
    runner = ScriptedRunner({"scout": [{"sells_to_banks": True, "source": "s1"}]})
    result = await runner.run(SCOUT, "Does Ledgerline sell to banks?", Verdict)
    assert result.output == Verdict(sells_to_banks=True, source="s1")
    assert (result.agent, result.agent_version) == ("scout", "5")
    assert runner.calls == [("scout", "Does Ledgerline sell to banks?")]


async def test_accepts_json_and_model_outputs() -> None:
    runner = ScriptedRunner()
    runner.queue(
        "scout",
        '{"sells_to_banks": false, "source": "s2"}',
        Verdict(sells_to_banks=True, source="s3"),
    )
    first = await runner.run(SCOUT, "a", Verdict)
    second = await runner.run(SCOUT, "b", Verdict)
    assert (first.output.source, second.output.source) == ("s2", "s3")


async def test_invalid_output_raises_engine_error() -> None:
    runner = ScriptedRunner({"scout": [{"sells_to_banks": "maybe"}]})
    with pytest.raises(EngineError, match="scout@5 returned output that is not"):
        await runner.run(SCOUT, "a", Verdict)


async def test_exhausted_script_raises_engine_error() -> None:
    with pytest.raises(EngineError, match="no scripted output left"):
        await ScriptedRunner().run(SCOUT, "a", Verdict)
