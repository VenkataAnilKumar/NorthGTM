# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""NorthGTM agent engine boundary.

Only this package may import an agent framework. Everything else depends on
AgentRunner and typed outputs.
"""

from .runner import (
    AgentRunner,
    AgentSpec,
    EngineError,
    RunResult,
    Usage,
    validate_output,
)
from .testing import ScriptedRunner

__all__ = [
    "AgentRunner",
    "AgentSpec",
    "EngineError",
    "RunResult",
    "ScriptedRunner",
    "Usage",
    "validate_output",
]
