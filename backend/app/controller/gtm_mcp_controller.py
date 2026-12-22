# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""``/gtm/mcp``: the MCP server's settings, token, allowed Spaces, the
runtime the open app hands over, and the call log (ADR 0014). Included at
the end of ``gtm_controller``, under its local-control capability."""

from __future__ import annotations

import functools
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Query, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field, StringConstraints

from app.gtm.mcp_server import McpServer, Runtime, Status
from app.gtm.mcp_store import (
    MAX_DAILY_LIMIT,
    MAX_PORT,
    MIN_DAILY_LIMIT,
    MIN_PORT,
    McpCall,
    McpStore,
)
from app.gtm.search_tool import SearchSettings
from app.gtm.service import ModelSettings, get_gtm_service
from app.gtm.store import SpaceId

router = APIRouter(prefix="/mcp")

AccountDigest = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]


@functools.cache
def get_mcp_server() -> McpServer:
    server: McpServer

    def register(mcp) -> None:
        # Here, not at the top: the tools use the /gtm handlers, whose
        # module includes this router.
        from app.controller import gtm_mcp_tools

        gtm_mcp_tools.register(server, mcp)

    server = McpServer(McpStore(get_gtm_service().store), register)
    return server


class TokenInfo(BaseModel):
    last4: str
    created_at: datetime


class McpSettingsView(BaseModel):
    enabled: bool
    port: int
    daily_limit: int
    space_ids: list[str]
    token: TokenInfo | None = None
    used_today: int
    status: Status


class SettingsBody(BaseModel):
    account_scope_digest: AccountDigest
    enabled: bool
    port: int = Field(ge=MIN_PORT, le=MAX_PORT)
    daily_limit: int = Field(ge=MIN_DAILY_LIMIT, le=MAX_DAILY_LIMIT)


class AccountBody(BaseModel):
    account_scope_digest: AccountDigest


class SpacesBody(BaseModel):
    account_scope_digest: AccountDigest
    space_ids: list[SpaceId] = Field(max_length=1000)


class RuntimeSpace(BaseModel):
    id: SpaceId
    # As long as the platform server's Space names.
    name: Annotated[str, StringConstraints(max_length=255)]


class RuntimeBody(BaseModel):
    account_scope_digest: AccountDigest
    spaces: list[RuntimeSpace] = Field(max_length=1000)
    model: ModelSettings | None = None
    search: SearchSettings | None = None


class NewToken(BaseModel):
    token: str = Field(description="Shown only in this reply.")
    last4: str
    created_at: datetime


class CallPage(BaseModel):
    calls: list[McpCall]
    next_after: str | None = None


def _view(account: str) -> McpSettingsView:
    server = get_mcp_server()
    store = server.store
    settings = store.settings(account)
    return McpSettingsView(
        enabled=settings.enabled,
        port=settings.port,
        daily_limit=settings.daily_limit,
        space_ids=store.spaces(account),
        token=TokenInfo(
            last4=settings.token_last4,
            created_at=settings.token_created_at,
        )
        if settings.has_token
        else None,
        used_today=store.used_today(account),
        status=server.status(settings.port, settings.enabled),
    )


@router.get("", response_model=McpSettingsView)
async def get_settings(account_scope_digest: AccountDigest):
    return await run_in_threadpool(_view, account_scope_digest)


@router.put("", response_model=McpSettingsView)
async def save_settings(body: SettingsBody):
    server = get_mcp_server()
    await run_in_threadpool(
        server.store.save_settings,
        body.account_scope_digest,
        body.enabled,
        body.port,
        body.daily_limit,
    )
    await server.apply()
    return await run_in_threadpool(_view, body.account_scope_digest)


@router.post("/token", response_model=NewToken)
async def new_token(body: AccountBody):
    token, settings = await run_in_threadpool(
        get_mcp_server().store.new_token, body.account_scope_digest
    )
    return NewToken(
        token=token,
        last4=settings.token_last4,
        created_at=settings.token_created_at,
    )


@router.put("/spaces", response_model=McpSettingsView)
async def save_spaces(body: SpacesBody):
    await run_in_threadpool(
        get_mcp_server().store.set_spaces,
        body.account_scope_digest,
        body.space_ids,
    )
    return await run_in_threadpool(_view, body.account_scope_digest)


@router.put("/runtime", status_code=204, response_class=Response)
async def put_runtime(body: RuntimeBody):
    """The signed-in account, its active Spaces, and, while its MCP server
    is on, the model and search selected now. Held in memory only; lapses
    after 90 seconds without a refresh."""
    server = get_mcp_server()
    spaces = {space.id: space.name for space in body.spaces}
    await run_in_threadpool(
        server.store.keep_spaces, body.account_scope_digest, set(spaces)
    )
    server.runtimes.put(
        Runtime(
            account=body.account_scope_digest,
            spaces=spaces,
            model=body.model,
            search=body.search,
        )
    )
    await server.apply()


@router.delete("/runtime", status_code=204, response_class=Response)
async def clear_runtime():
    get_mcp_server().runtimes.clear()


@router.get("/calls", response_model=CallPage)
async def list_calls(
    account_scope_digest: AccountDigest,
    after: str | None = Query(None, max_length=300),
    limit: int = Query(100, ge=1, le=100),
):
    from app.controller.gtm_controller import parse_cursor

    calls = await run_in_threadpool(
        get_mcp_server().store.calls,
        account_scope_digest,
        parse_cursor(after),
        limit,
    )
    last = calls[-1] if len(calls) == limit else None
    return CallPage(
        calls=calls,
        next_after=f"{last.at.isoformat()}|{last.id}" if last else None,
    )


async def start_at_boot() -> None:
    """At Brain start: listen on the most recently enabled port, so an
    agent hears "still starting" until the app's first runtime."""
    await get_mcp_server().apply()


async def stop() -> None:
    await get_mcp_server().close()
