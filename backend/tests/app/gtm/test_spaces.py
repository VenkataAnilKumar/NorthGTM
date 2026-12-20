# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Space GTM settings, Space-scoped runs and review items, and No Space."""

import asyncio
import json
import sqlite3
import time

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from northgtm_gtm import SendPolicy, SpaceSettings, normalize_domain

from app.auth import require_local_control_principal
from app.controller import gtm_controller
from app.exception.handler import register_exception_handlers
from app.gtm import service as service_module
from app.gtm.service import GtmService, default_playbooks_dir
from app.gtm.store import GtmStore, RunState
from tests.app.gtm.test_service import FakeCamelRunner, brief_json, draft_json

MODEL = {"model_platform": "openai-compatible-model", "model_type": "m"}
BANNED = {"send_policy": {"banned_phrases": ["hiring six"]}}


def start_body(space_id=None, **overrides):
    body = {
        "playbook_id": "account-outreach",
        "inputs": {
            "company_domain": "ledgerline.example",
            "persona": "RevOps",
        },
        "contact": {
            "id": "ct1",
            "account_id": "ledgerline",
            "name": "Sam",
            "seniority": "manager",
        },
        "model": MODEL,
    }
    if space_id is not None:
        body["space_id"] = space_id
    body.update(overrides)
    return body


@pytest.fixture
def client(monkeypatch, tmp_path):
    monkeypatch.setattr(service_module, "CamelRunner", FakeCamelRunner)
    # Every cited source counts as opened and quoted, so drafts can pass
    # every check.
    monkeypatch.setattr(
        service_module,
        "restrict_to_opened_sources",
        lambda brief, urls: brief,
    )
    monkeypatch.setattr(
        service_module, "check_quotes", lambda brief, pages: brief
    )
    FakeCamelRunner.script = {
        "scout": [brief_json()] * 10,
        "outreach": [draft_json()] * 10,
    }
    FakeCamelRunner.fetch = None
    FakeCamelRunner.hang = False
    FakeCamelRunner.max_iterations = []
    service = GtmService(
        GtmStore(tmp_path / "gtm.sqlite3"),
        default_playbooks_dir(),
        model_builder=lambda settings: object(),
    )
    monkeypatch.setattr(gtm_controller, "get_gtm_service", lambda: service)
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)
    app.dependency_overrides[require_local_control_principal] = lambda: None
    with TestClient(app) as test_client:
        test_client.service = service
        yield test_client


def wait_done(client, run_id, timeout=5.0):
    deadline = time.monotonic() + timeout
    while client.service.store.get_run(run_id).state is RunState.RUNNING:
        assert time.monotonic() < deadline, "run did not finish"
        time.sleep(0.02)
    return client.service.store.get_run(run_id)


def run_in(client, space_id=None, **overrides):
    response = client.post(
        "/gtm/playbook-runs", json=start_body(space_id, **overrides)
    )
    assert response.status_code == 202, response.text
    assert response.json()["space_id"] == space_id
    return wait_done(client, response.json()["id"])


def check(view_or_item, name):
    item = view_or_item.get("item", view_or_item)
    return next(c for c in item["checks"] if c["name"] == name)


def is_validation_error(response):
    return response.status_code == 200 and response.json()["code"] == 100


# -- settings ---------------------------------------------------------


def test_settings_default_when_nothing_is_saved(client):
    response = client.get("/gtm/spaces/space_a/settings")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["space_id"] == "space_a"
    assert body["revision"] == 0 and body["updated_at"] is None
    assert body["send_policy"] == SendPolicy().model_dump(mode="json")
    assert body["icp"] == {"persona": "", "target_companies": ""}
    assert body["offer"] == ""


def test_settings_round_trip_and_revision(client):
    settings = {
        "icp": {"persona": "Head of RevOps", "target_companies": "Logistics"},
        "offer": "Faster dispatch planning",
        "brand_voice": {"tone": "Plain", "example_email": "Hi Jo"},
        "send_policy": {
            "max_words": 120,
            "banned_phrases": [" synergy ", "Synergy", "circle back"],
            "human_owned_from": "c_level",
        },
    }
    saved = client.put("/gtm/spaces/space_a/settings", json=settings)
    assert saved.status_code == 200, saved.text
    assert saved.json()["revision"] == 1 and saved.json()["rechecked"] == 0

    again = client.put("/gtm/spaces/space_a/settings", json=settings)
    assert again.json()["revision"] == 2

    loaded = client.get("/gtm/spaces/space_a/settings").json()
    assert loaded["revision"] == 2 and loaded["updated_at"]
    assert loaded["offer"] == "Faster dispatch planning"
    assert loaded["send_policy"]["banned_phrases"] == [
        "synergy",
        "circle back",
    ]
    assert loaded["send_policy"]["human_owned_from"] == "c_level"
    # Another Space still has the defaults.
    assert client.get("/gtm/spaces/space_b/settings").json()["revision"] == 0


