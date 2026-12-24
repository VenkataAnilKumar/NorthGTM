# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

import logging
import os

from fastapi import APIRouter, Query
from pydantic import BaseModel

from app.component.environment import env
from app.router_layer.hands_resolver import get_environment_hands
from app.utils.browser_launcher import _is_cdp_available, is_cdp_url_available

logger = logging.getLogger("health_controller")

router = APIRouter(tags=["Health"])


class HealthResponse(BaseModel):
    status: str
    service: str
    process_id: int
    capabilities: dict | None = None


@router.get("/health", name="health check", response_model=HealthResponse)
async def health_check(detail: bool = Query(False)):
    """Health check endpoint for verifying backend
    is ready to accept requests."""
    logger.debug("Health check requested")
    response = HealthResponse(
        status="ok", service="northgtm", process_id=os.getpid()
    )
    if detail:
        hands = get_environment_hands()
        capabilities = hands.get_capability_manifest()
        cdp_url = env("NORTHGTM_CDP_URL", "").strip()
        if cdp_url:
            cdp_reachable = is_cdp_url_available(cdp_url)
        else:
            try:
                browser_port = int(env("browser_port", "9222"))
            except ValueError:
                browser_port = 9222
            cdp_reachable = _is_cdp_available(browser_port)
        capabilities["browser_cdp_reachable"] = cdp_reachable
        response.capabilities = capabilities
    logger.debug(
        "Health check completed",
        extra={
            "status": response.status,
            "service": response.service,
            "detail": detail,
        },
    )
    return response
