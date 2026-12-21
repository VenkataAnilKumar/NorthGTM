# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Phase 10: paged lists, counts and search rows (ADR 0012)."""

import json
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from northgtm_gtm import (
    ActionKind,
    CheckResult,
    Draft,
    ImportRow,
    OutputEdit,
    PlaybookRun,
    ResearchBrief,
    ReviewItem,
    ReviewStatus,
    RunStatus,
    approve,
)

from app.auth import require_local_control_principal
from app.controller import gtm_controller
from app.exception.handler import register_exception_handlers
from app.gtm import search_index, service as service_module
from app.gtm.campaigns import CampaignStore
from app.gtm.hubspot_store import HubSpotStore
from app.gtm.lists import ListStore
from app.gtm.service import GtmService, default_playbooks_dir
from app.gtm.store import GtmStore

NOW = datetime(2026, 12, 20, tzinfo=UTC)
SPACE = "space_a"


def brief(domain: str, *claims: str) -> ResearchBrief:
    return ResearchBrief.model_validate(
        {
            "account_id": domain,
            "sources": [
                {
                    "id": "s1",
                    "title": "Home",
                    "origin": "web",
                    "url": f"https://{domain}/",
                    "retrieved_at": NOW,
                }
            ],
            "claims": [
                {"id": f"c{n}", "text": text, "source_ids": ["s1"]}
                for n, text in enumerate(claims, 1)
            ],
            "unknowns": [{"topic": "Budget"}],
            "produced_by": {
                "agent": "x",
                "agent_version": "0",
                "created_at": NOW,
            },
        }
    )


def draft(domain: str, subject: str | None, body: str) -> Draft:
    return Draft(
        id="d1",
        account_id=domain,
        contact_id="ct1",
        channel="email",
        subject=subject,
        body=body,
    )


def result(
    run_id, domain, *claims, subject="Hello", body="Body"
) -> PlaybookRun:
    return PlaybookRun(
        run_id=run_id,
        playbook_id="account-outreach",
        playbook_version=1,
        status=RunStatus.COMPLETED,
        brief=brief(domain, *claims) if claims else None,
        draft=draft(domain, subject, body) if body else None,
        review_item=ReviewItem(
            id=f"{run_id}:review",
            action=ActionKind.SEND_EMAIL,
            subject_id=f"{run_id}:draft",
            checks=[CheckResult(name="claims_cited", passed=True, detail="x")],
        ),
    )


def research(store, run_id, domain, *claims, space_id=SPACE, **draft_text):
    store.create_run(
        run_id,
        "account-outreach",
        {"inputs": {"company_domain": f"https://www.{domain}/"}},
        space_id=space_id,
    )
    store.finish_run(run_id, result(run_id, domain, *claims, **draft_text))


@pytest.fixture
def store(tmp_path) -> GtmStore:
    return GtmStore(tmp_path / "gtm.sqlite3")


@pytest.fixture
def lists(store) -> ListStore:
    return ListStore(store)


def search(lists, q, space_id=SPACE):
    found = lists.search(space_id, q, 50)
    return (
        [row.domain for row in found.accounts],
        [row.text for row in found.claims],
        [row.title for row in found.drafts],
    )


def all_rows(lists, space_id=SPACE, q=None, limit=2):
    rows, after = [], None
    while True:
        page, total = lists.account_rows(space_id, q, after, limit)
        rows += page
        if len(page) < limit:
            return rows, total
        after = (page[-1].at.isoformat(), page[-1].domain)


# -- account_domain ----------------------------------------------------


def test_a_run_stores_its_normalised_account(store):
    store.create_run(
        "r1",
        "account-outreach",
        {"inputs": {"company_domain": "https://www.Acme.example/x"}},
    )
    store.create_run("r2", "competitive-battlecard", {"inputs": {}})
    with sqlite3.connect(store._path) as db:
        assert dict(
            db.execute("SELECT id, account_domain FROM playbook_runs")
        ) == {
            "r1": "acme.example",
            "r2": None,
        }