@pytest.mark.parametrize(
    "body",
    [
        {"send_policy": {"max_words": 9}},
        {"send_policy": {"max_words": 501}},
        {"send_policy": {"human_owned_from": "king"}},
        {"offer": "x" * 501},
        {"icp": {"persona": "x" * 201}},
    ],
)
def test_invalid_settings_are_refused_and_nothing_is_saved(client, body):
    response = client.put("/gtm/spaces/space_a/settings", json=body)
    assert is_validation_error(response), response.text
    assert client.get("/gtm/spaces/space_a/settings").json()["revision"] == 0


@pytest.mark.parametrize("space_id", ["has space", "-leading", "a" * 201])
def test_invalid_space_ids_are_refused(client, space_id):
    response = client.get(f"/gtm/spaces/{space_id}/settings")
    assert is_validation_error(response) or response.status_code == 404
    listed = client.get("/gtm/playbook-runs", params={"space_id": space_id})
    assert is_validation_error(listed)


def test_settings_require_local_control_auth(tmp_path, monkeypatch):
    service = GtmService(
        GtmStore(tmp_path / "auth.sqlite3"),
        default_playbooks_dir(),
        model_builder=lambda s: object(),
    )
    monkeypatch.setattr(gtm_controller, "get_gtm_service", lambda: service)
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)  # no auth override
    with TestClient(app) as unauthenticated:
        put = unauthenticated.put("/gtm/spaces/space_a/settings", json={})
        moved = unauthenticated.post(
            "/gtm/spaces/space_a/runs/move", json={"run_ids": ["r1"]}
        )
    assert put.status_code in {401, 403, 503}, put.text
    assert moved.status_code in {401, 403, 503}, moved.text
    assert service.store.get_space_settings("space_a").revision == 0


# -- runs in a Space --------------------------------------------------


def test_space_banned_phrase_fails_the_check_and_blocks_approval(client):
    client.put("/gtm/spaces/space_a/settings", json=BANNED)
    run_in(client, "space_a")
    [view] = client.get(
        "/gtm/review-items", params={"space_id": "space_a"}
    ).json()
    assert view["space_id"] == "space_a"
    assert not check(view, "no_banned_phrases")["passed"]

    refused = client.post(
        f"/gtm/review-items/{view['item']['id']}/approve",
        json={"revision": 0, "reviewer": "Ana"},
    )
    assert refused.status_code == 409
    failed = [c["name"] for c in refused.json()["detail"]["failed_checks"]]
    assert failed == ["no_banned_phrases"]


def test_c_level_human_owned_lets_a_vp_draft_pass(client):
    vp = {
        "id": "ct1",
        "account_id": "ledgerline",
        "name": "Sam",
        "seniority": "vp",
    }
    run_in(client, "space_a", contact=vp)
    [view] = client.get(
        "/gtm/review-items", params={"space_id": "space_a"}
    ).json()
    assert not check(view, "recipient_not_human_owned")["passed"]

    client.put(
        "/gtm/spaces/space_b/settings",
        json={"send_policy": {"human_owned_from": "c_level"}},
    )
    run_in(client, "space_b", contact=vp)
    [view] = client.get(
        "/gtm/review-items", params={"space_id": "space_b"}
    ).json()
    assert check(view, "recipient_not_human_owned")["passed"]
    approved = client.post(
        f"/gtm/review-items/{view['item']['id']}/approve",
        json={"revision": 0, "reviewer": "Ana"},
    )
    assert approved.status_code == 200, approved.text


