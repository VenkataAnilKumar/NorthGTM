# ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""Authenticated local API for Session links: which Session is about which
account. Mounted under ``/gtm`` by the GTM controller."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response
from fastapi.concurrency import run_in_threadpool

from app.auth import require_local_control_principal
from app.gtm.session_links import (
    CreateSessionLinkRequest,
    SessionLink,
    SessionLinkKind,
    get_session_link_store,
)

router = APIRouter(
    prefix="/session-links",
    dependencies=[Depends(require_local_control_principal)],
)


@router.post("", status_code=201, response_model=SessionLink)
async def create_session_link(body: CreateSessionLinkRequest):
    """Link a Session to an account. Linking it again is harmless."""
    return await run_in_threadpool(get_session_link_store().create, body)


@router.post("/delete", status_code=204, response_class=Response)
async def delete_session_link(body: CreateSessionLinkRequest):
    """Remove a link whose Session was never created (the server refused
    it). Removing a link that is not there is harmless."""
    await run_in_threadpool(get_session_link_store().delete, body)
    return Response(status_code=204)


@router.get("", response_model=list[SessionLink])
async def list_session_links(
    space_id: str | None = Query(None, min_length=1, max_length=200),
    kind: SessionLinkKind | None = None,
    ref: str | None = Query(None, min_length=1, max_length=253),
    limit: int = Query(500, ge=1, le=1000),
):
    return await run_in_threadpool(
        lambda: get_session_link_store().list_links(
            space_id=space_id, kind=kind, ref=ref, limit=limit
        )
    )
