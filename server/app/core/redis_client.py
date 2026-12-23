# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Redis connections.

`memory://` keeps the data in this process, for the installed app, which has no
Redis. It needs the `desktop` extra and a server that runs as one process.
"""

import functools
from typing import Any

import redis
from redis import asyncio as aioredis

MEMORY_URL = "memory://"


@functools.cache
def _memory_server():
    import fakeredis

    return fakeredis.FakeServer()


def connect(url: str, **options: Any) -> redis.Redis:
    if url != MEMORY_URL:
        return redis.from_url(url, decode_responses=True, **options)
    import fakeredis

    return fakeredis.FakeRedis(server=_memory_server(), decode_responses=True)


def connect_async(url: str, **options: Any) -> aioredis.Redis:
    if url != MEMORY_URL:
        return aioredis.from_url(url, encoding="utf-8", decode_responses=True, **options)
    import fakeredis

    return fakeredis.FakeAsyncRedis(server=_memory_server(), decode_responses=True)