def test_a_run_in_a_space_uses_its_persona_offer_and_brand_voice(
    client, monkeypatch
):
    prompts = []
    original = FakeCamelRunner.run

    async def recording(self, agent, prompt, output_type):
        prompts.append(prompt)
        return await original(self, agent, prompt, output_type)

    monkeypatch.setattr(FakeCamelRunner, "run", recording)
    client.put(
        "/gtm/spaces/space_a/settings",
        json={
            "icp": {"persona": "Head of Ops", "target_companies": "Logistics"},
            "offer": "Faster dispatch",
            "brand_voice": {"tone": "Plain and specific"},
        },
    )
    record = run_in(
        client, "space_a", inputs={"company_domain": "ledgerline.example"}
    )

    assert record.request["inputs"]["persona"] == "Head of Ops"
    assert record.request["inputs"]["angle"] == "Faster dispatch"
    assert record.request["send_policy"] == SendPolicy().model_dump(
        mode="json"
    )
    research, draft = prompts
    assert "Logistics" in research and "Plain and specific" not in research
    assert "Plain and specific" in draft and "Faster dispatch" in draft
    made = record.result.draft.produced_by.context_versions
    assert made["space_settings"] == "space_a@1"


def test_caller_inputs_win_over_space_defaults(client):
    client.put(
        "/gtm/spaces/space_a/settings",
        json={"icp": {"persona": "Head of Ops"}, "offer": "Dispatch"},
    )
    inputs = {**start_body()["inputs"], "angle": "Routing"}
    record = run_in(client, "space_a", inputs=inputs)
    assert record.request["inputs"]["persona"] == "RevOps"
    assert record.request["inputs"]["angle"] == "Routing"


def test_send_policy_with_a_space_is_refused(client):
    response = client.post(
        "/gtm/playbook-runs",
        json=start_body("space_a", send_policy={"max_words": 50}),
    )
    assert is_validation_error(response), response.text
    assert client.service.store.list_runs() == []


def test_a_run_without_a_space_keeps_working_as_before(client):
    record = run_in(client, send_policy={"banned_phrases": ["hiring six"]})
    assert record.space_id is None
    assert record.request["send_policy"]["banned_phrases"] == ["hiring six"]
    [view] = client.get("/gtm/review-items").json()
    assert view["space_id"] is None
    assert not check(view, "no_banned_phrases")["passed"]
    assert "space_settings" not in (
        record.result.draft.produced_by.context_versions
    )


def test_two_spaces_show_different_runs_and_review_items(client):
    a = run_in(client, "space_a")
    b = run_in(client, "space_b")
    none = run_in(client)

    def runs(**params):
        response = client.get("/gtm/playbook-runs", params=params)
        assert response.status_code == 200, response.text
        return {r["id"] for r in response.json()}

    def items(**params):
        response = client.get("/gtm/review-items", params=params)
        assert response.status_code == 200, response.text
        return {v["run_id"] for v in response.json()}

    assert runs(space_id="space_a") == {a.id}
    assert runs(space_id="space_b") == {b.id}
    assert runs(no_space="true") == {none.id}
    assert runs(space_id="space_a", no_space="true") == {a.id, none.id}
    assert runs() == {a.id, b.id, none.id}
    assert items(space_id="space_a", status="pending") == {a.id}
    assert items(space_id="space_b") == {b.id}
    assert items(no_space="true") == {none.id}
    assert items(space_id="space_b", no_space="true") == {b.id, none.id}


# -- re-checks --------------------------------------------------------


def test_saving_a_policy_rechecks_pending_drafts_only(client):
    first = run_in(client, "space_a")
    second = run_in(client, "space_a")
    other = run_in(client, "space_b")
    store = client.service.store
    approved = client.post(
        f"/gtm/review-items/{first.id}:review/approve",
        json={"revision": 0, "reviewer": "Ana"},
    )
    assert approved.status_code == 200, approved.text

    saved = client.put("/gtm/spaces/space_a/settings", json=BANNED)
    assert saved.json()["rechecked"] == 1

    pending = store.get_review_item(f"{second.id}:review").item
    assert not check(pending.model_dump(), "no_banned_phrases")["passed"]
    assert any(
        c.name == "no_banned_phrases" and not c.passed
        for c in store.get_run(second.id).result.checks
    )
    decided = store.get_review_item(f"{first.id}:review").item
    assert decided.checks_passed  # decided with the checks it had
    untouched = store.get_review_item(f"{other.id}:review").item
    assert untouched.checks_passed  # another Space

    # Lifting the ban makes the pending draft approvable again.
    client.put("/gtm/spaces/space_a/settings", json={})
    assert store.get_review_item(f"{second.id}:review").item.checks_passed


