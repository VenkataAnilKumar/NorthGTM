# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""
Shared sync Redis client for v1 (CreditsService idempotency, etc).

Reuse connection instead of creating new one per call.
Uses same redis_url as app.core.database.redis (async).
"""

from redis import Redis

from app.core.environment import env_or_fail

_redis_sync: Redis | None = None


def get_redis_sync() -> Redis:
    """Get shared sync Redis client. Lazy init, reused across calls."""
    global _redis_sync
    if _redis_sync is None:
        _redis_sync = Redis.from_url(
            env_or_fail("redis_url"),
            decode_responses=True,
        )
    return _redis_sync
