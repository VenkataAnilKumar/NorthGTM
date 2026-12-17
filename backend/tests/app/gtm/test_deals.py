# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""Phase 8: deal exports from CSV and from a fake of HubSpot's CRM API,
stage marks, and a pipeline digest run with a scripted Analyst, through the
Brain's API."""

from __future__ import annotations

import threading
import time

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from northgtm_engine import ScriptedRunner

from app.auth import require_local_control_principal
from app.controller import (
    gtm_controller,
    gtm_deals_controller,
    gtm_hubspot_controller,
)
from app.exception.handler import register_exception_handlers
from app.gtm import deals_load, deals_store, service as service_module
from app.gtm.deals_load import DealLoadService
from app.gtm.service import GtmService, default_playbooks_dir
from app.gtm.store import GtmStore
from tests.app.gtm.fake_hubspot import FakeHubSpot
from tests.app.gtm.test_hubspot import DIGEST, REF, FakeBroker, make_service

SPACE = "space_a"
OTHER = "space_b"
HEADER = "Record ID,Deal Name,Deal Stage,Amount,Close Date,Pipeline"
MAPPING = {
    "deal_id": "Record ID",
    "name": "Deal Name",
    "stage": "Deal Stage",
    "amount": "Amount",
    "close_date": "Close Date",
    "pipeline": "Pipeline",
}
WEEK_1 = "\n".join(
    [
        HEADER,
        '1,Acme,Proposal,"1,000",2026-12-20,Sales',
        "2,Beta,Discovery,500,2026-11-01,Sales",
        "3,Gamma,Proposal,,2027-03-01,Sales",
    ]
)
WEEK_2 = "\n".join(
    [
        HEADER,
        '1,Acme,Closed won,"1,000",2026-12-20,Sales',
        "2,Beta,Discovery,750,2026-11-01,Sales",
        "4,Delta,Discovery,300,2027-01-10,Sales",
        "5,Eps,Discovery,abc,2027-01-01,Sales",
    ]
)
MODEL = {"model_platform": "openai-compatible-model", "model_type": "m"}
TRACED = "Two deals are open, worth 1050. Acme was won for 1000."


class AnalystRunner(ScriptedRunner):
    """Stands in for CamelRunner: the Analyst answers from ``outputs``."""

    outputs: list = []
    prompts: list[str] = []
    tools: list = []

    def __init__(self, model_factory, tools=None, *, max_iteration=20):
        AnalystRunner.tools.append(tools)
        super().__init__({"analyst": list(self.outputs)})

    async def run(self, agent, prompt, output_type):
        AnalystRunner.prompts.append(prompt)
        return await super().run(agent, prompt, output_type)


@pytest.fixture
def hub():
    return FakeHubSpot()


@pytest.fixture
def client(monkeypatch, tmp_path, hub):
    store = GtmStore(tmp_path / "gtm.sqlite3")
    service = GtmService(
        store, default_playbooks_dir(), model_builder=lambda settings: object()
    )
    hubspot = make_service(store, hub, FakeBroker())
    loads = DealLoadService(service.deals, hubspot)
    monkeypatch.setattr(service_module, "CamelRunner", AnalystRunner)
    AnalystRunner.outputs = [{"summary": TRACED}]
    AnalystRunner.prompts = []
    AnalystRunner.tools = []
    monkeypatch.setattr(gtm_controller, "get_gtm_service", lambda: service)
    monkeypatch.setattr(
        gtm_deals_controller, "get_gtm_service", lambda: service
    )
    monkeypatch.setattr(
        gtm_hubspot_controller, "get_hubspot_service", lambda: hubspot
    )
    monkeypatch.setattr(
        gtm_deals_controller, "get_deal_load_service", lambda: loads
    )
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)
    app.dependency_overrides[require_local_control_principal] = lambda: None
    with TestClient(app) as test_client:
        test_client.service = service
        test_client.loads = loads
        yield test_client


def load_csv(client, text, *, space=SPACE, mapping=None, name="week.csv"):
    return client.post(
        f"/gtm/spaces/{space}/deal-exports/csv",
        json={
            "text": text,
            "file_name": name,
            "loaded_by": "Ana",
            "mapping": mapping or MAPPING,
        },
    )