@pytest.mark.asyncio
async def test_a_policy_saved_while_researching_applies_to_the_draft(
    tmp_path, monkeypatch
):
    monkeypatch.setattr(service_module, "CamelRunner", FakeCamelRunner)
    monkeypatch.setattr(
        service_module, "restrict_to_opened_sources", lambda b, u: b
    )
    gate = asyncio.Event()
    original = FakeCamelRunner.run

    async def gated(self, agent, prompt, output_type):
        await gate.wait()
        return await original(self, agent, prompt, output_type)

    monkeypatch.setattr(FakeCamelRunner, "run", gated)
    FakeCamelRunner.script = {
        "scout": [brief_json()],
        "outreach": [draft_json()],
    }
    FakeCamelRunner.hang = False
    service = GtmService(
        GtmStore(tmp_path / "gtm.sqlite3"),
        default_playbooks_dir(),
        model_builder=lambda s: object(),
    )
    from app.gtm.service import StartRunRequest

    record = await service.start_run_async(
        StartRunRequest.model_validate(start_body("space_a"))
    )
    service.save_space_settings(
        "space_a", SpaceSettings.model_validate(BANNED)
    )
    gate.set()
    await service.wait_idle()
    [queued] = service.review_items(None, space_id="space_a")
    assert queued.run_id == record.id
    assert not queued.item.checks_passed


# -- No Space and moving ----------------------------------------------


def test_an_item_with_nothing_to_check_is_not_counted(client):
    run = run_in(client, "space_a")
    store = client.service.store
    with store._connect() as db:
        (result_json,) = db.execute(
            "SELECT result_json FROM playbook_runs WHERE id=?", (run.id,)
        ).fetchone()
        result = json.loads(result_json)
        result["brief"] = None
        db.execute(
            "UPDATE playbook_runs SET result_json=? WHERE id=?",
            (json.dumps(result), run.id),
        )
    saved = client.put("/gtm/spaces/space_a/settings", json=BANNED)
    assert saved.json()["rechecked"] == 0


def test_moving_runs_from_no_space_rechecks_against_the_space(client):
    client.put("/gtm/spaces/space_a/settings", json=BANNED)
    loose = run_in(client)
    assert client.service.store.get_review_item(
        f"{loose.id}:review"
    ).item.checks_passed

    moved = client.post(
        "/gtm/spaces/space_a/runs/move", json={"run_ids": [loose.id]}
    )
    assert moved.status_code == 200, moved.text
    assert moved.json() == {"space_id": "space_a", "moved": 1, "rechecked": 1}

    [view] = client.get(
        "/gtm/review-items", params={"space_id": "space_a"}
    ).json()
    assert view["run_id"] == loose.id and view["space_id"] == "space_a"
    assert not check(view, "no_banned_phrases")["passed"]
    assert (
        client.get("/gtm/review-items", params={"no_space": "true"}).json()
        == []
    )

    # Moving again into the same Space changes nothing.
    again = client.post(
        "/gtm/spaces/space_a/runs/move", json={"run_ids": [loose.id]}
    )
    assert again.json()["moved"] == 0


def test_moves_are_all_or_nothing(client):
    loose = run_in(client)
    elsewhere = run_in(client, "space_b")
    store = client.service.store

    unknown = client.post(
        "/gtm/spaces/space_a/runs/move",
        json={"run_ids": [loose.id, "missing"]},
    )
    assert unknown.status_code == 404
    other = client.post(
        "/gtm/spaces/space_a/runs/move",
        json={"run_ids": [loose.id, elsewhere.id]},
    )
    assert other.status_code == 409
    assert other.json()["detail"] == "Run belongs to another Space"
    assert store.get_run(loose.id).space_id is None
    assert store.get_run(elsewhere.id).space_id == "space_b"

    empty = client.post("/gtm/spaces/space_a/runs/move", json={"run_ids": []})
    assert is_validation_error(empty)


# -- migration --------------------------------------------------------