def test_an_older_file_is_backfilled_once(tmp_path):
    path = tmp_path / "gtm.sqlite3"
    store = GtmStore(path)
    research(
        store, "r1", "acme.example", "Acme hires SDRs", body="Hi Acme team"
    )
    store.import_accounts(SPACE, [ImportRow(row=2, domain="beta.example")])
    # Make the file look like one written before Phase 10.
    with sqlite3.connect(path) as db:
        db.execute("DROP TABLE gtm_search_rows")
        db.execute("DROP INDEX playbook_runs_account")
        db.execute("DROP INDEX playbook_runs_domain")
        db.execute("ALTER TABLE playbook_runs DROP COLUMN account_domain")

    reopened = GtmStore(path)
    lists = ListStore(reopened)
    assert search(lists, "acme") == (
        ["acme.example"],
        ["Acme hires SDRs"],
        ["Hello"],
    )
    assert search(lists, "beta")[0] == ["beta.example"]
    rows, total = all_rows(lists)
    assert total == 2 and [row.domain for row in rows] == [
        "beta.example",
        "acme.example",
    ]


def test_a_backfill_stopped_part_way_runs_again(tmp_path, monkeypatch):
    path = tmp_path / "gtm.sqlite3"
    store = GtmStore(path)
    research(store, "r1", "acme.example", "Acme hires SDRs")
    with sqlite3.connect(path) as db:
        db.execute("DROP TABLE gtm_search_rows")
        db.execute("DROP INDEX playbook_runs_account")
        db.execute("DROP INDEX playbook_runs_domain")
        db.execute("ALTER TABLE playbook_runs DROP COLUMN account_domain")

    def stopped(db, *, runs, rows):
        raise KeyboardInterrupt

    with monkeypatch.context() as patch:
        patch.setattr(search_index, "backfill", stopped)
        with pytest.raises(KeyboardInterrupt):
            GtmStore(path)
    lists = ListStore(GtmStore(path))
    assert search(lists, "acme")[0] == ["acme.example"]
    assert [row.domain for row in all_rows(lists)[0]] == ["acme.example"]


# -- account rows --------------------------------------------------------


def test_account_rows_list_imported_and_researched_accounts(store, lists):
    store.import_accounts(
        SPACE,
        [
            ImportRow(row=2, domain="acme.example"),
            ImportRow(row=3, domain="beta.example"),
        ],
    )
    research(store, "r1", "acme.example", "One", "Two")
    research(store, "r2", "acme.example", "Three")
    research(store, "r3", "gamma.example", "Four", space_id="space_b")
    research(store, "r4", "delta.example", "Five", space_id=None)

    rows, total = all_rows(lists)
    assert total == 2
    acme, beta = rows
    assert acme.domain == "acme.example" and acme.run_count == 2
    assert acme.latest.id == "r2" and acme.latest.claims == 1
    assert acme.latest.sources == 1 and acme.latest.unknowns == 1
    assert acme.imported is not None and acme.imported.domain == "acme.example"
    assert beta.latest is None and beta.run_count == 0
    assert beta.at == beta.imported.created_at

    no_space, total = all_rows(lists, space_id=None)
    assert total == 1 and no_space[0].domain == "delta.example"
    assert no_space[0].imported is None


def test_account_pages_lose_and_repeat_nothing_when_runs_arrive(store, lists):
    for n in range(7):
        research(store, f"r{n}", f"a{n}.example", "Claim")
    first, total = lists.account_rows(SPACE, None, None, 3)
    assert total == 7
    research(store, "new", "new.example", "Claim")
    research(store, "again", "a6.example", "Claim")  # moves to the top
    after = (first[-1].at.isoformat(), first[-1].domain)
    rest, total = lists.account_rows(SPACE, None, after, 100)
    assert total == 8
    seen = [row.domain for row in first + rest]
    assert sorted(seen) == sorted({f"a{n}.example" for n in range(7)})
    refreshed, _ = lists.account_rows(SPACE, None, None, 3)
    assert [row.domain for row in refreshed[:2]] == [
        "a6.example",
        "new.example",
    ]


