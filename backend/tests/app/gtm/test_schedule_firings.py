# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""Phase 9: schedule firings through the Brain's API (ADR 0011): a campaign
run with its stored choices, a HubSpot load (against the fake of HubSpot's
API) then a digest run with a scripted Analyst, and every failure and skip."""

from __future__ import annotations

import asyncio
import threading
import time

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from northgtm_engine import EngineError, ScriptedRunner
from northgtm_gtm import Seniority
from northgtm_gtm.campaigns import parse_title_words

from app.auth import require_local_control_principal
from app.controller import (
    gtm_controller,
    gtm_deals_controller,
    gtm_hubspot_controller,
    gtm_schedules_controller,
)
from app.exception.handler import register_exception_handlers
from app.gtm import (
    deals_load,
    schedule_firings,
    service as service_module,
)
from app.gtm.campaigns import (
    CampaignRunActiveError,
    NoMatchingContactError,
    RunSettings,
)
from app.gtm.deals_load import DealLoadService
from app.gtm.schedule_firings import ScheduleFirings
from app.gtm.service import GtmService, default_playbooks_dir
from app.gtm.store import GtmStore
from tests.app.gtm.fake_hubspot import FakeHubSpot
from tests.app.gtm.test_campaigns import KEY, SPACE, THREE, GatedRunner, seed
from tests.app.gtm.test_deals import (
    WEEK_1,
    connect,
    hubspot_deal,
    loaded,
    sales_pipeline,
    start_digest,
)
from tests.app.gtm.test_hubspot import FakeBroker, make_service

MODEL = {
    "model_platform": "openai-compatible-model",
    "model_type": "m",
    "api_key": KEY,
}
DIGEST = {"kind": "hubspot_digest"}


class Runner(GatedRunner):
    """The campaign's scout and writer as in the campaign tests; the
    Analyst waits while ``hold`` is set and not released, and fails with
    ``digest_error``."""

    hold: threading.Event | None = None
    digest_error: str | None = None

    async def run(self, agent, prompt, output_type):
        if agent.name != "analyst":
            return await super().run(agent, prompt, output_type)
        while Runner.hold is not None and not Runner.hold.is_set():
            await asyncio.sleep(0.01)
        if Runner.digest_error:
            raise EngineError(Runner.digest_error)
        return await ScriptedRunner(
            {"analyst": [{"summary": "The pipeline changed."}]}
        ).run(agent, prompt, output_type)


@pytest.fixture
def hub():
    return FakeHubSpot()


@pytest.fixture
def client(monkeypatch, tmp_path, hub):
    monkeypatch.setattr(service_module, "CamelRunner", Runner)
    monkeypatch.setattr(
        service_module, "open_homepage", lambda *a, **k: ("Home page.", False)
    )
    monkeypatch.setattr(schedule_firings, "LOAD_POLL_SECONDS", 0.01)
    monkeypatch.setattr(schedule_firings, "SLOT_WAIT_SECONDS", 0.05)
    GatedRunner.gate = None
    GatedRunner.started = []
    GatedRunner.fail = set()
    Runner.hold = None
    Runner.digest_error = None
    service = GtmService(
        GtmStore(tmp_path / "gtm.sqlite3"),
        default_playbooks_dir(),
        model_builder=lambda settings: object(),
    )
    broker = FakeBroker()
    hubspot = make_service(service.store, hub, broker)
    loads = DealLoadService(service.deals, hubspot)
    from app.controller import gtm_campaigns_controller

    for module in (
        gtm_controller,
        gtm_campaigns_controller,
        gtm_deals_controller,
    ):
        monkeypatch.setattr(module, "get_gtm_service", lambda: service)
    firings = ScheduleFirings(service)
    monkeypatch.setattr(
        gtm_schedules_controller, "get_schedule_firings", lambda: firings
    )
    monkeypatch.setattr(
        gtm_hubspot_controller, "get_hubspot_service", lambda: hubspot
    )
    monkeypatch.setattr(
        gtm_deals_controller, "get_deal_load_service", lambda: loads
    )
    monkeypatch.setattr(
        schedule_firings, "get_deal_load_service", lambda: loads
    )
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)
    app.dependency_overrides[require_local_control_principal] = lambda: None
    with TestClient(app) as test_client:
        test_client.service = service
        test_client.firings = firings
        test_client.loads = loads
        test_client.broker = broker
        test_client.path = tmp_path
        yield test_client


def post_firing(client, gtm, execution_id="exec-1", model=MODEL):
    return client.post(
        f"/gtm/spaces/{SPACE}/schedule-firings",
        json={
            "execution_id": execution_id,
            "trigger_id": 7,
            "schedule_name": "Weekly",
            "gtm": gtm,
            "model": model,
            "search": None,
        },
    )


def fire(client, gtm, execution_id="exec-1", model=MODEL) -> dict:
    response = post_firing(client, gtm, execution_id, model)
    assert response.status_code == 200, response.text
    return response.json()


def until(check, timeout=10.0):
    deadline = time.monotonic() + timeout
    while not (value := check()):
        assert time.monotonic() < deadline, "timed out"
        time.sleep(0.02)
    return value


def firing(client, execution_id) -> dict:
    response = client.get(f"/gtm/schedule-firings/{execution_id}")
    assert response.status_code == 200, response.text
    return response.json()


def ended(client, execution_id) -> dict:
    return until(
        lambda: (f := firing(client, execution_id))["state"] != "running" and f
    )


def outcome(body: dict) -> tuple:
    return body["state"], body["reason"], body["params"]


def campaign_gtm(campaign_id: str, **run) -> dict:
    return {
        "kind": "campaign_run",
        "campaign_id": campaign_id,
        "run": {
            "playbook_id": "account-outreach",
            "persona": "RevOps",
            "angle": "",
            "title_words": "RevOps",
            "seniority": "manager",
            "scope": "all",
            **run,
        },
    }


def finished_campaign(client, campaign_id: str) -> dict:
    return until(
        lambda: (
            (
                run := client.get(f"/gtm/campaigns/{campaign_id}").json()[
                    "latest_run"
                ]
            )["state"]
            == "finished"
            and run
        )
    )


def no_key_stored(path):
    for file in path.glob("gtm.sqlite3*"):
        assert KEY.encode() not in file.read_bytes()


# -- campaign runs ---------------------------------------------------------
def test_a_campaign_firing_starts_a_run_with_its_stored_choices(client):
    svc = client.service
    seed(svc, [*THREE, "csv.example"], THREE)
    campaign, _, _ = svc.campaigns.store.create(
        SPACE, "Q1", [*THREE, "csv.example"]
    )
    gtm = campaign_gtm(
        campaign.id,
        persona="Head of RevOps",
        angle="Faster closes",
        title_words="RevOps, Ops",
        seniority="director",
    )
    started = fire(client, gtm)
    assert outcome(started) == ("started", None, {})
    assert started["queued"] == 3
    assert (
        started["kind"],
        started["trigger_id"],
        started["schedule_name"],
    ) == (
        "campaign_run",
        7,
        "Weekly",
    )
    assert started["ended_at"] is not None and started["reported_at"] is None
    run_id = started["campaign_run_id"]
    assert svc.campaigns.store.run_settings(run_id) == (
        campaign.id,
        SPACE,
        RunSettings(
            playbook_id="account-outreach",
            persona="Head of RevOps",
            angle="Faster closes",
            title_words=parse_title_words("RevOps, Ops"),
            seniority=Seniority.DIRECTOR,
            scope="all",
        ),
    )
    run = finished_campaign(client, campaign.id)
    assert (run["id"], run["schedule_name"]) == (run_id, "Weekly")
    assert run["counts"]["in_review"] == 3
    # The same execution again changes nothing.
    assert fire(client, gtm) == firing(client, "exec-1")
    assert fire(client, gtm)["campaign_run_id"] == run_id
    assert (
        client.get(f"/gtm/campaigns/{campaign.id}").json()["latest_run"]["id"]
        == run_id
    )
    no_key_stored(client.path)


def test_without_a_model_a_firing_fails(client):
    assert outcome(fire(client, DIGEST, "a", model=None)) == (
        "failed",
        "no_model",
        {},
    )

    def unknown(settings):
        raise ValueError("unknown model_platform")

    client.service._model_builder = unknown
    campaign, _, _ = client.service.campaigns.store.create(SPACE, "Q1")
    assert outcome(fire(client, campaign_gtm(campaign.id), "b")) == (
        "failed",
        "no_model",
        {},
    )


def test_a_spec_without_title_words_or_another_playbook_is_refused(client):
    for run in ({"title_words": " , "}, {"playbook_id": "launch-kit"}):
        refused = post_firing(client, campaign_gtm("c1", **run)).json()
        assert refused["error"] and "state" not in refused
    assert client.get("/gtm/schedule-firings/exec-1").status_code == 404


def test_a_missing_or_empty_campaign_fails(client):
    assert outcome(fire(client, campaign_gtm("gone"), "a")) == (
        "failed",
        "campaign_empty",
        {},
    )
    campaign, _, _ = client.service.campaigns.store.create(SPACE, "Empty")
    assert outcome(fire(client, campaign_gtm(campaign.id), "b")) == (
        "failed",
        "campaign_empty",
        {},
    )


def test_a_running_or_paused_run_of_the_campaign_is_skipped(client):
    svc = client.service
    seed(svc, list(THREE), THREE)
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", list(THREE))
    by_hand = RunSettings(
        playbook_id="account-outreach",
        persona="RevOps",
        angle="",
        title_words=["RevOps"],
        seniority=Seniority.MANAGER,
        scope="all",
    )
    run_id = store.create_run(campaign.id, by_hand, "p", "m")
    assert store.get_run(run_id).schedule_name is None
    assert outcome(fire(client, campaign_gtm(campaign.id), "a")) == (
        "skipped",
        "campaign_running",
        {"campaign": "Q1"},
    )
    store.set_state(run_id, ("running",), "paused", "restart")
    assert outcome(fire(client, campaign_gtm(campaign.id), "b")) == (
        "skipped",
        "campaign_paused",
        {"campaign": "Q1"},
    )


def test_no_new_accounts_is_skipped_and_no_match_fails(client):
    svc = client.service
    seed(svc, ["a.example", "csv.example"], THREE)
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", ["a.example"])
    fire(client, campaign_gtm(campaign.id), "first")
    finished_campaign(client, campaign.id)
    new_only = campaign_gtm(campaign.id, scope="without_draft")
    assert outcome(fire(client, new_only, "second")) == (
        "skipped",
        "no_new_accounts",
        {},
    )
    # A new account without a matching contact is in scope but can't run.
    store.add_accounts(campaign.id, ["csv.example"], False)
    assert outcome(fire(client, new_only, "third")) == (
        "failed",
        "no_match",
        {},
    )


def test_a_run_started_by_hand_first_is_skipped(client, monkeypatch):
    svc = client.service
    seed(svc, list(THREE), THREE)
    campaign, _, _ = svc.campaigns.store.create(SPACE, "Q1", list(THREE))
    refusals = iter([CampaignRunActiveError("x"), NoMatchingContactError("x")])

    async def refuse(*args, **kwargs):
        raise next(refusals)

    monkeypatch.setattr(svc.campaigns, "start", refuse)
    assert outcome(fire(client, campaign_gtm(campaign.id), "a")) == (
        "skipped",
        "campaign_running",
        {"campaign": "Q1"},
    )
    assert outcome(fire(client, campaign_gtm(campaign.id), "b")) == (
        "failed",
        "no_match",
        {},
    )


# -- HubSpot digests -------------------------------------------------------
def test_a_digest_firing_loads_deals_then_runs_the_digest(client, hub):
    connect(client)
    sales_pipeline(hub)
    hubspot_deal(hub, "a")
    client.loads.start(SPACE, "Ana")
    client.loads.wait(SPACE, 10)
    previous = client.loads.get(SPACE).export
    hubspot_deal(hub, "b", stage="won")
    running = fire(client, DIGEST)
    assert outcome(running) == ("running", None, {"step": "loading"})
    assert running["kind"] == "hubspot_digest"
    done = ended(client, "exec-1")
    assert outcome(done) == ("started", None, {})
    export = client.loads.get(SPACE).export
    assert export.loaded_by == "Weekly"
    run = client.get(f"/gtm/playbook-runs/{done['run_id']}").json()
    assert (run["playbook_id"], run["state"], run["schedule_name"]) == (
        "pipeline-digest",
        "completed",
        "Weekly",
    )
    assert run["request"]["inputs"] == {"export": export.id}
    assert run["result"]["digest"]["previous"]["id"] == previous.id
    item = client.service.store.get_review_item(done["review_item_id"])
    assert (item.run_id, item.item.status.value) == (run["id"], "pending")
    no_key_stored(client.path)


def test_a_digest_waits_for_a_run_slot(client, hub, monkeypatch):
    monkeypatch.setenv("NORTHGTM_GTM_MAX_CONCURRENT_RUNS", "1")
    connect(client)
    sales_pipeline(hub)
    hubspot_deal(hub, "a")
    Runner.hold = threading.Event()
    by_hand = start_digest(client, loaded(client, WEEK_1)["export"]["id"])
    assert by_hand.status_code == 202, by_hand.text
    assert by_hand.json()["schedule_name"] is None
    fire(client, DIGEST)
    until(lambda: firing(client, "exec-1")["params"] == {"step": "digest"})
    time.sleep(0.2)
    waiting = firing(client, "exec-1")
    assert (waiting["state"], waiting["run_id"]) == ("running", None)
    Runner.hold.set()
    done = ended(client, "exec-1")
    assert done["state"] == "started" and done["review_item_id"]


def test_a_cancelled_digest_run_is_started_without_a_review_item(client, hub):
    connect(client)
    sales_pipeline(hub)
    hubspot_deal(hub, "a")
    Runner.hold = threading.Event()
    fire(client, DIGEST)
    run_id = until(lambda: firing(client, "exec-1")["run_id"])
    cancelled = client.post(f"/gtm/playbook-runs/{run_id}/cancel")
    assert cancelled.status_code == 200, cancelled.text
    done = ended(client, "exec-1")
    assert outcome(done) == ("started", None, {})
    assert (done["run_id"], done["review_item_id"]) == (run_id, None)
    Runner.hold.set()


def test_a_failed_digest_run_fails_the_firing(client, hub):
    connect(client)
    sales_pipeline(hub)
    hubspot_deal(hub, "a")
    Runner.digest_error = "the model stopped"
    fire(client, DIGEST)
    done = ended(client, "exec-1")
    assert outcome(done) == (
        "failed",
        "digest_failed",
        {"message": "the model stopped"},
    )
    assert done["run_id"] and done["review_item_id"] is None


def test_without_hubspot_or_its_key_a_digest_fails(client):
    assert outcome(fire(client, DIGEST, "a")) == (
        "failed",
        "hubspot_not_connected",
        {},
    )
    connect(client)
    client.broker.values.clear()
    assert outcome(fire(client, DIGEST, "b")) == (
        "failed",
        "key_unavailable",
        {},
    )


def test_a_load_in_progress_is_skipped_and_a_cancelled_one_is_not_a_failure(
    client, hub
):
    connect(client)
    sales_pipeline(hub)
    hubspot_deal(hub, "a")
    hub.hold = threading.Event()
    by_hand = client.post(
        f"/gtm/spaces/{SPACE}/deal-exports/hubspot", json={"loaded_by": "Ana"}
    )
    assert by_hand.status_code == 202
    assert hub.held.wait(5)
    assert outcome(fire(client, DIGEST, "a")) == (
        "skipped",
        "load_running",
        {},
    )
    hub.hold.set()
    client.loads.wait(SPACE, 10)

    hub.held.clear()
    hub.hold = threading.Event()
    fire(client, DIGEST, "b")
    assert hub.held.wait(5)
    client.delete(f"/gtm/spaces/{SPACE}/deal-exports/hubspot")
    hub.hold.set()
    done = ended(client, "b")
    assert outcome(done) == ("started", None, {})
    assert done["run_id"] is None


def test_a_refused_or_failed_load_fails_with_its_code(
    client, hub, monkeypatch
):
    connect(client)
    sales_pipeline(hub)
    hubspot_deal(hub, "a")
    hubspot_deal(hub, "b")
    hub.scopes = frozenset({"crm.objects.companies.read"})
    fire(client, DIGEST, "scope")
    assert outcome(ended(client, "scope")) == (
        "failed",
        "missing_scope",
        {"scope": "crm.objects.deals.read"},
    )
    hub.scopes = FakeHubSpot().scopes
    monkeypatch.setattr(deals_load, "MAX_DEAL_ROWS", 1)
    fire(client, DIGEST, "many")
    assert outcome(ended(client, "many")) == ("failed", "too_many_deals", {})
    monkeypatch.setattr(deals_load, "MAX_DEAL_ROWS", 5000)
    hubspot_deal(hub, "eu", deal_currency_code="eur")
    fire(client, DIGEST, "currencies")
    assert outcome(ended(client, "currencies")) == (
        "failed",
        "mixed_currency",
        {"count": 2, "currencies": ["EUR", "USD"]},
    )
    for name, failures, reason, params in (
        ("key", [(401, {})], "bad_key", {}),
        ("limit", [(429, {})] * 3, "rate_limited", {}),
        (
            "error",
            [(502, {})] * 3,
            "load_failed",
            {"message": "HubSpot answered 502"},
        ),
    ):
        hub.failures = list(failures)
        fire(client, DIGEST, name)
        assert outcome(ended(client, name)) == ("failed", reason, params)
    assert client.service.store.list_runs() == []


# -- restart and reporting -------------------------------------------------
def test_firings_still_running_at_start_up_are_interrupted(client):
    store = client.firings.store
    store.claim("exec-1", 7, "Weekly", SPACE, "hubspot_digest")
    store.set_step("exec-1", "loading")
    GtmService(
        GtmStore(client.path / "gtm.sqlite3"),
        default_playbooks_dir(),
        model_builder=lambda settings: object(),
    )
    after = firing(client, "exec-1")
    assert after["state"] == "interrupted" and after["ended_at"] is not None
    assert [f["execution_id"] for f in unreported(client)] == ["exec-1"]


def unreported(client) -> list[dict]:
    response = client.get(
        "/gtm/schedule-firings", params={"unreported": "true"}
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_ended_firings_are_listed_until_reported(client):
    fire(client, DIGEST, "a", model=None)
    fire(client, DIGEST, "b", model=None)
    client.firings.store.claim("running", 7, "Weekly", SPACE, "hubspot_digest")
    assert [f["execution_id"] for f in unreported(client)] == ["a", "b"]
    reported = client.post("/gtm/schedule-firings/a/reported")
    assert reported.status_code == 200
    assert reported.json()["reported_at"] is not None
    assert [f["execution_id"] for f in unreported(client)] == ["b"]
    # A running firing has no outcome to report yet.
    still = client.post("/gtm/schedule-firings/running/reported").json()
    assert (still["state"], still["reported_at"]) == ("running", None)
    assert client.post("/gtm/schedule-firings/x/reported").status_code == 404
    assert client.get("/gtm/schedule-firings/x").status_code == 404
    assert client.get("/gtm/schedule-firings").json()["error"]