OLD_SCHEMA = """
CREATE TABLE playbook_runs (
    id TEXT PRIMARY KEY,
    playbook_id TEXT NOT NULL,
    state TEXT NOT NULL,
    request_json TEXT NOT NULL,
    result_json TEXT,
    error TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE review_items (
    id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL REFERENCES playbook_runs(id),
    status TEXT NOT NULL,
    item_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    decided_at TEXT
);
CREATE INDEX review_items_status ON review_items(status);
INSERT INTO playbook_runs VALUES
    ('old1', 'account-outreach', 'failed', '{}', NULL, 'x',
     '2026-12-01T00:00:00+00:00', '2026-12-01T00:00:00+00:00');
INSERT INTO review_items VALUES
    ('old1:review', 'old1', 'pending',
     '{"id": "old1:review", "action": "send_email", "subject_id": "old1:draft"}',
     '2026-12-01T00:00:00+00:00', NULL);
"""


def test_an_existing_database_upgrades_with_rows_in_no_space(tmp_path):
    path = tmp_path / "old.sqlite3"
    with sqlite3.connect(path) as db:
        db.executescript(OLD_SCHEMA)

    store = GtmStore(path)
    GtmStore(path)  # opening twice is harmless

    [run] = store.list_runs(include_no_space=True)
    assert run.id == "old1" and run.space_id is None
    [item] = store.list_review_items(include_no_space=True)
    assert item.space_id is None
    assert store.list_runs(space_id="space_a") == []
    assert store.move_runs("space_a", ["old1"]) == (1, 0)
    assert store.list_review_items(space_id="space_a")[0].run_id == "old1"
    with sqlite3.connect(path) as db:
        indexes = {
            row[1] for row in db.execute("PRAGMA index_list(review_items)")
        }
    assert "review_items_space" in indexes


# -- usage ------------------------------------------------------------


def test_usage_of_a_space_with_nothing_is_zeros(client):
    response = client.get("/gtm/spaces/space_a/usage")
    assert response.status_code == 200, response.text
    assert response.json() == {
        "space_id": "space_a",
        "accounts": 0,
        "runs": {
            "running": 0,
            "completed": 0,
            "failed": 0,
            "cancelled": 0,
            "total": 0,
        },
        "drafts": {"pending": 0, "approved": 0, "rejected": 0, "total": 0},
    }


def test_usage_counts_one_space_only(client):
    def run_for(space_id, domain):
        inputs = {"company_domain": domain, "persona": "RevOps"}
        return run_in(client, space_id, inputs=inputs)

    run_for("space_a", "ledgerline.example")
    run_for("space_a", "https://www.LedgerLine.example/about")
    run_for("space_a", "acme.example")
    run_for("space_b", "other.example")
    run_for(None, "nospace.example")
    store = client.service.store
    store.create_run(
        "r-run", "account-outreach", {"inputs": {}}, space_id="space_a"
    )
    store.create_run(
        "r-fail", "account-outreach", {"inputs": {}}, space_id="space_a"
    )
    store.fail_run("r-fail", "boom")
    store.create_run(
        "r-stop",
        "account-outreach",
        {"inputs": {"company_domain": "stopped.example"}},
        space_id="space_a",
    )
    store.cancel_run("r-stop")

    views = client.get(
        "/gtm/review-items", params={"space_id": "space_a"}
    ).json()
    assert len(views) == 3
    approved = client.post(
        f"/gtm/review-items/{views[0]['item']['id']}/approve",
        json={"revision": 0, "reviewer": "Ana"},
    )
    assert approved.status_code == 200, approved.text
    rejected = client.post(
        f"/gtm/review-items/{views[1]['item']['id']}/reject",
        json={"revision": 0, "reviewer": "Ana", "reason": "Off target"},
    )
    assert rejected.status_code == 200, rejected.text

    usage = client.get("/gtm/spaces/space_a/usage").json()
    # Ledgerline twice is one account; with Acme and the cancelled run's
    # domain that is three. A run without a domain is not an account.
    assert usage["accounts"] == 3
    assert usage["runs"] == {
        "running": 1,
        "completed": 3,
        "failed": 1,
        "cancelled": 1,
        "total": 6,
    }
    assert usage["drafts"] == {
        "pending": 1,
        "approved": 1,
        "rejected": 1,
        "total": 3,
    }
    other = client.get("/gtm/spaces/space_b/usage").json()
    assert other["accounts"] == 1
    assert other["runs"]["completed"] == 1 and other["runs"]["total"] == 1
    assert other["drafts"] == {
        "pending": 1,
        "approved": 0,
        "rejected": 0,
        "total": 1,
    }