def test_account_search_matches_website_or_company_name(store, lists):
    hubspot = HubSpotStore(store)
    store.import_accounts(
        SPACE,
        [
            ImportRow(row=2, domain="acme.example"),
            ImportRow(row=3, domain="zeta.example"),
        ],
    )
    research(store, "r1", "beta.example", "Claim")
    hubspot.save_names(
        SPACE, {"zeta.example": "Acme Holdings", "beta.example": "Béta Corp"}
    )

    rows, total = all_rows(lists, q="ACME")
    assert total == 2
    assert {row.domain for row in rows} == {"acme.example", "zeta.example"}
    assert {row.name for row in rows} == {None, "Acme Holdings"}
    assert [row.domain for row in all_rows(lists, q="béta")[0]] == [
        "beta.example"
    ]
    assert all_rows(lists, q="BÉTA")[1] == 1
    assert all_rows(lists, q="%")[1] == 0
    assert all_rows(lists, q="_")[1] == 0

    campaigns = CampaignStore(store)
    assert campaigns.count_space_accounts(SPACE) == 3
    assert campaigns.count_space_accounts(SPACE, "acme") == 2
    campaign, added, _ = campaigns.create(
        SPACE, "Acme", all_in_space=True, q="acme"
    )
    assert added == 2


def test_a_name_from_a_later_import_reaches_a_researched_account(store, lists):
    research(store, "r1", "acme.example", "Claim")
    HubSpotStore(store).add_accounts(SPACE, "imp1", ["acme.example"])
    HubSpotStore(store).save_names(SPACE, {"acme.example": "Acme Corp"})
    [row], _ = all_rows(lists, q="corp")
    assert row.domain == "acme.example" and row.name == "Acme Corp"
    assert row.imported is None  # researched first, so not added
    HubSpotStore(store).save_names(SPACE, {"acme.example": "Acme Inc"})
    assert all_rows(lists, q="corp")[1] == 0
    assert all_rows(lists, q="inc")[1] == 1


def test_removed_and_undone_accounts_leave_search(store, lists):
    result_one = store.import_accounts(
        SPACE, [ImportRow(row=2, domain="acme.example")]
    )
    store.import_accounts(SPACE, [ImportRow(row=2, domain="beta.example")])
    assert search(lists, "example")[0] == ["beta.example", "acme.example"]
    store.undo_import(result_one.import_id)
    [beta] = store.list_accounts(SPACE)
    store.remove_account(beta.id)
    assert search(lists, "example")[0] == []
    assert all_rows(lists)[1] == 0


# -- moving No Space accounts -------------------------------------------


def test_move_by_account_moves_every_no_space_run(store, lists):
    for n in range(3):
        research(store, f"a{n}", "acme.example", "Acme claim", space_id=None)
    research(store, "b1", "beta.example", "Beta claim", space_id=None)
    store.create_run("bc", "competitive-battlecard", {"inputs": {}})

    moved, _ = store.move_runs(SPACE, domains=["acme.example"])
    assert moved == 3
    assert [row.domain for row in all_rows(lists)[0]] == ["acme.example"]
    assert [row.domain for row in all_rows(lists, space_id=None)[0]] == [
        "beta.example"
    ]
    accounts, claims, _ = search(lists, "acme")
    assert accounts == ["acme.example"] and claims == ["Acme claim"]
    assert len(search(lists, "hello")[2]) == 3
    no_space, _ = all_rows(lists, space_id=None)
    assert [row.domain for row in no_space] == ["beta.example"]

    moved, _ = store.move_runs(SPACE, all_accounts=True)
    assert moved == 1
    assert all_rows(lists, space_id=None)[1] == 0
    assert store.get_run("bc").space_id is None


def test_move_all_moves_more_runs_than_sqlite_takes_as_parameters(
    store, lists, monkeypatch
):
    for n in range(60):
        research(store, f"m{n}", f"m{n}.example", "Claim", space_id=None)
    connect = store._connect

    @contextmanager
    def limited():
        with connect() as db:
            db.setlimit(sqlite3.SQLITE_LIMIT_VARIABLE_NUMBER, 50)
            yield db

    monkeypatch.setattr(store, "_connect", limited)
    moved, _ = store.move_runs(SPACE, all_accounts=True)
    assert moved == 60
    assert all_rows(lists)[1] == 60


