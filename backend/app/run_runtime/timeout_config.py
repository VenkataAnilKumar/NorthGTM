# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Configuration helpers for optional long-running execution guards."""

from __future__ import annotations

import logging

from app.component.environment import env

logger = logging.getLogger("run_runtime.timeout_config")


def normalize_optional_timeout_seconds(value: float) -> float | None:
    """Return a positive timeout, or ``None`` when the guard is disabled."""

    return float(value) if value > 0 else None


def optional_timeout_seconds_from_env(
    name: str,
    *,
    default: float = 0,
) -> float | None:
    """Read an opt-in timeout whose non-positive value means no hard cap."""

    raw = env(name, str(default))
    try:
        value = float(raw)
    except (TypeError, ValueError):
        logger.warning(
            "Invalid %s value %r; using default %s",
            name,
            raw,
            default,
        )
        value = default
    return normalize_optional_timeout_seconds(value)
