# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""HubSpot connection, imports and stored contacts under ``/gtm``
(ADR 0008). The key is never in a request body or a reply: the app stores it
in the desktop secret store and sends its reference."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Query
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field, StringConstraints

from app.gtm.hubspot import HubSpotError, HubSpotErrorCode
from app.gtm.hubspot_import import (
    KeyUnavailableError,
    NotConnectedError,
    get_hubspot_service,
)
from app.gtm.hubspot_store import (
    HubSpotConnection,
    HubSpotImport,
    ImportNotFoundError,
    ImportRunningError,
    StoredContact,
)
from app.gtm.space_secrets import SecretState
from app.gtm.store import SPACE_ID_PATTERN

router = APIRouter()

SpacePath = Annotated[str, Path(pattern=SPACE_ID_PATTERN)]
Ref = Annotated[str, StringConstraints(min_length=1, max_length=512)]
Domain = Annotated[str, Query(min_length=1, max_length=253)]


def _error(status: int, code: str, message: str, **extra: object):
    return HTTPException(status, {"code": code, "message": message, **extra})


class ConnectionView(BaseModel):
    connection: HubSpotConnection | None
    key_state: SecretState | None = Field(
        default=None, description="Whether the stored key can be read."
    )
    last_import: HubSpotImport | None = Field(
        default=None, description="The newest import, running or not."
    )


class ConnectionBody(BaseModel):
    secret_ref: Ref
    account_scope_digest: Ref


class ConnectionSaved(BaseModel):
    connection: HubSpotConnection
    replaced_secret_ref: str | None = Field(
        default=None,
        description="The key reference this replaced; the app deletes it.",
    )


class StartBody(BaseModel):
    started_by: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=200),
    ]


@router.get("/spaces/{space_id}/hubspot", response_model=ConnectionView)
async def get_connection(space_id: SpacePath):
    service = get_hubspot_service()
    connection = await run_in_threadpool(
        service.hubspot.get_connection, space_id
    )
    last = await run_in_threadpool(service.hubspot.last_import, space_id)
    if connection is None:
        return ConnectionView(connection=None, last_import=last)
    state = await run_in_threadpool(service.key_state, connection)
    return ConnectionView(
        connection=connection, key_state=state, last_import=last
    )


@router.put("/spaces/{space_id}/hubspot", response_model=ConnectionSaved)
async def put_connection(space_id: SpacePath, body: ConnectionBody):
    """Test the key the app just stored (a read of companies and one of
    contacts) and save the connection only if both pass. 422 ``bad_key`` or
    ``missing_scope`` (with ``scope``); 502 ``failed`` or ``rate_limited``;
    503 ``key_unavailable``."""
    try:
        connection, replaced = await run_in_threadpool(
            get_hubspot_service().test_and_save,
            space_id,
            body.secret_ref,
            body.account_scope_digest,
        )
    except HubSpotError as error:
        status = (
            422
            if error.code
            in (HubSpotErrorCode.BAD_KEY, HubSpotErrorCode.MISSING_SCOPE)
            else 502
        )
        raise _error(
            status, error.code.value, error.detail, scope=error.scope
        ) from error
    except KeyUnavailableError as error:
        raise _error(
            503, "key_unavailable", "Couldn't read the HubSpot key."
        ) from error
    return ConnectionSaved(connection=connection, replaced_secret_ref=replaced)


@router.delete("/spaces/{space_id}/hubspot", response_model=ConnectionView)
async def delete_connection(space_id: SpacePath):
    """Cancel a running import, then delete the connection; the reply holds
    what was deleted so the app can delete the key. Accounts and contacts
    stay."""
    removed = await run_in_threadpool(get_hubspot_service().remove, space_id)
    return ConnectionView(connection=removed)


@router.post(
    "/spaces/{space_id}/hubspot/imports",
    response_model=HubSpotImport,
    status_code=202,
)
async def start_import(space_id: SpacePath, body: StartBody):
    """Start an import. 409 ``import_running`` or ``not_connected``; 503
    ``key_unavailable``."""
    try:
        return await run_in_threadpool(
            get_hubspot_service().start, space_id, body.started_by
        )
    except NotConnectedError as error:
        raise _error(409, "not_connected", "Connect HubSpot first.") from error
    except ImportRunningError as error:
        raise _error(
            409, "import_running", "An import is running in this Space."
        ) from error
    except KeyUnavailableError as error:
        raise _error(
            503, "key_unavailable", "Couldn't read the HubSpot key."
        ) from error


@router.get("/hubspot/imports/{import_id}", response_model=HubSpotImport)
async def get_import(import_id: str):
    try:
        return await run_in_threadpool(
            get_hubspot_service().hubspot.get_import, import_id
        )
    except ImportNotFoundError as error:
        raise HTTPException(404, "import not found") from error


@router.post(
    "/hubspot/imports/{import_id}/cancel", response_model=HubSpotImport
)
async def cancel_import(import_id: str):
    """Ask a running import to stop before its next request."""
    try:
        return await run_in_threadpool(get_hubspot_service().cancel, import_id)
    except ImportNotFoundError as error:
        raise HTTPException(404, "import not found") from error


@router.get("/spaces/{space_id}/contacts", response_model=list[StoredContact])
async def list_contacts(space_id: SpacePath, domain: Domain):
    return await run_in_threadpool(
        get_hubspot_service().hubspot.list_contacts, space_id, domain
    )


class ContactsDeleted(BaseModel):
    deleted: int


@router.delete("/spaces/{space_id}/contacts", response_model=ContactsDeleted)
async def delete_contacts(space_id: SpacePath, domain: Domain):
    """Delete an account's stored contacts. 409 ``import_running`` while an
    import runs in the Space."""
    try:
        deleted = await run_in_threadpool(
            get_hubspot_service().hubspot.delete_contacts, space_id, domain
        )
    except ImportRunningError as error:
        raise _error(
            409,
            "import_running",
            "Contacts can't be deleted while a HubSpot import runs in this"
            " Space.",
        ) from error
    return ContactsDeleted(deleted=deleted)
