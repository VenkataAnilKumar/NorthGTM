# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""GTM playbook runs and the human review queue, hosted by the local Brain.

Everything here is read-only toward the outside world: research tools only
read pages and search results, and an approval records a decision without
sending anything.
"""

from app.gtm.fetch_tool import OpenedUrls, build_fetch_tool
from app.gtm.service import (
    GtmService,
    ModelSettings,
    StartRunRequest,
    get_gtm_service,
)
from app.gtm.store import GtmStore, RunRecord, RunState

__all__ = [
    "GtmService",
    "GtmStore",
    "ModelSettings",
    "OpenedUrls",
    "RunRecord",
    "RunState",
    "StartRunRequest",
    "build_fetch_tool",
    "get_gtm_service",
]
