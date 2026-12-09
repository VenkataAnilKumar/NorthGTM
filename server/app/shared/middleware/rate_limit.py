# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""
Rate limiter factory for per-route limiting.

Uses fastapi-limiter (initialized by main app lifespan).
Provides convenient factory for common limits: login, register, webhook.
"""

from collections.abc import Awaitable, Callable

from fastapi import Depends
from fastapi_limiter.depends import RateLimiter


def rate_limiter_factory(
    times: int = 10,
    seconds: int = 60,
    identifier: Callable[..., Awaitable[str]] | None = None,
) -> Callable:
    """
    Create a RateLimiter dependency with given limits.

    :param times: Max requests allowed in the window
    :param seconds: Window size in seconds
    :return: FastAPI Depends-compatible callable
    """
    return Depends(RateLimiter(times=times, seconds=seconds, identifier=identifier))


# Predefined limiters for common use cases
login_rate_limiter = rate_limiter_factory(times=5, seconds=60)
register_rate_limiter = rate_limiter_factory(times=3, seconds=60)
webhook_rate_limiter = rate_limiter_factory(times=10, seconds=60)
install_rate_limiter = rate_limiter_factory(times=10, seconds=60)
