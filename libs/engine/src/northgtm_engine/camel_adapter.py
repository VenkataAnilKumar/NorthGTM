# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""AgentRunner backed by CAMEL.

The only module in the repository's libraries that imports an agent framework.
Install with the ``camel`` extra. The adapter does not know where models or
tools come from: callers inject a model factory and a tool registry, so the
desktop runtime can pass its own model configuration.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Mapping
from typing import Any

from camel.agents import ChatAgent
from camel.models import BaseModelBackend
from camel.toolkits import FunctionTool

from .runner import AgentSpec, EngineError, OutputT, RunResult, Usage, validate_output

ModelFactory = Callable[[AgentSpec], BaseModelBackend]


class CamelRunner:
    """Runs one CAMEL ChatAgent turn and validates its output as ``output_type``.

    Register read-only tools only. A tool runs the moment the model calls it,
    with no approval step, so anything that sends or writes outside the
    system must not be registered here: GTM code returns a draft and the
    review queue decides (see ``northgtm_gtm.review``).
    """

    def __init__(
        self,
        model_factory: ModelFactory,
        tools: Mapping[str, FunctionTool] | None = None,
        *,
        max_iteration: int = 20,
    ) -> None:
        self._model_factory = model_factory
        self._tools = dict(tools or {})
        self._max_iteration = max_iteration

    def _tools_for(self, agent: AgentSpec) -> list[FunctionTool]:
        missing = [name for name in agent.tools if name not in self._tools]
        if missing:
            raise EngineError(
                f"{agent.name}@{agent.version} needs tools that are not "
                f"registered: {', '.join(sorted(missing))}"
            )
        return [self._tools[name] for name in agent.tools]

    async def run(
        self,
        agent: AgentSpec,
        prompt: str,
        output_type: type[OutputT],
    ) -> RunResult[OutputT]:
        chat = ChatAgent(
            system_message=agent.instructions,
            model=self._model_factory(agent),
            tools=self._tools_for(agent),
            max_iteration=self._max_iteration,
        )
        try:
            response = await chat.astep(prompt, response_format=output_type)
        except Exception as error:  # the framework raises many types
            raise EngineError(
                f"{agent.name}@{agent.version} failed: {error}"
            ) from error

        message = response.msgs[0] if response.msgs else None
        if message is None or (
            message.parsed is None and not (message.content or "").strip()
        ):
            reasons = (response.info or {}).get("termination_reasons") or []
            raise EngineError(
                f"{agent.name}@{agent.version} produced no answer "
                f"(iteration limit {self._max_iteration} may have been "
                f"reached; termination: {reasons})"
            )
        raw: Any = (
            message.parsed
            if message.parsed is not None
            else _strip_fence(message.content)
        )
        if hasattr(raw, "model_dump"):
            raw = raw.model_dump(mode="json")
        output = validate_output(raw, output_type, agent)
        return RunResult[output_type](
            output=output,
            agent=agent.name,
            agent_version=agent.version,
            usage=_usage(response.info),
        )


_FENCE = re.compile(r"^\s*```[a-zA-Z]*\s*\n(.*?)\n\s*```\s*$", re.S)


def _strip_fence(text: str) -> str:
    """Models often wrap JSON in a ```json fence; unwrap a single fence."""
    match = _FENCE.match(text or "")
    return match.group(1) if match else text


def _usage(info: Mapping[str, Any] | None) -> Usage:
    usage = (info or {}).get("usage") or {}
    return Usage(
        input_tokens=int(usage.get("prompt_tokens") or 0),
        output_tokens=int(usage.get("completion_tokens") or 0),
    )
