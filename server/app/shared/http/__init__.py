# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""
v1 HTTP client with automatic X-Trace-ID injection.
"""

from app.shared.http.client import trace_httpx_client, trace_httpx_post, trace_httpx_get

__all__ = [
    "trace_httpx_client",
    "trace_httpx_post",
    "trace_httpx_get",
]