def loaded(client, text, **kwargs) -> dict:
    response = load_csv(client, text, **kwargs)
    assert response.status_code == 200, response.text
    return response.json()


def mark(client, *changes, space=SPACE):
    revision = client.get(f"/gtm/spaces/{space}/deal-stages").json()[
        "revision"
    ]
    return client.put(
        f"/gtm/spaces/{space}/deal-stages",
        json={
            "revision": revision,
            "stages": [
                {"pipeline": pipeline, "stage": stage, "mark": value}
                for pipeline, stage, value in changes
            ],
        },
    )


def start_digest(client, export_id, **extra):
    return client.post(
        "/gtm/playbook-runs",
        json={
            "playbook_id": "pipeline-digest",
            "inputs": {"export": export_id},
            "space_id": SPACE,
            "model": MODEL,
            **extra,
        },
    )


def finished(client, run_id, timeout=5.0) -> dict:
    deadline = time.monotonic() + timeout
    while True:
        run = client.get(f"/gtm/playbook-runs/{run_id}").json()
        if run["state"] != "running":
            return run
        assert time.monotonic() < deadline, "the digest run did not end"
        time.sleep(0.02)


def two_week_digest(client) -> tuple[dict, dict, dict]:
    """Load both weeks, mark Closed won, run the digest of week 2."""
    loaded(client, WEEK_1, name="week-1.csv")
    second = loaded(client, WEEK_2, name="week-2.csv")
    assert mark(client, ("Sales", "Closed won", "won")).status_code == 200
    started = start_digest(client, second["export"]["id"])
    assert started.status_code == 202, started.text
    run = finished(client, started.json()["id"])
    assert run["state"] == "completed", run
    [view] = [
        v
        for v in client.get(
            "/gtm/review-items", params={"status": "pending"}
        ).json()
        if v["run_id"] == run["id"]
    ]
    return second, run, view


def figure(digest: dict, name: str, pipeline=None) -> tuple[int, dict]:
    return next(
        (at, f)
        for at, f in enumerate(digest["figures"])
        if f["name"] == name and f["pipeline"] == pipeline
    )


