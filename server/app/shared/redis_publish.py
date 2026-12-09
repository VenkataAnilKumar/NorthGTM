# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""
Trace-aware Redis pub/sub publish helper.

When publishing events from v1 code, use publish_with_trace to inject trace_id
into the event payload. Old code paths continue to use app.core.redis_utils directly.
"""

from app.shared.context import get_trace_id


def inject_trace_into_event(event_data: dict) -> dict:
    """Add trace_id to event_data if not present. Use before publishing."""
    data = dict(event_data)
    if "trace_id" not in data:
        data["trace_id"] = get_trace_id() or ""
    return data
