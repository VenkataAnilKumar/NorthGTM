# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Time Phase 11's delete of every account in a Space with 10,000 accounts,
20,000 runs, 20,000 drafts and 10,000 contacts (D-2, ADR 0013).

Times the one-time ``VACUUM`` of a file from before Phase 11, the preview,
and the delete, while three readers each read the first 100 account rows
once a second, as the app's lists poll; prints the slowest read during the
delete. Run from ``backend/``:

    uv run python scripts/time_deletion.py
"""

from __future__ import annotations

import json
import sqlite3
import statistics
import sys
import tempfile
import threading
import time
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.gtm import search_index  # noqa: E402
from app.gtm.deletion import Accounts, GtmDeletions  # noqa: E402
from app.gtm.lists import ListStore  # noqa: E402
from app.gtm.store import GtmStore  # noqa: E402

SPACE = "space_timing"
ACCOUNTS = 10_000
RUNS = 20_000
READERS = 3
READ_EVERY_SECONDS = 1.0

sys.path.insert(0, str(Path(__file__).resolve().parent))
from time_long_lists import result_json  # noqa: E402


def write_file(path: Path) -> None:
    GtmStore(path)
    start = datetime(2026, 1, 1, tzinfo=UTC)
    with sqlite3.connect(path) as db:
        db.row_factory = sqlite3.Row
        runs, items, contacts = [], [], []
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
            request = {"inputs": {"company_domain": domain}}
            runs.append(
                (
                    run_id,
                    json.dumps(request),
                    result_json(run_id, domain, at),
                    at,
                    at,
                    domain,
                )
            )
            items.append((item["id"], run_id, json.dumps(item), at))
        for n in range(ACCOUNTS):
            domain = f"account{n:05}.example"
            contacts.append(
                (
                    f"ct{n}",
                    SPACE,
                    domain,
                    f"h{n}",
                    f"Contact {n}",
                    f"contact{n}@{domain}",
                    "import",
                    start.isoformat(),
                )
            )
        db.executemany(
            "INSERT INTO playbook_runs(id, playbook_id, state, request_json,"
            " result_json, created_at, updated_at, space_id, account_domain)"
            " VALUES (?, 'account-outreach', 'completed', ?, ?, ?, ?,"
            f" '{SPACE}', ?)",  # nosec B608
            runs,
        )
        db.executemany(
            "INSERT INTO review_items(id, run_id, status, item_json,"
            f" created_at, space_id) VALUES (?, ?, 'pending', ?, ?, '{SPACE}')",  # nosec B608
            items,
        )
        db.executemany(
            "INSERT INTO gtm_contacts(id, space_id, domain, hubspot_id, name,"
            " email, import_id, imported_at) VALUES (?,?,?,?,?,?,?,?)",
            contacts,
        )
        search_index.backfill(db, runs=False, rows=True)
        # As a file written before Phase 11: not yet vacuumed.
        db.execute("PRAGMA user_version=0")


def size(path: Path) -> str:
    wal = path.with_name(path.name + "-wal")
    total = path.stat().st_size + (wal.stat().st_size if wal.exists() else 0)
    return f"{total / 1_000_000:.1f} MB"


@contextmanager
def no_saves():
    yield frozenset()


def main() -> None:
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "gtm.sqlite3"
        write_file(path)
        print(f"File before: {size(path)}")
        began = time.perf_counter()
        store = GtmStore(path)
        print(f"{'One-time VACUUM at first open':<40} {_ms(began)}")
        deletions = GtmDeletions(store, no_saves)
        target = Accounts(space_id=SPACE, all_in_space=True)

        began = time.perf_counter()
        preview = deletions.preview_accounts(target)
        print(f"{'Preview':<40} {_ms(began)}")
        print(
            f"  runs {preview.runs}, drafts {preview.drafts},"
            f" contacts {preview.contacts}"
        )

        reads: list[float] = []
        stop = threading.Event()

        def poll() -> None:
            lists = ListStore(store)
            while not stop.is_set():
                read = time.perf_counter()
                lists.account_rows(SPACE, None, None, 100)
                reads.append((time.perf_counter() - read) * 1000)
                stop.wait(READ_EVERY_SECONDS)

        readers = [threading.Thread(target=poll) for _ in range(READERS)]
        for reader in readers:
            reader.start()
        began = time.perf_counter()
        try:
            counts = deletions.delete_accounts(target, "Timing")
        finally:
            took = _ms(began)
            stop.set()
            for reader in readers:
                reader.join()
        print(f"{'Delete every account':<40} {took}")
        print(
            f"  accounts {counts.accounts}, runs {counts.runs},"
            f" drafts {counts.drafts}, contacts {counts.contacts}"
        )
        print(
            f"  reads during it: {len(reads)}, median"
            f" {statistics.median(reads):.1f} ms, slowest {max(reads):.1f} ms"
        )
        print(f"File after: {size(path)}")


def _ms(began: float) -> str:
    return f"{(time.perf_counter() - began) * 1000:9.1f} ms"


if __name__ == "__main__":
    main()
