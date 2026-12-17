# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Deal exports, stage marks, HubSpot deal loads and a digest run's deals
under ``/gtm`` (ADR 0010). Nothing here writes to a CRM."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Query, Response
from fastapi.concurrency import run_in_threadpool
from northgtm_gtm.deals import (
    DealCsvError,
    DealHeader,
    DealMapping,
    SkippedDeal,
    parse_deals_csv,
    read_deal_csv_header,
)
from northgtm_gtm.digest import FigureDeal
from pydantic import BaseModel, Field, StringConstraints

from app.gtm import get_gtm_service
from app.gtm.deals_load import (
    DealLoad,
    LoadRunningError,
    get_deal_load_service,
)
from app.gtm.deals_store import (
    DealExport,
    DealStages,
    ExportNotFoundError,
    StageMarkChange,
    StagesConflictError,
)
from app.gtm.hubspot_import import KeyUnavailableError, NotConnectedError
from app.gtm.store import SPACE_ID_PATTERN

router = APIRouter()

SpacePath = Annotated[str, Path(pattern=SPACE_ID_PATTERN)]
Person = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]

# DealCsvError codes to API codes; ``too_large`` is 413, the rest 422.
CSV_CODES = {
    "too_large": "deal_csv_too_large",
    "too_many_rows": "deal_csv_too_many_rows",
    "not_csv": "deal_csv_not_csv",
    "no_header": "deal_csv_no_header",
    "mapping_incomplete": "deal_mapping_incomplete",
    "mapping_repeats": "deal_mapping_repeats",
    "date_order_needed": "deal_date_order_needed",
    "mixed_currency": "mixed_currency",
}


def _error(status: int, code: str, message: str, **extra: object):
    return HTTPException(status, {"code": code, "message": message, **extra})


def _csv_error(error: DealCsvError) -> HTTPException:
    extra: dict[str, object] = {}
    if error.code == "too_many_rows":
        extra["rows"] = error.rows
    if error.code == "mixed_currency":
        extra["currencies"] = error.currencies
    status = 413 if error.code == "too_large" else 422
    return _error(status, CSV_CODES[error.code], error.message, **extra)


def _deals():
    return get_gtm_service().deals


class CsvHeaderBody(BaseModel):
    text: str


class CsvLoadBody(BaseModel):
    text: str
    file_name: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=255),
    ]
    loaded_by: Person
    mapping: DealMapping


class CsvLoaded(BaseModel):
    export: DealExport
    skipped: list[SkippedDeal]
    new_stages: int = Field(description="Stages this load listed first.")


class HubSpotLoadBody(BaseModel):
    loaded_by: Person


class ExportPage(BaseModel):
    exports: list[DealExport]
    next_cursor: str | None = None


class StagesBody(BaseModel):
    revision: int = Field(ge=0)
    stages: list[StageMarkChange] = Field(max_length=5000)


class DigestDealPage(BaseModel):
    deals: list[FigureDeal]
    next_cursor: int | None = None


@router.post(
    "/spaces/{space_id}/deal-exports/csv/header", response_model=DealHeader
)
async def read_csv_header(space_id: SpacePath, body: CsvHeaderBody):
    """The file's columns, row count, the proposed mapping (the Space's
    saved one first) and the columns whose dates read two ways."""
    saved = await run_in_threadpool(_deals().saved_mapping, space_id)
    try:
        return await run_in_threadpool(read_deal_csv_header, body.text, saved)
    except DealCsvError as error:
        raise _csv_error(error) from error


@router.post("/spaces/{space_id}/deal-exports/csv", response_model=CsvLoaded)
async def load_csv(space_id: SpacePath, body: CsvLoadBody):
    """Store the file's deals as an export and save the mapping. A refused
    file stores nothing."""
    try:
        parsed = await run_in_threadpool(
            parse_deals_csv, body.text, body.mapping
        )
    except DealCsvError as error:
        raise _csv_error(error) from error
    export, added = await run_in_threadpool(
        lambda: _deals().add_export(
            space_id,
            "csv",
            body.file_name,
            body.loaded_by,
            parsed.deals,
            currency=parsed.currency,
            skipped=parsed.skipped,
            mapping=body.mapping,
        )
    )
    return CsvLoaded(export=export, skipped=parsed.skipped, new_stages=added)


@router.post(
    "/spaces/{space_id}/deal-exports/hubspot",
    response_model=DealLoad,
    status_code=202,
)
async def start_hubspot_load(space_id: SpacePath, body: HubSpotLoadBody):
    """Start reading the Space's deals from HubSpot. 409 ``load_running``
    or ``hubspot_not_connected``; 503 ``key_unavailable``."""
    try:
        return await run_in_threadpool(
            get_deal_load_service().start, space_id, body.loaded_by
        )
    except LoadRunningError as error:
        raise _error(
            409, "load_running", "A HubSpot load is running in this Space."
        ) from error
    except NotConnectedError as error:
        raise _error(
            409, "hubspot_not_connected", "Connect HubSpot first."
        ) from error
    except KeyUnavailableError as error:
        raise _error(
            503, "key_unavailable", "Couldn't read the HubSpot key."
        ) from error


@router.get(
    "/spaces/{space_id}/deal-exports/hubspot", response_model=DealLoad | None
)
async def get_hubspot_load(space_id: SpacePath):
    """The Space's latest load since the Brain started, or null."""
    return get_deal_load_service().get(space_id)


@router.delete(
    "/spaces/{space_id}/deal-exports/hubspot", response_model=DealLoad | None
)
async def cancel_hubspot_load(space_id: SpacePath):
    """Stop a running load before its next request; nothing is stored."""
    return get_deal_load_service().cancel(space_id)


@router.get("/spaces/{space_id}/deal-exports", response_model=ExportPage)
async def list_exports(
    space_id: SpacePath,
    cursor: str | None = Query(None, max_length=64),
):
    try:
        exports, following = await run_in_threadpool(
            _deals().list_exports, space_id, cursor
        )
    except ExportNotFoundError as error:
        raise _error(404, "export_not_found", "Export not found.") from error
    return ExportPage(exports=exports, next_cursor=following)


@router.delete("/deal-exports/{export_id}", status_code=204)
async def delete_export(export_id: str):
    """Delete an export and its deals; its digests keep their figures."""
    try:
        await run_in_threadpool(_deals().delete_export, export_id)
    except ExportNotFoundError as error:
        raise _error(404, "export_not_found", "Export not found.") from error
    return Response(status_code=204)


@router.get("/spaces/{space_id}/deal-stages", response_model=DealStages)
async def get_stages(space_id: SpacePath):
    return await run_in_threadpool(_deals().get_stages, space_id)


@router.put("/spaces/{space_id}/deal-stages", response_model=DealStages)
async def save_stages(space_id: SpacePath, body: StagesBody):
    """Save marks; 409 ``revision_conflict`` when they changed since the
    person opened them."""
    try:
        return await run_in_threadpool(
            _deals().save_stages, space_id, body.revision, body.stages
        )
    except StagesConflictError as error:
        raise _error(
            409,
            "revision_conflict",
            "The stages changed since you opened them.",
        ) from error


@router.get(
    "/playbook-runs/{run_id}/digest-deals", response_model=DigestDealPage
)
async def digest_deals(
    run_id: str,
    figure: int = Query(ge=0),
    cursor: int = Query(0, ge=0),
):
    """One figure's deals of a digest run, 100 at a time."""
    deals, following = await run_in_threadpool(
        _deals().digest_deals, run_id, figure, cursor
    )
    return DigestDealPage(deals=deals, next_cursor=following)
