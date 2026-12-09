# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Lazy process-owned RunCoordinator runtime."""

from app.run_runtime.coordinator import RunCoordinator

_default_run_coordinator: RunCoordinator | None = None
_process_shutting_down = False


def mark_process_shutting_down() -> None:
    """Work cancelled from here on is recorded by restart recovery."""
    global _process_shutting_down
    _process_shutting_down = True


def process_shutting_down() -> bool:
    return _process_shutting_down


def get_default_run_coordinator() -> RunCoordinator:
    global _default_run_coordinator
    if _default_run_coordinator is None:
        _default_run_coordinator = RunCoordinator()
    return _default_run_coordinator


async def close_default_run_coordinator() -> None:
    global _default_run_coordinator
    coordinator = _default_run_coordinator
    _default_run_coordinator = None
    if coordinator is not None:
        await coordinator.close()
