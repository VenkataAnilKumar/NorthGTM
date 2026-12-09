# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""
Token blacklist for logout support (H16).

Uses Redis to store revoked token JTIs. Keys: token:blacklist:{jti}
TTL matches remaining token lifetime.
"""

import json
import os

from app.core.environment import env_or_fail
from redis import asyncio as aioredis

_redis: aioredis.Redis | None = None
BLACKLIST_PREFIX = "token:blacklist:"
BLACKLIST_PUBSUB_PREFIX = "token_blacklist:"
BLACKLIST_PUBSUB_CHANNEL = f"{BLACKLIST_PUBSUB_PREFIX}revoked"


def _get_redis() -> aioredis.Redis:
    global _redis
    if _redis is None:
        _redis = aioredis.from_url(env_or_fail("redis_url"), encoding="utf-8", decode_responses=True)
    return _redis


async def is_blacklisted(jti: str) -> bool:
    """Check if token JTI is in blacklist. Fail-closed: reject token if Redis is unavailable."""
    try:
        r = _get_redis()
        key = f"{BLACKLIST_PREFIX}{jti}"
        return await r.exists(key) > 0
    except Exception as e:
        from loguru import logger
        logger.warning(f"Redis blacklist check failed (fail-closed): {e}")
        return True


async def blacklist_token(jti: str, ttl_seconds: int) -> None:
    """
    Add token JTI to blacklist.

    :param jti: JWT ID claim
    :param ttl_seconds: Seconds until token would have expired (blacklist entry TTL)
    """
    if ttl_seconds <= 0:
        return
    try:
        r = _get_redis()
        key = f"{BLACKLIST_PREFIX}{jti}"
        payload = json.dumps({"type": "token_blacklisted", "jti": jti})
        await r.set(key, "1", ex=ttl_seconds)
        await r.publish(BLACKLIST_PUBSUB_CHANNEL, payload)
        await _publish_to_session_redis_if_needed(payload)
    except Exception as e:
        from loguru import logger
        logger.error(f"Redis blacklist_token failed: {e}")


async def _publish_to_session_redis_if_needed(payload: str) -> None:
    auth_redis_url = os.getenv("redis_url")
    session_redis_url = os.getenv("SESSION_REDIS_URL")
    if not session_redis_url or not auth_redis_url or session_redis_url == auth_redis_url:
        return

    session_redis = aioredis.from_url(session_redis_url, encoding="utf-8", decode_responses=True)
    try:
        await session_redis.publish(BLACKLIST_PUBSUB_CHANNEL, payload)
    finally:
        await session_redis.aclose()
