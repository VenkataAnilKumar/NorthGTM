# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from app.core.environment import env

LOCAL_FILE_OPS_DISABLED_MESSAGE = "Folder Space local file operations are disabled on this server"


def _truthy(value: str | None) -> bool:
    return str(value or "").strip().lower() in {"1", "true", "yes", "on"}


def local_file_operations_enabled() -> bool:
    """Whether this server may touch host paths for folder-backed Spaces."""

    return _truthy(env("SPACE_LOCAL_FILE_OPERATIONS_ENABLED", "false"))


def assert_local_file_operations_enabled() -> None:
    if not local_file_operations_enabled():
        raise ValueError(LOCAL_FILE_OPS_DISABLED_MESSAGE)
