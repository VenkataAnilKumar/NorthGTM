# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""A scripted AgentRunner for tests: no model, deterministic outputs."""

from typing import Any

from .runner import AgentSpec, EngineError, OutputT, RunResult, validate_output


class ScriptedRunner:
    """Returns queued raw outputs per agent name, validated like a real run.

    Raw outputs may be dicts, JSON strings or model instances. Calls are
    recorded so tests can assert on the prompts and specs sent.
    """

    def __init__(self, scripts: dict[str, list[Any]] | None = None) -> None:
        self._scripts: dict[str, list[Any]] = {
            name: list(outputs) for name, outputs in (scripts or {}).items()
        }
        self.calls: list[tuple[str, str]] = []
        # The full spec of each call, in order, so tests can check the
        # instructions an agent was given.
        self.agents: list[AgentSpec] = []

    def queue(self, agent_name: str, *outputs: Any) -> None:
        self._scripts.setdefault(agent_name, []).extend(outputs)

    async def run(
        self,
        agent: AgentSpec,
        prompt: str,
        output_type: type[OutputT],
    ) -> RunResult[OutputT]:
        self.calls.append((agent.name, prompt))
        self.agents.append(agent)
        queue = self._scripts.get(agent.name)
        if not queue:
            raise EngineError(f"no scripted output left for agent {agent.name!r}")
        raw = queue.pop(0)
        if hasattr(raw, "model_dump"):
            raw = raw.model_dump(mode="json")
        output = validate_output(raw, output_type, agent)
        return RunResult[output_type](
            output=output, agent=agent.name, agent_version=agent.version
        )
