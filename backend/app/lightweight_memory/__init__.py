# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Lightweight, bounded Memory and canonical History retrieval."""

from app.lightweight_memory.legacy_importer import (
    LegacyMemoryImportResult,
    LegacyMemoryV1Importer,
    migrate_legacy_memory_v1_on_startup,
)
from app.lightweight_memory.maintainer import (
    ConservativeMemoryExtractor,
    IncrementalMemoryMaintainer,
    ProposedMemoryMutation,
    schedule_project_memory_maintenance,
)
from app.lightweight_memory.service import (
    HistoryQueryPage,
    HistoryQueryResult,
    LightweightMemoryService,
    MemoryConsolidationResult,
    get_lightweight_memory_service,
)

__all__ = [
    "HistoryQueryPage",
    "HistoryQueryResult",
    "ConservativeMemoryExtractor",
    "IncrementalMemoryMaintainer",
    "LegacyMemoryImportResult",
    "LegacyMemoryV1Importer",
    "LightweightMemoryService",
    "MemoryConsolidationResult",
    "ProposedMemoryMutation",
    "schedule_project_memory_maintenance",
    "get_lightweight_memory_service",
    "migrate_legacy_memory_v1_on_startup",
]