def test_every_space_lists_each_account_once(store, lists):
    research(store, "a1", "acme.example", "Acme claim")
    research(store, "a2", "acme.example", "Acme later", space_id="space_b")
    research(store, "n1", "acme.example", "Acme no space", space_id=None)
    research(store, "b1", "beta.example", "Beta claim", space_id=None)
    store.import_accounts(SPACE, [ImportRow(row=2, domain="zeta.example")])

    rows, total = lists.account_rows(None, None, None, 10, every=True)
    assert total == 2
    assert [(row.domain, row.run_count) for row in rows] == [
        ("beta.example", 1),
        ("acme.example", 3),
    ]
    assert rows[1].latest.id == "n1"
    found, _ = lists.account_rows(None, "acm", None, 10, every=True)
    assert [row.domain for row in found] == ["acme.example"]

    newest = lists.search(SPACE, "", 50)
    assert [row.domain for row in newest.accounts] == [
        "zeta.example",
        "acme.example",
    ]
    assert [row.text for row in newest.claims] == ["Acme claim"]


@pytest.mark.parametrize("every", [False, True])
def test_an_account_rows_latest_run_is_read_by_index(store, every):
    """A row's latest run is found through an index, not a scan of every
    run; the scan took 2 s for 100 rows of a 20,000-run Space."""
    research(store, "a1", "acme.example", "Acme claim")
    with store._connect() as db:
        sent: list[str] = []
        db.set_trace_callback(sent.append)
        ListStore._latest(db, SPACE, "acme.example", every)
        db.set_trace_callback(None)
        (query,) = [sql for sql in sent if sql.startswith("SELECT")]
        plan = [row[3] for row in db.execute("EXPLAIN QUERY PLAN " + query)]
    assert any(step.startswith("SEARCH playbook_runs") for step in plan), plan


# -- runs and review pages -----------------------------------------------


def test_run_pages_filter_by_account_and_playbook(store, lists):
    for n in range(5):
        research(store, f"a{n}", "acme.example", "Claim")
    research(store, "b0", "beta.example", "Claim")
    runs, total = lists.runs_page(
        SPACE,
        False,
        playbook_id=None,
        account_domain="acme.example",
        after=None,
        limit=2,
    )
    assert total == 5 and [run.id for run in runs] == ["a4", "a3"]
    after = (runs[-1].created_at.isoformat(), runs[-1].id)
    rest, _ = lists.runs_page(
        SPACE,
        False,
        playbook_id="account-outreach",
        account_domain="acme.example",
        after=after,
        limit=100,
    )
    assert [run.id for run in rest] == ["a2", "a1", "a0"]


def test_review_pages_count_past_two_hundred(store, lists):
    for n in range(250):
        research(store, f"r{n:03}", f"d{n}.example", body="Hi")
    items, after, seen = [], None, []
    while True:
        page, total = lists.review_page(
            SPACE, False, ReviewStatus.PENDING, after, 100
        )
        seen += [record.item.id for record, _ in page]
        if len(page) < 100:
            break
        last = page[-1][0]
        after = (last.created_at.isoformat(), last.item.id)
    assert total == 250 and len(set(seen)) == 250
    assert (
        lists.review_page(SPACE, False, ReviewStatus.APPROVED, None, 100)[1]
        == 0
    )


# -- search rows follow every write --------------------------------------


def test_search_follows_results_edits_and_decisions(store, lists):
    store.create_run(
        "r1",
        "account-outreach",
        {"inputs": {"company_domain": "acme.example"}},
        space_id=SPACE,
    )
    assert search(lists, "acme") == (["acme.example"], [], [])

    store.finish_run(
        "r1",
        result(
            "r1",
            "acme.example",
            "Opened a Straße office",
            subject=None,
            body="First line\nSecond line",
        ),
    )
    assert search(lists, "STRASSE")[1] == ["Opened a Straße office"]
    assert search(lists, "second line")[2] == ["First line"]

    def edit(run, contact, policy):
        edited = draft("acme.example", "Edited subject", "New words")
        item = run.review_item.model_copy(update={"revision": 1})
        return run.model_copy(
            update={
                "edit": OutputEdit(draft=edited, editor="Ana", edited_at=NOW),
                "review_item": item,
            }
        )

    store.save_edit("r1:review", 0, edit)
    assert search(lists, "second line")[2] == []
    found = lists.search(SPACE, "new words", 50).drafts
    assert [row.title for row in found] == ["Edited subject"]
    assert found[0].status is ReviewStatus.PENDING

    store.decide("r1:review", 1, lambda item: approve(item, "Ana", NOW))
    assert lists.search(SPACE, "new words", 50).drafts[0].status is (
        ReviewStatus.APPROVED
    )

    research(store, "r2", "acme.example", "A newer claim")
    assert search(lists, "straße")[1] == []
    assert search(lists, "newer")[1] == ["A newer claim"]


