# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Time Phase 10's lists on one Space with 10,000 accounts, 20,000 runs and
20,000 review items (L-11, ADR 0012).

Writes the records as a file from before Phase 10 (no ``account_domain``
and no search rows), opens it with the current store to time the one-time
backfill, then times each list the app reads. Run from ``backend/``:

    uv run python scripts/time_long_lists.py
"""

from __future__ import annotations

import json
import sqlite3
import statistics
import sys
import tempfile
import time
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from northgtm_gtm import ReviewStatus  # noqa: E402

from app.auth import require_local_control_principal  # noqa: E402
from app.controller import gtm_controller  # noqa: E402
from app.gtm import service as service_module  # noqa: E402
from app.gtm.lists import ListStore  # noqa: E402
from app.gtm.service import GtmService, default_playbooks_dir  # noqa: E402
from app.gtm.store import GtmStore  # noqa: E402

SPACE = "space_timing"
ACCOUNTS = 10_000
RUNS = 20_000
TRIES = 5


def result_json(run_id: str, domain: str, at: str) -> str:
    claims = [
        {
            "id": f"c{n}",
            "text": f"{domain} claim {n}: opened an office and hired staff",
            "source_ids": ["s1"],
            "quote": "We opened an office.",
            "quote_source_id": "s1",
        }
        for n in range(5)
    ]
    return json.dumps(
        {
            "run_id": run_id,
            "playbook_id": "account-outreach",
            "playbook_version": 1,
            "status": "completed",
            "brief": {
                "account_id": domain,
                "sources": [
                    {
                        "id": "s1",
                        "title": "Home",
                        "origin": "web",
                        "url": f"https://{domain}/",
                        "retrieved_at": at,
                    }
                ],
                "claims": claims,
                "signals": [],
                "unknowns": [{"topic": "Budget"}],
                "produced_by": {
                    "agent": "scout",
                    "agent_version": "1",
                    "created_at": at,
                },
            },
            "draft": {
                "id": f"{run_id}:draft",
                "account_id": domain,
                "contact_id": "ct1",
                "channel": "email",
                "subject": f"Your new office at {domain}",
                "body": "Saw you opened an office. " * 8,
                "claim_ids": ["c1"],
            },
            "checks": [],
            "review_item": None,
        }
    )


def write_old_file(path: Path) -> None:
    """A Phase 9 file: the store's schema without Phase 10's column."""
    GtmStore(path)
    start = datetime(2026, 1, 1, tzinfo=UTC)
    with sqlite3.connect(path) as db:
        db.execute("DROP TABLE gtm_search_rows")
        db.execute("DROP TABLE gtm_account_names")
        db.execute("DROP INDEX playbook_runs_account")
        db.execute("ALTER TABLE playbook_runs DROP COLUMN account_domain")
        runs, items = [], []
        for n in range(RUNS):
            at = (start + timedelta(minutes=n)).isoformat()
            domain = f"account{n % ACCOUNTS:05}.example"
            run_id = f"run{n:05}"
            item = {
                "id": f"{run_id}:review",
                "action": "send_email",
                "subject_id": f"{run_id}:draft",
                "checks": [],
                "status": "pending",
            }
            request = {"inputs": {"company_domain": f"https://www.{domain}/"}}
            runs.append(
                (
                    run_id,
                    json.dumps(request),
                    result_json(run_id, domain, at),
                    at,
                )
            )
            items.append((item["id"], run_id, json.dumps(item), at))
        db.executemany(
            "INSERT INTO playbook_runs(id, playbook_id, state, request_json,"
            " result_json, created_at, updated_at, space_id) VALUES"
            f" (?, 'account-outreach', 'completed', ?, ?, ?, ?, '{SPACE}')",  # nosec B608
            [(r, q, res, at, at) for r, q, res, at in runs],
        )
        db.executemany(
            "INSERT INTO review_items(id, run_id, status, item_json,"
            f" created_at, space_id) VALUES (?, ?, 'pending', ?, ?, '{SPACE}')",  # nosec B608
            items,
        )
        # 2,000 more accounts imported and never researched.
        db.executemany(
            "INSERT INTO accounts(id, space_id, domain, import_id, created_at)"
            " VALUES (?, ?, ?, 'import', ?)",
            [
                (
                    uuid.uuid4().hex[:12],
                    SPACE,
                    f"imported{n:05}.example",
                    start.isoformat(),
                )
                for n in range(2_000)
            ],
        )


def timed(label: str, call) -> None:
    times = []
    for _ in range(TRIES):
        began = time.perf_counter()
        call()
        times.append((time.perf_counter() - began) * 1000)
    print(
        f"{label:<48} median {statistics.median(times):7.1f} ms"
        f"   max {max(times):7.1f} ms"
    )


def main() -> None:
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "gtm.sqlite3"
        write_old_file(path)
        began = time.perf_counter()
        store = GtmStore(path)
        print(
            f"{'Backfill at first open':<48} "
            f"{(time.perf_counter() - began) * 1000:7.1f} ms"
        )
        lists = ListStore(store)
        rows, total = lists.account_rows(SPACE, None, None, 100)
        print(f"Accounts in the Space: {total}; runs: {RUNS}; items: {RUNS}")
        timed(
            "Accounts, first 100 rows",
            lambda: lists.account_rows(SPACE, None, None, 100),
        )
        timed(
            "Accounts, next 100 rows",
            lambda: lists.account_rows(
                SPACE, None, (rows[-1].at.isoformat(), rows[-1].domain), 100
            ),
        )
        timed(
            "Accounts, refresh of 1,000 loaded rows",
            lambda: lists.account_rows(SPACE, None, None, 1000),
        )
        timed(
            "Accounts search 'account01', first 100",
            lambda: lists.account_rows(SPACE, "account01", None, 100),
        )
        timed(
            "Review, pending, first 100",
            lambda: lists.review_page(
                SPACE, False, ReviewStatus.PENDING, None, 100
            ),
        )
        timed(
            "Global search 'office', 20 of each",
            lambda: lists.search(SPACE, "office", 20),
        )
        timed(
            "Global search 'account0999', 20 of each",
            lambda: lists.search(SPACE, "account0999", 20),
        )
        print("Through the API, answer serialised:")
        service_module._service = GtmService(store, default_playbooks_dir())
        app = FastAPI()
        app.include_router(gtm_controller.router)
        app.dependency_overrides[require_local_control_principal] = lambda: (
            None
        )
        with TestClient(app) as client:
            for label, url, params in (
                ("GET /gtm/account-rows, first 100", "/gtm/account-rows", {}),
                (
                    "GET /gtm/account-rows?q=account01",
                    "/gtm/account-rows",
                    {"q": "account01"},
                ),
                (
                    "GET /gtm/review-items/page, first 100",
                    "/gtm/review-items/page",
                    {},
                ),
                ("GET /gtm/search?q=office", "/gtm/search", {"q": "office"}),
            ):
                timed(
                    label,
                    lambda url=url, params=params: client.get(
                        url, params={"space_id": SPACE, **params}
                    ).raise_for_status(),
                )


if __name__ == "__main__":
    main()
