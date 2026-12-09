# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Local-first Project memory (see docs/core/space-project-memory-local-first-design.md).

Provides schema dataclasses, path helpers, LocalMemoryStore, context assembly,
and best-effort runtime lifecycle hooks for chat_controller, Single Agent, and
Workforce.
"""

from app.memory.context_builder import (
    AgentContextBundle,
    ContextMode,
    ProjectContextBuilder,
)
from app.memory.events import (
    SCHEMA_VERSION,
    ConversationEvent,
    MemoryArtifact,
    MemoryFact,
    ProjectMemory,
    RunMemory,
    RunStatus,
    SpaceMemory,
    SyncSettings,
    ToolEvent,
)
from app.memory.local_store import LocalMemoryStore
from app.memory.paths import (
    canonical_user_id,
    memory_root,
    project_dir,
    run_dir,
    space_dir,
    user_dir,
)
from app.memory.service import (
    MemoryService,
    build_durable_context_for_task_lock,
    build_durable_context_projection_for_task_lock,
    finalize_task_lock_run_memory,
    get_memory_service,
)

__all__ = [
    "SCHEMA_VERSION",
    "AgentContextBundle",
    "ContextMode",
    "ConversationEvent",
    "LocalMemoryStore",
    "MemoryArtifact",
    "MemoryFact",
    "MemoryService",
    "ProjectContextBuilder",
    "ProjectMemory",
    "RunMemory",
    "RunStatus",
    "SpaceMemory",
    "SyncSettings",
    "ToolEvent",
    "build_durable_context_for_task_lock",
    "build_durable_context_projection_for_task_lock",
    "canonical_user_id",
    "finalize_task_lock_run_memory",
    "get_memory_service",
    "memory_root",
    "project_dir",
    "run_dir",
    "space_dir",
    "user_dir",
]
