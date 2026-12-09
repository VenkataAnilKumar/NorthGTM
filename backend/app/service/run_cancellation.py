# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Durable terminal transition for compatibility-generator Stop actions."""

from __future__ import annotations

from typing import Any

from app.run_context import RunContext
from app.run_runtime import get_default_run_coordinator


async def cancel_current_turn_durable(task_lock: Any) -> bool:
    context = getattr(task_lock, "run_context", None)
    if not isinstance(context, RunContext):
        return False
    await get_default_run_coordinator().complete_cancelled_turn(
        context.run_id,
        request_id=f"user-stop:{context.run_id}",
        reason="user_stopped_turn",
    )
    return True