# -- CSV header -------------------------------------------------------------
def test_the_header_proposes_columns_and_names_ambiguous_dates(client):
    text = "\n".join(
        [HEADER, "1,A,Open,10,03/04/2026,P", "2,B,Open,10,05/06/2026,P"]
    )
    response = client.post(
        f"/gtm/spaces/{SPACE}/deal-exports/csv/header", json={"text": text}
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["rows"] == 2
    assert body["proposed"] == MAPPING
    assert body["date_order_columns"] == ["Close Date"]


def test_the_saved_mapping_is_proposed_next_time(client):
    text = WEEK_1.replace("Deal Name", "Opportunity")
    loaded(client, text, mapping={**MAPPING, "name": "Opportunity"})
    response = client.post(
        f"/gtm/spaces/{SPACE}/deal-exports/csv/header", json={"text": text}
    )
    assert response.json()["proposed"]["name"] == "Opportunity"
    other = client.post(
        f"/gtm/spaces/{OTHER}/deal-exports/csv/header", json={"text": text}
    )
    assert "name" not in other.json()["proposed"]


def test_a_file_too_large_or_too_long_is_refused(client, monkeypatch):
    big = client.post(
        f"/gtm/spaces/{SPACE}/deal-exports/csv/header",
        json={"text": "a" * 2_000_001},
    )
    assert big.status_code == 413
    assert big.json()["detail"]["code"] == "deal_csv_too_large"
    rows = [HEADER] + [f"{n},D,Open,1,2026-12-01,P" for n in range(5001)]
    long = client.post(
        f"/gtm/spaces/{SPACE}/deal-exports/csv/header",
        json={"text": "\n".join(rows)},
    )
    assert long.status_code == 422
    assert long.json()["detail"]["code"] == "deal_csv_too_many_rows"
    assert long.json()["detail"]["rows"] == 5001
    empty = client.post(
        f"/gtm/spaces/{SPACE}/deal-exports/csv/header", json={"text": ""}
    )
    assert empty.json()["detail"]["code"] == "deal_csv_no_header"


# -- CSV load ---------------------------------------------------------------
def test_a_csv_load_stores_the_export_skips_and_new_stages(client):
    first = loaded(client, WEEK_1, name="week-1.csv")
    assert first["new_stages"] == 2
    export = first["export"]
    assert (export["source"], export["name"], export["loaded_by"]) == (
        "csv",
        "week-1.csv",
        "Ana",
    )
    assert (export["deal_count"], export["pipeline_count"]) == (3, 1)
    assert (export["missing_amount"], export["missing_close_date"]) == (1, 0)
    assert export["latest_digest"] is None
    second = loaded(client, WEEK_2, name="week-2.csv")
    assert second["new_stages"] == 1
    assert second["skipped"] == [
        {
            "row": 5,
            "reason": "bad_amount",
            "value": "abc",
            "repeats_row": None,
        }
    ]
    deals = client.service.deals.deals(second["export"]["id"])
    assert [d.deal_id for d in deals] == ["1", "2", "4"]
    assert str(deals[0].amount) == "1000"


def test_a_refused_csv_stores_nothing(client):
    mixed = WEEK_1.replace(HEADER, HEADER + ",Currency")
    mixed = "\n".join(
        line + suffix
        for line, suffix in zip(
            mixed.split("\n"), ["", ",USD", ",EUR", ",USD"], strict=True
        )
    )
    response = load_csv(
        client, mixed, mapping={**MAPPING, "currency": "Currency"}
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "mixed_currency"
    assert response.json()["detail"]["currencies"] == ["EUR", "USD"]
    repeats = load_csv(
        client, WEEK_1, mapping={**MAPPING, "name": "Record ID"}
    )
    assert repeats.json()["detail"]["code"] == "deal_mapping_repeats"
    ambiguous = "\n".join([HEADER, "1,A,Open,10,03/04/2026,P"])
    order = load_csv(client, ambiguous)
    assert order.json()["detail"]["code"] == "deal_date_order_needed"
    listed = client.get(f"/gtm/spaces/{SPACE}/deal-exports").json()
    assert listed == {"exports": [], "next_cursor": None}
    assert client.service.deals.saved_mapping(SPACE) is None
    picked = load_csv(
        client, ambiguous, mapping={**MAPPING, "date_order": "day_first"}
    )
    assert picked.status_code == 200
    [deal] = client.service.deals.deals(picked.json()["export"]["id"])
    assert deal.close_date.isoformat() == "2026-04-03"


# -- stages -----------------------------------------------------------------
def test_stages_are_listed_by_pipeline_and_marked_with_a_revision(client):
    loaded(client, WEEK_1)
    stages = client.get(f"/gtm/spaces/{SPACE}/deal-stages").json()
    assert stages["stages"] == [
        {
            "pipeline": "Sales",
            "stage": "Proposal",
            "mark": "open",
            "marked": False,
        },
        {
            "pipeline": "Sales",
            "stage": "Discovery",
            "mark": "open",
            "marked": False,
        },
    ]
    saved = mark(client, ("Sales", "Proposal", "lost"))
    assert saved.status_code == 200
    body = saved.json()
    assert body["revision"] == stages["revision"] + 1
    assert body["stages"][0] == {
        "pipeline": "Sales",
        "stage": "Proposal",
        "mark": "lost",
        "marked": True,
    }
    stale = client.put(
        f"/gtm/spaces/{SPACE}/deal-stages",
        json={"revision": stages["revision"], "stages": []},
    )
    assert stale.status_code == 409
    assert stale.json()["detail"]["code"] == "revision_conflict"
    # A load that lists a new stage changes the revision too.
    loaded(client, WEEK_2)
    assert (
        client.get(f"/gtm/spaces/{SPACE}/deal-stages").json()["revision"]
        == body["revision"] + 1
    )


# -- exports ----------------------------------------------------------------
def test_exports_are_listed_newest_first_a_page_at_a_time(client, monkeypatch):
    monkeypatch.setattr(deals_store, "EXPORTS_PAGE", 2)
    ids = [
        loaded(client, WEEK_1, name=f"w{n}.csv")["export"]["id"]
        for n in range(3)
    ]
    loaded(client, WEEK_1, space=OTHER)
    first = client.get(f"/gtm/spaces/{SPACE}/deal-exports").json()
    assert [e["id"] for e in first["exports"]] == [ids[2], ids[1]]
    rest = client.get(
        f"/gtm/spaces/{SPACE}/deal-exports",
        params={"cursor": first["next_cursor"]},
    ).json()
    assert [e["id"] for e in rest["exports"]] == [ids[0]]
    assert rest["next_cursor"] is None


def test_deleting_an_export_keeps_digests_made_from_it(client):
    second, run, view = two_week_digest(client)
    export_id = second["export"]["id"]
    listed = client.get(f"/gtm/spaces/{SPACE}/deal-exports").json()["exports"]
    assert listed[0]["latest_digest"] == {
        "run_id": run["id"],
        "state": "completed",
    }
    assert client.delete(f"/gtm/deal-exports/{export_id}").status_code == 204
    assert client.delete(f"/gtm/deal-exports/{export_id}").json()["detail"][
        "code"
    ] == ("export_not_found")
    assert client.service.deals.deals(export_id) == []
    at, _ = figure(view["digest"], "won")
    deals = client.get(
        f"/gtm/playbook-runs/{run['id']}/digest-deals", params={"figure": at}
    ).json()
    assert [d["deal_id"] for d in deals["deals"]] == ["1"]
    # The run keeps the export's name, for a digest that ended without one.
    assert (
        client.get(f"/gtm/playbook-runs/{run['id']}").json()["export_name"]
        == (second["export"]["name"])
    )


# -- the digest -------------------------------------------------------------
def test_a_digest_compares_with_the_previous_export_and_goes_to_review(
    client,
):
    second, run, view = two_week_digest(client)
    digest = view["digest"]
    assert digest["export"]["name"] == "week-2.csv"
    assert digest["previous"]["name"] == "week-1.csv"
    assert digest["summary"] == TRACED
    assert digest["missing_amount"] == 0
    _, opened = figure(digest, "open")
    assert (opened["count"], opened["amount"]) == (2, "1050")
    _, won = figure(digest, "won")
    assert [d["deal_id"] for d in won["top_deals"]] == ["1"]
    _, new = figure(digest, "new")
    assert [d["deal_id"] for d in new["top_deals"]] == ["4"]
    _, gone = figure(digest, "gone")
    assert [d["deal_id"] for d in gone["top_deals"]] == ["3"]
    _, changed = figure(digest, "amount_changed")
    [beta] = changed["top_deals"]
    assert (beta["amount"], beta["before"]["amount"]) == ("750", "500")
    assert [c["name"] for c in view["item"]["checks"]] == [
        "figures_traced",
        "no_banned_phrases",
        "length",
    ]
    assert all(c["passed"] for c in view["item"]["checks"])
    assert view["brief"] is None
    # The Analyst got figures, no tools, and no deal beyond those figures.
    assert AnalystRunner.tools == [[]]
    assert "Gamma" in AnalystRunner.prompts[0]
    assert run["result"]["digest"]["produced_by"]["agent"] == "analyst"


def test_a_first_export_has_no_comparison(client):
    first = loaded(client, WEEK_1)
    AnalystRunner.outputs = [{"summary": "Three deals are open."}]
    started = start_digest(client, first["export"]["id"])
    run = finished(client, started.json()["id"])
    digest = run["result"]["digest"]
    assert digest["previous"] is None
    assert {f["name"] for f in digest["figures"]} <= {
        "open",
        "open_in_stage",
        "closing_30_days",
        "past_close_date",
    }


def test_a_figure_opens_every_deal_a_page_at_a_time(client, monkeypatch):
    monkeypatch.setattr(deals_store, "DIGEST_DEALS_PAGE", 2)
    rows = [HEADER] + [
        f"{n},Deal {n},Discovery,{n * 10},2027-02-01,Sales"
        for n in range(1, 13)
    ]
    export = loaded(client, "\n".join(rows))["export"]
    AnalystRunner.outputs = [{"summary": "Deals are open."}]
    run = finished(client, start_digest(client, export["id"]).json()["id"])
    digest = run["result"]["digest"]
    at, opened = figure(digest, "open")
    assert opened["count"] == 12
    assert len(opened["top_deals"]) == 10
    ids, cursor = [], 0
    while cursor is not None:
        page = client.get(
            f"/gtm/playbook-runs/{run['id']}/digest-deals",
            params={"figure": at, "cursor": cursor},
        ).json()
        ids += [d["deal_id"] for d in page["deals"]]
        cursor = page["next_cursor"]
    assert ids == sorted(str(n) for n in range(1, 13))


def test_an_untraced_number_blocks_approval_until_edited(client):
    AnalystRunner.outputs = [{"summary": "The pipeline grew 37% this week."}]
    second, run, view = two_week_digest(client)
    traced = next(
        c for c in view["item"]["checks"] if c["name"] == "figures_traced"
    )
    assert not traced["passed"]
    assert "37" in traced["detail"]
    item_id = view["item"]["id"]
    refused = client.post(
        f"/gtm/review-items/{item_id}/approve",
        json={"revision": 0, "reviewer": "Ana"},
    )
    assert refused.status_code == 409
    edited = client.put(
        f"/gtm/review-items/{item_id}/edit",
        json={
            "editor": "Ana",
            "revision": 0,
            "output": {"digest": {"summary": TRACED}},
        },
    )
    assert edited.status_code == 200, edited.text
    body = edited.json()
    assert body["digest"]["summary"] == TRACED
    assert body["original"]["digest"]["summary"].startswith("The pipeline")
    assert body["edited_by"] == "Ana"
    # The figures can't change through an edit.
    assert body["digest"]["figures"] == view["digest"]["figures"]
    approved = client.post(
        f"/gtm/review-items/{item_id}/approve",
        json={"revision": body["item"]["revision"], "reviewer": "Ana"},
    )
    assert approved.status_code == 200, approved.text
    exported = client.get(
        f"/gtm/review-items/{item_id}/export", params={"format": "md"}
    )
    assert exported.status_code == 200
    day = second["export"]["loaded_at"][:10]
    assert (
        f'filename="pipeline-digest-{day}.md"'
        in exported.headers["content-disposition"]
    )
    text = exported.text
    assert TRACED in text
    assert "37%" not in text
    assert "Gamma" in text and "Delta" in text
    deck = client.get(
        f"/gtm/review-items/{item_id}/export", params={"format": "pptx"}
    )
    assert deck.status_code == 409


def test_a_digest_needs_an_export_in_its_space(client):
    export = loaded(client, WEEK_1, space=OTHER)["export"]
    wrong = start_digest(client, export["id"])
    assert wrong.status_code == 422
    assert "not in this Space" in wrong.json()["detail"]
    missing = start_digest(client, "nope")
    assert missing.status_code == 422
    no_space = client.post(
        "/gtm/playbook-runs",
        json={
            "playbook_id": "pipeline-digest",
            "inputs": {"export": export["id"]},
            "model": MODEL,
        },
    )
    assert no_space.status_code == 422
    assert client.get("/gtm/playbook-runs").json() == []


def test_a_digest_shares_the_run_cap(client, monkeypatch):
    monkeypatch.setenv("NORTHGTM_GTM_MAX_CONCURRENT_RUNS", "1")
    export = loaded(client, WEEK_1)["export"]
    hold = threading.Event()

    class Waiting(AnalystRunner):
        async def run(self, agent, prompt, output_type):
            import asyncio

            while not hold.is_set():
                await asyncio.sleep(0.01)
            return await super().run(agent, prompt, output_type)

    monkeypatch.setattr(service_module, "CamelRunner", Waiting)
    first = start_digest(client, export["id"])
    assert first.status_code == 202
    second = start_digest(client, export["id"])
    assert second.status_code == 429
    hold.set()
    assert finished(client, first.json()["id"])["state"] == "completed"


# -- HubSpot ----------------------------------------------------------------
def connect(client):
    response = client.put(
        f"/gtm/spaces/{SPACE}/hubspot",
        json={"secret_ref": REF, "account_scope_digest": DIGEST},
    )
    assert response.status_code == 200, response.text


def sales_pipeline(hub):
    hub.pipeline(
        "default",
        "Sales pipeline",
        ("appt", "Appointment", 0.2),
        ("won", "Closed won", 1.0),
        ("lost", "Closed lost", 0.0),
    )


def hubspot_deal(hub, deal_id, stage="appt", **properties):
    hub.deal(
        deal_id,
        **{
            "dealname": f"Deal {deal_id}",
            "pipeline": "default",
            "dealstage": stage,
            "amount": "100",
            "closedate": "2026-12-31T00:00:00Z",
            "deal_currency_code": "USD",
            **properties,
        },
    )


def run_load(client) -> dict:
    response = client.post(
        f"/gtm/spaces/{SPACE}/deal-exports/hubspot", json={"loaded_by": "Ana"}
    )
    assert response.status_code == 202, response.text
    assert response.json()["state"] == "running"
    client.loads.wait(SPACE, 10)
    return client.get(f"/gtm/spaces/{SPACE}/deal-exports/hubspot").json()


def test_hubspot_deals_load_across_pages_with_labels_and_marks(client, hub):
    connect(client)
    sales_pipeline(hub)
    for n in range(101):
        hubspot_deal(hub, str(n))
    hubspot_deal(hub, "won1", stage="won")
    hubspot_deal(hub, "lost1", stage="lost", amount="", closedate="")
    hubspot_deal(hub, "odd", stage="zzz")
    hubspot_deal(hub, "bad", amount="lots")
    load = run_load(client)
    assert load["state"] == "finished", load
    assert load["deals_read"] == 105
    export = load["export"]
    assert (export["source"], export["name"], export["currency"]) == (
        "hubspot",
        "HubSpot",
        "USD",
    )
    assert (export["deal_count"], export["missing_amount"]) == (104, 1)
    assert load["skipped"] == [
        {
            "row": 105,
            "reason": "bad_amount",
            "value": "lots",
            "repeats_row": None,
        }
    ]
    deals = {d.deal_id: d for d in client.service.deals.deals(export["id"])}
    assert (deals["0"].pipeline, deals["0"].stage, deals["0"].stage_mark) == (
        "Sales pipeline",
        "Appointment",
        "open",
    )
    assert deals["won1"].stage_mark == "won"
    assert deals["lost1"].stage_mark == "lost"
    assert (deals["odd"].stage, deals["odd"].stage_mark) == ("zzz", None)
    assert deals["0"].close_date.isoformat() == "2026-12-31"
    assert deals["0"].row is None
    # HubSpot's stages come with the deals; none are listed for marking.
    assert (
        client.get(f"/gtm/spaces/{SPACE}/deal-stages").json()["stages"] == []
    )
    assert hub.requests[-4:] == [
        ("GET", "/crm/v3/pipelines/deals"),
        ("GET", "/account-info/v3/details"),
        ("GET", "/crm/v3/objects/deals"),
        ("GET", "/crm/v3/objects/deals"),
    ]


def test_hubspot_close_dates_are_read_in_the_accounts_time_zone(client, hub):
    connect(client)
    sales_pipeline(hub)
    # 1 January at midnight in Tokyo.
    hubspot_deal(hub, "a", closedate="2026-12-31T15:00:00Z")
    hub.time_zone = "Asia/Tokyo"
    export = run_load(client)["export"]
    (deal,) = client.service.deals.deals(export["id"])
    assert deal.close_date.isoformat() == "2027-01-01"
    # A zone this computer doesn't know falls back to the account's offset.
    hub.time_zone, hub.utc_offset_ms = "Not/AZone", 9 * 3_600_000
    export = run_load(client)["export"]
    (deal,) = client.service.deals.deals(export["id"])
    assert deal.close_date.isoformat() == "2027-01-01"
    # A refused account read leaves dates in UTC; the load still runs.
    hub.time_zone = None
    load = run_load(client)
    assert load["state"] == "finished", load
    (deal,) = client.service.deals.deals(load["export"]["id"])
    assert deal.close_date.isoformat() == "2026-12-31"


def test_hubspot_marks_decide_won_and_lost_in_a_digest(client, hub):
    connect(client)
    sales_pipeline(hub)
    hubspot_deal(hub, "a")
    hubspot_deal(hub, "b")
    first = run_load(client)["export"]
    hub.deals.clear()
    hubspot_deal(hub, "a", stage="won")
    hubspot_deal(hub, "b")
    second = run_load(client)["export"]
    # A CSV export between them isn't compared with.
    loaded(client, WEEK_1)
    AnalystRunner.outputs = [{"summary": "Deal a was won."}]
    run = finished(client, start_digest(client, second["id"]).json()["id"])
    digest = run["result"]["digest"]
    assert digest["previous"]["id"] == first["id"]
    _, won = figure(digest, "won")
    assert [d["deal_id"] for d in won["top_deals"]] == ["a"]


def test_a_missing_deals_scope_stops_before_any_deal_is_read(client, hub):
    connect(client)
    hub.scopes = frozenset(
        {"crm.objects.companies.read", "crm.objects.contacts.read"}
    )
    load = run_load(client)
    assert (load["state"], load["code"], load["scope"]) == (
        "failed",
        "missing_scope",
        "crm.objects.deals.read",
    )
    assert ("GET", "/crm/v3/objects/deals") not in hub.requests
    assert (
        client.get(f"/gtm/spaces/{SPACE}/deal-exports").json()["exports"] == []
    )


def test_too_many_deals_or_currencies_store_nothing(client, hub, monkeypatch):
    connect(client)
    sales_pipeline(hub)
    monkeypatch.setattr(deals_load, "MAX_DEAL_ROWS", 3)
    for n in range(4):
        hubspot_deal(hub, str(n))
    load = run_load(client)
    assert (load["state"], load["code"]) == ("failed", "too_many_deals")
    monkeypatch.setattr(deals_load, "MAX_DEAL_ROWS", 5000)
    hubspot_deal(hub, "eu", deal_currency_code="eur")
    load = run_load(client)
    assert (load["code"], load["currencies"]) == (
        "mixed_currency",
        ["EUR", "USD"],
    )
    assert (
        client.get(f"/gtm/spaces/{SPACE}/deal-exports").json()["exports"] == []
    )


def test_one_load_at_a_time_and_cancel_stores_nothing(client, hub):
    connect(client)
    sales_pipeline(hub)
    hubspot_deal(hub, "a")
    hub.hold = threading.Event()
    started = client.post(
        f"/gtm/spaces/{SPACE}/deal-exports/hubspot", json={"loaded_by": "Ana"}
    )
    assert started.status_code == 202
    assert hub.held.wait(5)
    again = client.post(
        f"/gtm/spaces/{SPACE}/deal-exports/hubspot", json={"loaded_by": "Ana"}
    )
    assert again.status_code == 409
    assert again.json()["detail"]["code"] == "load_running"
    assert (
        client.delete(f"/gtm/spaces/{SPACE}/deal-exports/hubspot").json()[
            "state"
        ]
        == "running"
    )
    hub.hold.set()
    client.loads.wait(SPACE, 10)
    ended = client.get(f"/gtm/spaces/{SPACE}/deal-exports/hubspot").json()
    assert ended["state"] == "cancelled"
    assert (
        client.get(f"/gtm/spaces/{SPACE}/deal-exports").json()["exports"] == []
    )


def test_a_load_needs_a_connection(client):
    response = client.post(
        f"/gtm/spaces/{SPACE}/deal-exports/hubspot", json={"loaded_by": "Ana"}
    )
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "hubspot_not_connected"
    assert (
        client.get(f"/gtm/spaces/{SPACE}/deal-exports/hubspot").json() is None
    )