def test_usage_follows_runs_moved_into_a_space(client):
    run = run_in(client, None)
    usage = client.get("/gtm/spaces/space_a/usage").json()
    assert usage["runs"]["total"] == 0
    client.post("/gtm/spaces/space_a/runs/move", json={"run_ids": [run.id]})
    usage = client.get("/gtm/spaces/space_a/usage").json()
    assert usage["runs"]["completed"] == 1
    assert usage["drafts"]["pending"] == 1
    assert usage["accounts"] == 1


def test_no_space_usage_with_nothing_is_zeros(client):
    response = client.get("/gtm/usage/no-space")
    assert response.status_code == 200, response.text
    assert response.json() == {
        "space_id": None,
        "accounts": 0,
        "runs": {
            "running": 0,
            "completed": 0,
            "failed": 0,
            "cancelled": 0,
            "total": 0,
        },
        "drafts": {"pending": 0, "approved": 0, "rejected": 0, "total": 0},
    }


def test_no_space_usage_counts_only_runs_without_a_space(client):
    def run_for(space_id, domain):
        inputs = {"company_domain": domain, "persona": "RevOps"}
        return run_in(client, space_id, inputs=inputs)

    run_for(None, "nospace.example")
    run_for(None, "https://www.NoSpace.example/team")
    run_for(None, "other.example")
    run_for("space_a", "inspace.example")
    store = client.service.store
    store.create_run("r-fail", "account-outreach", {"inputs": {}})
    store.fail_run("r-fail", "boom")
    store.create_run(
        "r-space", "account-outreach", {"inputs": {}}, space_id="space_a"
    )

    views = client.get("/gtm/review-items", params={"no_space": True}).json()
    assert len(views) == 3
    rejected = client.post(
        f"/gtm/review-items/{views[0]['item']['id']}/reject",
        json={"revision": 0, "reviewer": "Ana", "reason": "Off target"},
    )
    assert rejected.status_code == 200, rejected.text

    usage = client.get("/gtm/usage/no-space").json()
    assert usage["space_id"] is None
    # nospace.example twice is one account; with other.example that is two.
    assert usage["accounts"] == 2
    assert usage["runs"] == {
        "running": 0,
        "completed": 3,
        "failed": 1,
        "cancelled": 0,
        "total": 4,
    }
    assert usage["drafts"] == {
        "pending": 2,
        "approved": 0,
        "rejected": 1,
        "total": 3,
    }
    # The Space's counts are unchanged by No Space runs.
    space = client.get("/gtm/spaces/space_a/usage").json()
    assert space["runs"]["total"] == 2
    assert space["drafts"]["total"] == 1


def test_no_space_usage_drops_runs_moved_into_a_space(client):
    run = run_in(client, None)
    assert client.get("/gtm/usage/no-space").json()["runs"]["total"] == 1
    client.post("/gtm/spaces/space_a/runs/move", json={"run_ids": [run.id]})
    usage = client.get("/gtm/usage/no-space").json()
    assert usage["runs"]["total"] == 0
    assert usage["drafts"]["total"] == 0
    assert usage["accounts"] == 0


@pytest.mark.parametrize("space_id", ["has space", "-leading", "a" * 201])
def test_usage_refuses_invalid_space_ids(client, space_id):
    response = client.get(f"/gtm/spaces/{space_id}/usage")
    assert is_validation_error(response) or response.status_code == 404


def test_usage_requires_local_control_auth(tmp_path, monkeypatch):
    service = GtmService(
        GtmStore(tmp_path / "auth.sqlite3"),
        default_playbooks_dir(),
        model_builder=lambda s: object(),
    )
    monkeypatch.setattr(gtm_controller, "get_gtm_service", lambda: service)
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)  # no auth override
    with TestClient(app) as unauthenticated:
        response = unauthenticated.get("/gtm/spaces/space_a/usage")
        no_space = unauthenticated.get("/gtm/usage/no-space")
    assert response.status_code in {401, 403, 503}, response.text
    assert no_space.status_code in {401, 403, 503}, no_space.text


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("Ledgerline.example", "ledgerline.example"),
        ("https://www.ledgerline.example/about", "ledgerline.example"),
        ("  www.acme.example  ", "acme.example"),
        ("", ""),
        ("   ", ""),
    ],
)
def test_normalize_domain_matches_the_account_grouping(value, expected):
    assert normalize_domain(value) == expected
