# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""
Trace ID middleware.

Reads X-Trace-ID from request header (or generates UUID v4), injects into
request.state and contextvars, and adds to response headers.
"""

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from app.shared.context import (
    ensure_trace_id,
    set_trace_id,
    get_trace_id,
)

TRACE_HEADER = "X-Trace-ID"


class TraceIDMiddleware(BaseHTTPMiddleware):
    """ASGI middleware that propagates X-Trace-ID through the request lifecycle."""

    async def dispatch(self, request: Request, call_next):
        incoming = request.headers.get(TRACE_HEADER)
        trace_id = ensure_trace_id(incoming)
        set_trace_id(trace_id)

        request.state.trace_id = trace_id

        response = await call_next(request)

        if TRACE_HEADER not in response.headers:
            response.headers[TRACE_HEADER] = trace_id

        return response
