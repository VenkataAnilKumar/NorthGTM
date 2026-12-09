# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

import logging

from fastapi import APIRouter, Depends, HTTPException

from app.auth import require_local_control_if_configured
from app.service.mcp_config import (
    add_mcp,
    read_mcp_config,
    remove_mcp,
    update_mcp,
)

router = APIRouter(dependencies=[Depends(require_local_control_if_configured)])
mcp_logger = logging.getLogger("mcp_controller")


@router.get("/mcp/list")
def mcp_list() -> dict:
    """List all MCP servers (global config)."""
    return read_mcp_config()


@router.post("/mcp/install")
def mcp_install(body: dict) -> dict:
    """Install/add MCP server to global config. Body: { name, mcp }."""
    name = body.get("name")
    mcp = body.get("mcp")
    if not name:
        raise HTTPException(status_code=400, detail="name is required")
    if not mcp or not isinstance(mcp, dict):
        raise HTTPException(status_code=400, detail="mcp object is required")
    add_mcp(str(name).strip(), mcp)
    mcp_logger.info("MCP installed: %s", name)
    return {"success": True}


@router.delete("/mcp/{name}")
def mcp_remove(name: str) -> dict:
    """Remove MCP server from global config."""
    remove_mcp(name)
    mcp_logger.info("MCP removed: %s", name)
    return {"success": True}


@router.put("/mcp/{name}")
def mcp_update(name: str, mcp: dict) -> dict:
    """Update MCP server in global config. Body is the mcp config object."""
    update_mcp(name, mcp)
    mcp_logger.info("MCP updated: %s", name)
    return {"success": True}
