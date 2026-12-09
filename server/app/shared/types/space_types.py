# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from typing import Any, Literal, TypeAlias, TypedDict

SkipReasonCode: TypeAlias = Literal[
    "space_disconnected",
    "space_archived",
    "project_archived",
    "resource_cap",
    "direct_write_conflict",
    "workdir_mode_conflict",
    "memory_pressure",
    "apply_conflict",
    "artifact_only_source_edit_attempt",
    "apply_partial_fail",
    "manual_cancelled",
    "unknown",
]


class SkipReason(TypedDict, total=False):
    code: SkipReasonCode
    message: str
    detail: dict[str, Any]
