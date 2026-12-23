# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Deal exports, the deals CSV mapping, stage marks and digest deals in the
GTM store (ADR 0010). Each change is one ``BEGIN IMMEDIATE`` transaction."""

from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Literal

from northgtm_gtm.deals import Deal, DealMapping, SkippedDeal, StageMark
from northgtm_gtm.digest import ExportRef, FigureDeal
from pydantic import BaseModel, Field

from app.gtm.hubspot_store import _Transaction
from app.gtm.store import GtmStore, RunState

DIGEST_PLAYBOOK = "pipeline-digest"
EXPORTS_PAGE = 100
DIGEST_DEALS_PAGE = 100

ExportSource = Literal["csv", "hubspot"]


class ExportNotFoundError(LookupError):
    pass


class StagesConflictError(RuntimeError):
    """The stage marks changed since the person opened them."""


class LatestDigest(BaseModel):
    run_id: str
    state: RunState


class DealExport(BaseModel):
    id: str
    space_id: str
    source: ExportSource
    name: str = Field(description="The file name, or HubSpot.")
    loaded_at: datetime
    loaded_by: str
    currency: str | None = None
    deal_count: int
    pipeline_count: int
    missing_amount: int
    missing_close_date: int
    latest_digest: LatestDigest | None = Field(
        default=None, description="The newest digest run of this export."
    )

    def ref(self) -> ExportRef:
        return ExportRef(
            id=self.id,
            name=self.name,
            source=self.source,
            loaded_at=self.loaded_at,
            currency=self.currency,
        )


class DealStage(BaseModel):
    pipeline: str
    stage: str
    mark: StageMark
    marked: bool = Field(
        description="False until a person saves a mark for the stage."
    )


class DealStages(BaseModel):
    stages: list[DealStage]
    revision: int


class StageMarkChange(BaseModel):
    pipeline: str
    stage: str
    mark: StageMark


def _now() -> datetime:
    return datetime.now(UTC)


def _export(row: sqlite3.Row) -> DealExport:
    latest = None
    if row["digest_run_id"] is not None:
        latest = LatestDigest(
            run_id=row["digest_run_id"], state=row["digest_state"]
        )
    return DealExport(
        id=row["id"],
        space_id=row["space_id"],
        source=row["source"],
        name=row["name"],
        loaded_at=datetime.fromisoformat(row["loaded_at"]),
        loaded_by=row["loaded_by"],
        currency=row["currency"],
        deal_count=row["deal_count"],
        pipeline_count=row["pipeline_count"],
        missing_amount=row["missing_amount"],
        missing_close_date=row["missing_close_date"],
        latest_digest=latest,
    )


# The newest digest run of each export, found by its ``inputs.export``.
_EXPORT_SELECT = """
SELECT e.*, (
    SELECT r.id FROM playbook_runs r
    WHERE r.playbook_id = ? AND r.space_id = e.space_id
      AND json_extract(r.request_json, '$.inputs.export') = e.id
    ORDER BY r.created_at DESC, r.rowid DESC LIMIT 1
) AS digest_run_id, (
    SELECT r.state FROM playbook_runs r
    WHERE r.playbook_id = ? AND r.space_id = e.space_id
      AND json_extract(r.request_json, '$.inputs.export') = e.id
    ORDER BY r.created_at DESC, r.rowid DESC LIMIT 1
) AS digest_state
FROM gtm_deal_exports e
"""


def _deal(row: sqlite3.Row) -> Deal:
    return Deal(
        row=row["row"],
        deal_id=row["deal_id"],
        name=row["name"],
        pipeline=row["pipeline"],
        stage=row["stage"],
        amount=Decimal(row["amount"]) if row["amount"] is not None else None,
        close_date=(
            date.fromisoformat(row["close_date"])
            if row["close_date"] is not None
            else None
        ),
        stage_mark=row["stage_mark"],
    )


class DealStore:
    def __init__(self, store: GtmStore) -> None:
        self._store = store

    def _write(self):
        return _Transaction(self._store)

    # -- mapping -------------------------------------------------------
    def saved_mapping(self, space_id: str) -> DealMapping | None:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT mapping_json FROM gtm_deal_settings WHERE space_id=?",
                (space_id,),
            ).fetchone()
        if row is None or row["mapping_json"] is None:
            return None
        return DealMapping.model_validate_json(row["mapping_json"])

    # -- exports -------------------------------------------------------
    def add_export(
        self,
        space_id: str,
        source: ExportSource,
        name: str,
        loaded_by: str,
        deals: list[Deal],
        *,
        currency: str | None,
        skipped: list[SkippedDeal],
        mapping: DealMapping | None = None,
    ) -> tuple[DealExport, int]:
        """Store an export and its deals; for a CSV, also its mapping and
        the stages not listed yet (as open, not marked). Returns the export
        and how many stages it added."""
        export_id = uuid.uuid4().hex[:12]
        now = _now()
        pipelines = {deal.pipeline for deal in deals}
        with self._write() as db:
            db.execute(
                "INSERT INTO gtm_deal_exports(id, space_id, source, name,"
                " loaded_at, loaded_by, currency, deal_count, pipeline_count,"
                " missing_amount, missing_close_date, skipped_json)"
                " VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                (
                    export_id,
                    space_id,
                    source,
                    name,
                    now.isoformat(),
                    loaded_by,
                    currency,
                    len(deals),
                    len(pipelines),
                    sum(deal.amount is None for deal in deals),
                    sum(deal.close_date is None for deal in deals),
                    json.dumps(
                        [item.model_dump(mode="json") for item in skipped]
                    ),
                ),
            )
            db.executemany(
                "INSERT INTO gtm_deals(export_id, row, deal_id, name,"
                " pipeline, stage, amount, close_date, stage_mark, position)"
                " VALUES (?,?,?,?,?,?,?,?,?,?)",
                (
                    (
                        export_id,
                        deal.row,
                        deal.deal_id,
                        deal.name,
                        deal.pipeline,
                        deal.stage,
                        str(deal.amount) if deal.amount is not None else None,
                        deal.close_date.isoformat()
                        if deal.close_date is not None
                        else None,
                        deal.stage_mark.value
                        if deal.stage_mark is not None
                        else None,
                        position,
                    )
                    for position, deal in enumerate(deals)
                ),
            )
            added = 0
            if source == "csv":
                added = self._add_stages(db, space_id, deals, now)
                self._save_settings(db, space_id, mapping, bump=added > 0)
        return self.get_export(export_id), added

    @staticmethod
    def _add_stages(
        db: sqlite3.Connection,
        space_id: str,
        deals: list[Deal],
        now: datetime,
    ) -> int:
        (position,) = db.execute(
            "SELECT COALESCE(MAX(position), -1) FROM gtm_deal_stages"
            " WHERE space_id=?",
            (space_id,),
        ).fetchone()
        added = 0
        for key in dict.fromkeys((d.pipeline, d.stage) for d in deals):
            position += 1
            added += db.execute(
                "INSERT OR IGNORE INTO gtm_deal_stages(space_id, pipeline,"
                " stage, mark, marked, first_seen_at, position)"
                " VALUES (?,?,?,?,0,?,?)",
                (
                    space_id,
                    key[0],
                    key[1],
                    StageMark.OPEN.value,
                    now.isoformat(),
                    position,
                ),
            ).rowcount
        return added

    @staticmethod
    def _save_settings(
        db: sqlite3.Connection,
        space_id: str,
        mapping: DealMapping | None,
        *,
        bump: bool,
    ) -> int:
        """Write the mapping (when given) and return the stages revision,
        raised by one when ``bump``."""
        row = db.execute(
            "SELECT mapping_json, revision FROM gtm_deal_settings"
            " WHERE space_id=?",
            (space_id,),
        ).fetchone()
        revision = (row["revision"] if row else 0) + (1 if bump else 0)
        mapping_json = (
            mapping.model_dump_json()
            if mapping is not None
            else (row["mapping_json"] if row else None)
        )
        db.execute(
            "INSERT INTO gtm_deal_settings(space_id, mapping_json, revision,"
            " updated_at) VALUES (?,?,?,?) ON CONFLICT(space_id) DO UPDATE"
            " SET mapping_json=excluded.mapping_json,"
            " revision=excluded.revision, updated_at=excluded.updated_at",
            (space_id, mapping_json, revision, _now().isoformat()),
        )
        return revision

    def get_export(self, export_id: str) -> DealExport:
        with self._store._connect() as db:
            row = db.execute(
                _EXPORT_SELECT + " WHERE e.id=?",
                (DIGEST_PLAYBOOK, DIGEST_PLAYBOOK, export_id),
            ).fetchone()
        if row is None:
            raise ExportNotFoundError(export_id)
        return _export(row)

    def skipped(self, export_id: str) -> list[SkippedDeal]:
        with self._store._connect() as db:
            row = db.execute(
                "SELECT skipped_json FROM gtm_deal_exports WHERE id=?",
                (export_id,),
            ).fetchone()
        if row is None:
            raise ExportNotFoundError(export_id)
        return [
            SkippedDeal.model_validate(item) for item in json.loads(row[0])
        ]

    def list_exports(
        self, space_id: str, cursor: str | None = None
    ) -> tuple[list[DealExport], str | None]:
        """Exports newest first, ``EXPORTS_PAGE`` at a time; ``cursor`` is
        the last export id of the page before."""
        where, args = "WHERE e.space_id=?", [space_id]
        if cursor:
            with self._store._connect() as db:
                last = db.execute(
                    "SELECT loaded_at, rowid FROM gtm_deal_exports"
                    " WHERE id=? AND space_id=?",
                    (cursor, space_id),
                ).fetchone()
            if last is None:
                raise ExportNotFoundError(cursor)
            where += (
                " AND (e.loaded_at < ? OR (e.loaded_at = ? AND e.rowid < ?))"
            )
            args += [last[0], last[0], last[1]]
        with self._store._connect() as db:
            rows = db.execute(
                _EXPORT_SELECT
                + f" {where} ORDER BY e.loaded_at DESC, e.rowid DESC LIMIT ?",
                [DIGEST_PLAYBOOK, DIGEST_PLAYBOOK, *args, EXPORTS_PAGE + 1],
            ).fetchall()
        exports = [_export(row) for row in rows[:EXPORTS_PAGE]]
        more = len(rows) > EXPORTS_PAGE
        return exports, (exports[-1].id if more else None)

    def delete_export(self, export_id: str) -> None:
        """Delete an export and its deals; digests made from it keep their
        own figures and deals."""
        with self._write() as db:
            deleted = db.execute(
                "DELETE FROM gtm_deal_exports WHERE id=?", (export_id,)
            ).rowcount
        if not deleted:
            raise ExportNotFoundError(export_id)

    def deals(self, export_id: str) -> list[Deal]:
        with self._store._connect() as db:
            rows = db.execute(
                "SELECT * FROM gtm_deals WHERE export_id=? ORDER BY position",
                (export_id,),
            ).fetchall()
        return [_deal(row) for row in rows]

    def previous_export(self, export: DealExport) -> DealExport | None:
        """The newest export from the same source in the Space loaded
        before ``export``."""
        with self._store._connect() as db:
            row = db.execute(
                _EXPORT_SELECT + " WHERE e.space_id=? AND e.source=?"  # nosec B608
                " AND (e.loaded_at < ? OR (e.loaded_at = ? AND e.rowid <"
                " (SELECT rowid FROM gtm_deal_exports WHERE id=?)))"
                " ORDER BY e.loaded_at DESC, e.rowid DESC LIMIT 1",
                (
                    DIGEST_PLAYBOOK,
                    DIGEST_PLAYBOOK,
                    export.space_id,
                    export.source,
                    export.loaded_at.isoformat(),
                    export.loaded_at.isoformat(),
                    export.id,
                ),
            ).fetchone()
        return _export(row) if row is not None else None

    # -- stages --------------------------------------------------------
    def get_stages(self, space_id: str) -> DealStages:
        with self._store._connect() as db:
            return self._stages(db, space_id)

    @staticmethod
    def _stages(db: sqlite3.Connection, space_id: str) -> DealStages:
        rows = db.execute(
            "SELECT pipeline, stage, mark, marked FROM gtm_deal_stages"
            " WHERE space_id=? ORDER BY position",
            (space_id,),
        ).fetchall()
        revision = db.execute(
            "SELECT revision FROM gtm_deal_settings WHERE space_id=?",
            (space_id,),
        ).fetchone()
        return DealStages(
            stages=[
                DealStage(
                    pipeline=row["pipeline"],
                    stage=row["stage"],
                    mark=row["mark"],
                    marked=bool(row["marked"]),
                )
                for row in rows
            ],
            revision=revision[0] if revision else 0,
        )

    def marks(self, space_id: str) -> dict[tuple[str, str], StageMark]:
        return {
            (stage.pipeline, stage.stage): stage.mark
            for stage in self.get_stages(space_id).stages
        }

    def save_stages(
        self, space_id: str, revision: int, changes: list[StageMarkChange]
    ) -> DealStages:
        """Save marks for listed stages; each saved stage counts as marked.
        Raises StagesConflictError when ``revision`` is stale. A stage not
        listed in the Space is ignored."""
        with self._write() as db:
            current = self._stages(db, space_id).revision
            if revision != current:
                raise StagesConflictError(space_id)
            for change in changes:
                db.execute(
                    "UPDATE gtm_deal_stages SET mark=?, marked=1"
                    " WHERE space_id=? AND pipeline=? AND stage=?",
                    (
                        change.mark.value,
                        space_id,
                        change.pipeline,
                        change.stage,
                    ),
                )
            self._save_settings(db, space_id, None, bump=True)
            return self._stages(db, space_id)

    # -- digest deals --------------------------------------------------
    def digest_deals(
        self, run_id: str, figure: int, cursor: int = 0
    ) -> tuple[list[FigureDeal], int | None]:
        """One figure's deals of a digest run, ``DIGEST_DEALS_PAGE`` at a
        time from position ``cursor``; the next cursor or None."""
        with self._store._connect() as db:
            rows = db.execute(
                "SELECT deal_json FROM gtm_digest_deals"
                " WHERE run_id=? AND figure=? AND position>=?"
                " ORDER BY position LIMIT ?",
                (run_id, figure, cursor, DIGEST_DEALS_PAGE + 1),
            ).fetchall()
        deals = [
            FigureDeal.model_validate_json(row[0])
            for row in rows[:DIGEST_DEALS_PAGE]
        ]
        more = len(rows) > DIGEST_DEALS_PAGE
        return deals, (cursor + DIGEST_DEALS_PAGE if more else None)

    def all_digest_deals(
        self, run_id: str, figures: int
    ) -> list[list[FigureDeal]]:
        """Every deal of each of a digest run's ``figures``, in figure
        order; a figure with none gets an empty list."""
        with self._store._connect() as db:
            rows = db.execute(
                "SELECT figure, deal_json FROM gtm_digest_deals"
                " WHERE run_id=? ORDER BY figure, position",
                (run_id,),
            ).fetchall()
        found: list[list[FigureDeal]] = [[] for _ in range(figures)]
        for row in rows:
            found[row["figure"]].append(
                FigureDeal.model_validate_json(row["deal_json"])
            )
        return found


__all__ = [
    "DIGEST_PLAYBOOK",
    "DealExport",
    "DealStage",
    "DealStages",
    "DealStore",
    "ExportNotFoundError",
    "LatestDigest",
    "StageMarkChange",
    "StagesConflictError",
]