def test_search_puts_accounts_starting_with_the_text_first(store, lists):
    research(store, "r1", "acme.example", "Claim")
    research(store, "r2", "notacme.example", "Claim")
    research(store, "r3", "zeta.example", "Claim")
    HubSpotStore(store).save_names(SPACE, {"zeta.example": "Acme Zeta"})
    accounts = search(lists, "acme")[0]
    assert set(accounts[:2]) == {"acme.example", "zeta.example"}
    assert accounts[2] == "notacme.example"


def test_search_without_a_space_covers_every_space(store, lists):
    research(store, "r1", "acme.example", "Claim", space_id="space_a")
    research(store, "r2", "acme.example", "Claim", space_id="space_b")
    research(store, "r3", "acme.example", "Claim", space_id=None)
    found = lists.search(None, "acme", 50)
    # One account row, from its newest scope.
    assert [(row.domain, row.space_id) for row in found.accounts] == [
        ("acme.example", None)
    ]


# -- scale ----------------------------------------------------------------


def test_every_record_comes_back_across_pages_at_scale(store, lists):
    """10,000 accounts, 20,000 runs and 20,000 review items in one Space,
    written directly; then records arrive between pages."""
    start = NOW - timedelta(days=30)
    runs, items, accounts = [], [], []
    for n in range(20_000):
        at = (start + timedelta(seconds=n)).isoformat()
        domain = f"a{n % 8_000:05}.example"
        runs.append((f"r{n:05}", at, domain))
        items.append((f"i{n:05}", f"r{n:05}", at))
    for n in range(10_000):
        accounts.append(
            (uuid.uuid4().hex, f"a{n:05}.example", start.isoformat())
        )

    def item(item_id):
        return ReviewItem(
            id=item_id, action=ActionKind.SEND_EMAIL, subject_id=item_id
        ).model_dump_json()

    with sqlite3.connect(store._path) as db:
        db.executemany(
            "INSERT INTO playbook_runs(id, playbook_id, state, request_json,"
            " created_at, updated_at, space_id, account_domain)"
            " VALUES (?, 'account-outreach', 'completed', ?, ?, ?, ?, ?)",
            [
                (
                    rid,
                    json.dumps({"inputs": {"company_domain": d}}),
                    at,
                    at,
                    SPACE,
                    d,
                )
                for rid, at, d in runs
            ],
        )
        db.executemany(
            "INSERT INTO review_items(id, run_id, status, item_json, created_at,"
            " space_id) VALUES (?, ?, 'pending', ?, ?, ?)",
            [(iid, rid, item(iid), at, SPACE) for iid, rid, at in items],
        )
        db.executemany(
            "INSERT INTO accounts(id, space_id, domain, import_id, created_at)"
            " VALUES (?, ?, ?, 'imp', ?)",
            [(aid, SPACE, d, at) for aid, d, at in accounts],
        )

    rows, after, pages = [], None, 0
    while True:
        page, total = lists.account_rows(SPACE, None, after, 1000)
        rows += [row.domain for row in page]
        pages += 1
        if pages == 2:
            research(store, "late", "late.example", "Claim")
        if len(page) < 1000:
            break
        after = (page[-1].at.isoformat(), page[-1].domain)
    assert len(rows) == len(set(rows)) == 10_000
    assert total == 10_001

    seen, after = [], None
    while True:
        page, total = lists.review_page(
            SPACE, False, ReviewStatus.PENDING, after, 1000
        )
        seen += [record.item.id for record, _ in page]
        if len(page) < 1000:
            break
        last = page[-1][0]
        after = (last.created_at.isoformat(), last.item.id)
    # The late run's item arrived before this listing began.
    assert len(seen) == len(set(seen)) == 20_001

    seen, after = [], None
    while True:
        page, total = lists.runs_page(
            SPACE,
            False,
            playbook_id=None,
            account_domain=None,
            after=after,
            limit=100,
        )
        seen += [run.id for run in page]
        if len(page) < 100:
            break
        after = (page[-1].created_at.isoformat(), page[-1].id)
    assert total == len(seen) == len(set(seen)) == 20_001


