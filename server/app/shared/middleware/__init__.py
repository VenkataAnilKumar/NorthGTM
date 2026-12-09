# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""
v1 middleware layer.

- TraceID: propagates X-Trace-ID through request lifecycle
- CORS: configurable allow_origins from env
- Rate limit: factory for per-route limiters
"""

from app.shared.middleware.cors import get_cors_middleware
from app.shared.middleware.rate_limit import rate_limiter_factory
from app.shared.middleware.trace import TraceIDMiddleware

__all__ = [
    "TraceIDMiddleware",
    "get_cors_middleware",
    "rate_limiter_factory",
]
