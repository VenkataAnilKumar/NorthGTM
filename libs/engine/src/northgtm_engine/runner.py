# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""The agent engine interface GTM code depends on.

GTM code asks for "run this agent and give me output of this type". It never
imports an agent framework. Framework adapters (CAMEL today, possibly Pydantic
AI later) implement AgentRunner; swapping frameworks changes one adapter.
"""

from typing import Any, Generic, Protocol, TypeVar

from pydantic import BaseModel, Field, ValidationError

OutputT = TypeVar("OutputT", bound=BaseModel)


class AgentSpec(BaseModel):
    """What to run. Versioned so outputs can record which prompt made them."""

    name: str = Field(min_length=1)
    version: str = Field(min_length=1)
    instructions: str = Field(min_length=1)
    tools: list[str] = Field(default_factory=list)
    model: str | None = Field(
        default=None, description="Model id; None means the Space default."
    )


class Usage(BaseModel):
    input_tokens: int = 0
    output_tokens: int = 0


class RunResult(BaseModel, Generic[OutputT]):
    output: OutputT
    agent: str
    agent_version: str
    usage: Usage = Field(default_factory=Usage)


class EngineError(RuntimeError):
    """The engine could not produce a valid output for the request."""


class AgentRunner(Protocol):
    async def run(
        self,
        agent: AgentSpec,
        prompt: str,
        output_type: type[OutputT],
    ) -> RunResult[OutputT]:
        """Run one agent turn and return output validated as output_type.

        Implementations must raise EngineError, never return unvalidated
        output: callers rely on the type.
        """
        ...


def validate_output(raw: Any, output_type: type[OutputT], agent: AgentSpec) -> OutputT:
    """Shared validation for adapters: raw model output to a typed result."""
    try:
        if isinstance(raw, str):
            return output_type.model_validate_json(raw)
        return output_type.model_validate(raw)
    except ValidationError as error:
        raise EngineError(
            f"{agent.name}@{agent.version} returned output that is not a valid "
            f"{output_type.__name__}: {error.error_count()} error(s): "
            + _first_errors(error)
        ) from error


def _first_errors(error: ValidationError) -> str:
    # Field and message only: the input value may hold run inputs or page text.
    return "; ".join(
        f"{'.'.join(str(part) for part in item['loc']) or 'output'}: {item['msg']}"
        for item in error.errors(include_input=False, include_url=False)[:3]
    )