# -- API ----------------------------------------------------------------


@pytest.fixture
def client(monkeypatch, tmp_path):
    service = GtmService(
        GtmStore(tmp_path / "gtm.sqlite3"), default_playbooks_dir()
    )
    monkeypatch.setattr(service_module, "_service", service)
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)
    app.dependency_overrides[require_local_control_principal] = lambda: None
    with TestClient(app) as test_client:
        test_client.store = service.store
        yield test_client


def test_api_pages_and_searches(client):
    store = client.store
    for n in range(3):
        research(store, f"r{n}", "acme.example", "Acme claim")
    research(store, "n1", "beta.example", "Beta claim", space_id=None)

    page = client.get(
        "/gtm/playbook-runs/page",
        params={
            "space_id": SPACE,
            "account_domain": "www.ACME.example",
            "limit": 2,
        },
    ).json()
    assert page["total"] == 3 and [run["id"] for run in page["runs"]] == [
        "r2",
        "r1",
    ]
    rest = client.get(
        "/gtm/playbook-runs/page",
        params={"space_id": SPACE, "after": page["next_after"]},
    ).json()
    assert [run["id"] for run in rest["runs"]] == ["r0"] and rest[
        "next_after"
    ] is None

    store.import_accounts(SPACE, [ImportRow(row=2, domain="zeta.example")])
    [zeta] = client.get(
        "/gtm/accounts",
        params={"space_id": SPACE, "domain": "www.Zeta.example"},
    ).json()
    assert zeta["domain"] == "zeta.example"
    rows = client.get("/gtm/account-rows", params={"space_id": SPACE}).json()
    assert rows["total"] == 2 and rows["rows"][0]["run_count"] == 0
    assert rows["rows"][1]["run_count"] == 3
    # Neither scope: every Space's researched accounts, as with no Space.
    every = client.get("/gtm/account-rows").json()
    assert [row["domain"] for row in every["rows"]] == [
        "beta.example",
        "acme.example",
    ]
    assert (
        client.get(
            "/gtm/account-rows", params={"space_id": SPACE, "no_space": True}
        ).status_code
        == 422
    )
    assert (
        client.get(
            "/gtm/account-rows",
            params={"space_id": SPACE, "after": "nonsense"},
        ).status_code
        == 422
    )

    review = client.get(
        "/gtm/review-items/page", params={"space_id": SPACE, "limit": 2}
    ).json()
    assert review["total"] == 3 and len(review["items"]) == 2
    by_run = client.get(
        "/gtm/review-items", params=[("run_id", "r0"), ("run_id", "n1")]
    ).json()
    assert sorted(view["run_id"] for view in by_run) == ["n1", "r0"]

    newest = client.get("/gtm/search", params={"space_id": SPACE}).json()
    assert [row["domain"] for row in newest["accounts"]] == [
        "zeta.example",
        "acme.example",
    ]
    found = client.get("/gtm/search", params={"q": "claim"}).json()
    assert {claim["domain"] for claim in found["claims"]} == {
        "acme.example",
        "beta.example",
    }
    assert client.get(
        "/gtm/spaces/space_a/accounts/count", params={"q": "zzz"}
    ).json() == {"total": 0}

    moved = client.post(
        f"/gtm/spaces/{SPACE}/runs/move",
        json={"domains": ["https://beta.example"]},
    ).json()
    assert moved["moved"] == 1
    both = client.post(
        f"/gtm/spaces/{SPACE}/runs/move", json={"all": True, "run_ids": ["r1"]}
    )
    # The app's validation handler answers 200 with code 100.
    assert both.status_code == 200 and both.json()["code"] == 100
