# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""AgentRunner backed by CAMEL.

The only module in the repository's libraries that imports an agent framework.
Install with the ``camel`` extra. The adapter does not know where models or
tools come from: callers inject a model factory and a tool registry, so the
desktop runtime can pass its own model configuration.
"""

from __future__ import annotations

import json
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
        tools = self._tools_for(agent)
        try:
            if tools:
                output, info = await self._run_with_tools(
                    self._chat(agent, tools), agent, prompt, output_type
                )
            else:
                output, info = await self._run_structured(agent, prompt, output_type)
        except EngineError:
            raise
        except Exception as error:  # the framework raises many types
            raise EngineError(
                f"{agent.name}@{agent.version} failed: {error}"
            ) from error

        return RunResult[output_type](
            output=output,
            agent=agent.name,
            agent_version=agent.version,
            usage=_usage(*info),
        )

    def _chat(self, agent: AgentSpec, tools: list[FunctionTool]) -> ChatAgent:
        return ChatAgent(
            system_message=agent.instructions,
            model=self._model_factory(agent),
            tools=tools,
            max_iteration=self._max_iteration,
        )

    async def _run_structured(
        self,
        agent: AgentSpec,
        prompt: str,
        output_type: type[OutputT],
    ) -> tuple[OutputT, list[Mapping[str, Any] | None]]:
        """Ask for structured output; after a length stop, ask once more
        with the JSON requested in the prompt only.

        A small local model constrained to a JSON schema can repeat itself
        until it reaches its token cap. Without the constraint it usually
        stops on its own, so the second try sends no ``response_format``.
        """
        try:
            response = await self._chat(agent, []).astep(
                prompt, response_format=output_type
            )
        except Exception as error:  # the framework raises many types
            if not _hit_length_limit(error):
                raise
        else:
            return self._parse(response, agent, output_type), [response.info]
        schema = json.dumps(output_type.model_json_schema())
        ask = _ONLY_JSON_ABOVE if schema in prompt else _ONLY_JSON + schema
        retry = await self._chat(agent, []).astep(f"{prompt}\n\n{ask}")
        return self._parse(retry, agent, output_type), [retry.info]

    async def _run_with_tools(
        self,
        chat: ChatAgent,
        agent: AgentSpec,
        prompt: str,
        output_type: type[OutputT],
    ) -> tuple[OutputT, list[Mapping[str, Any] | None]]:
        """Use tools first, then format the answer.

        A structured ``response_format`` sent with the tools stops some
        servers (Ollama and other llama.cpp-based ones) from calling any tool:
        they constrain the whole reply to the schema, so the agent answers
        from memory. The tool turn therefore asks for JSON in the prompt
        only; if that answer is not valid, one more call formats it.
        """
        schema = json.dumps(output_type.model_json_schema())
        # Callers often put the schema in the prompt already; a second copy
        # costs hundreds of tokens, which a small local context can't spare.
        ask = _ANSWER_AS_JSON_ABOVE if schema in prompt else _ANSWER_AS_JSON + schema
        response = await chat.astep(f"{prompt}\n\n{ask}")
        try:
            return self._parse(response, agent, output_type), [response.info]
        except EngineError:
            pass
        try:
            formatted = await chat.astep(_FORMAT_ANSWER, response_format=output_type)
        except Exception as error:  # the framework raises many types
            if not _hit_length_limit(error):
                raise
            # Same length stop as in _run_structured: ask once more with the
            # JSON requested in the prompt only.
            formatted = await chat.astep(_FORMAT_ANSWER_AS_JSON + schema)
        return (
            self._parse(formatted, agent, output_type),
            [response.info, formatted.info],
        )

    def _parse(
        self, response: Any, agent: AgentSpec, output_type: type[OutputT]
    ) -> OutputT:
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
        return validate_output(raw, output_type, agent)


_ANSWER_AS_JSON = (
    "Use your tools first. When you are done, reply with only a JSON object "
    "that matches this JSON schema: "
)
_ANSWER_AS_JSON_ABOVE = (
    "Use your tools first. When you are done, reply with only a JSON object "
    "that matches the JSON schema above."
)
_ONLY_JSON = "Reply with only a JSON object that matches this JSON schema: "
_ONLY_JSON_ABOVE = (
    "Reply with only a short JSON object that matches the JSON schema above."
)
_FORMAT_ANSWER = (
    "Give your final answer now as a JSON object that matches the required "
    "format, using only what you found above."
)

_FORMAT_ANSWER_AS_JSON = (
    "Give your final answer now, using only what you found above. Reply "
    "with only a short JSON object that matches this JSON schema: "
)

_FENCE = re.compile(r"^\s*```[a-zA-Z]*\s*\n(.*?)\n\s*```\s*$", re.S)


def _strip_fence(text: str) -> str:
    """Models often wrap JSON in a ```json fence; unwrap a single fence."""
    match = _FENCE.match(text or "")
    return match.group(1) if match else text


def _usage(*infos: Mapping[str, Any] | None) -> Usage:
    input_tokens = output_tokens = 0
    for info in infos:
        usage = (info or {}).get("usage") or {}
        input_tokens += int(usage.get("prompt_tokens") or 0)
        output_tokens += int(usage.get("completion_tokens") or 0)
    return Usage(input_tokens=input_tokens, output_tokens=output_tokens)


def _hit_length_limit(error: BaseException) -> bool:
    """The model stopped at its token cap before finishing the JSON answer.

    Matched by name and message so the engine needn't import the provider
    client (OpenAI's ``LengthFinishReasonError``)."""
    return type(
        error
    ).__name__ == "LengthFinishReasonError" or "length limit was reached" in str(error)
