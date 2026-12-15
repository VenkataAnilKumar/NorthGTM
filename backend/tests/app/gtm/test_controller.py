# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""The /gtm HTTP layer: playbook listing, run start errors, review bodies."""

import asyncio
import logging
import shutil
import time

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.auth import require_local_control_principal
from app.controller import gtm_controller
from app.controller.gtm_controller import ApproveBody, RejectBody
from app.exception.handler import register_exception_handlers
from app.gtm import service as service_module
from app.gtm.service import GtmService, default_playbooks_dir
from app.gtm.store import GtmStore, RunState

START = {
    "inputs": {"company_domain": "ledgerline.example", "persona": "RevOps"},
    "contact": {
        "id": "ct1",
        "account_id": "ledgerline",
        "name": "Sam",
        "seniority": "manager",
    },
    "model": {"model_platform": "openai-compatible-model", "model_type": "m"},
}


@pytest.fixture
def playbooks(tmp_path):
    folder = tmp_path / "playbooks"
    folder.mkdir()
    shutil.copy(default_playbooks_dir() / "account-outreach.yaml", folder)
    return folder


@pytest.fixture
def client(monkeypatch, tmp_path, playbooks):
    service = GtmService(
        GtmStore(tmp_path / "gtm.sqlite3"),
        playbooks,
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


def test_one_invalid_playbook_file_does_not_break_the_listing(
    client, playbooks, caplog
):
    (playbooks / "broken.yaml").write_text("id: [unclosed\n", encoding="utf-8")
    (playbooks / "half.yaml").write_text(
        "id: half\nname: x\n", encoding="utf-8"
    )

    with caplog.at_level(logging.WARNING, logger="gtm"):
        response = client.get("/gtm/playbooks")

    assert response.status_code == 200, response.text
    assert [p["id"] for p in response.json()] == ["account-outreach"]
    warnings = [r.getMessage() for r in caplog.records if r.name == "gtm"]
    assert any("broken.yaml" in message for message in warnings)
    assert any("half.yaml" in message for message in warnings)


def test_starting_an_invalid_playbook_is_a_clear_422(client, playbooks):
    (playbooks / "half.yaml").write_text(
        "id: half\nname: x\n", encoding="utf-8"
    )
    response = client.post(
        "/gtm/playbook-runs", json={**START, "playbook_id": "half"}
    )
    assert response.status_code == 422
    assert "playbook 'half' is invalid" in response.json()["detail"]
    assert client.service.store.list_runs() == []


def test_starting_a_missing_playbook_is_404(client):
    response = client.post(
        "/gtm/playbook-runs", json={**START, "playbook_id": "nope"}
    )
    assert response.status_code == 404
    assert response.json()["detail"] == "unknown playbook 'nope'"


def test_playbook_needing_an_unprovided_capability_is_422(client, playbooks):
    path = playbooks / "account-outreach.yaml"
    path.write_text(
        path.read_text(encoding="utf-8").replace(
            "requires: [web_fetch]", "requires: [web_fetch, search]"
        ),
        encoding="utf-8",
    )
    response = client.post(
        "/gtm/playbook-runs", json={**START, "playbook_id": "account-outreach"}
    )
    assert response.status_code == 422
    assert "search" in response.json()["detail"]
    assert client.service.store.list_runs() == []


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("approve", {"reviewer": "   ", "revision": 0}),
        ("reject", {"reviewer": " \t ", "reason": "no source", "revision": 0}),
        ("reject", {"reviewer": "Ana", "reason": "   ", "revision": 0}),
    ],
)
def test_whitespace_reviewer_or_reason_is_a_validation_error(
    client, path, body
):
    response = client.post(f"/gtm/review-items/r1:review/{path}", json=body)
    # The app-wide convention answers request validation errors with HTTP 200
    # and code 100, never a 409 review conflict.
    assert response.status_code == 200
    payload = response.json()
    assert payload["code"] == 100
    assert payload["error"][0]["type"] == "string_too_short"


def test_review_bodies_strip_surrounding_whitespace():
    assert (
        ApproveBody(reviewer="  Ana Reviewer ", revision=0).reviewer
        == "Ana Reviewer"
    )
    body = RejectBody(reviewer=" Ana ", reason="  no source  ", revision=0)
    assert (body.reviewer, body.reason) == ("Ana", "no source")


class HangingRunner:
    """Stands in for CamelRunner: the model call never returns."""

    def __init__(self, model_factory, tools=None, *, max_iteration=20):
        pass

    async def run(self, agent, prompt, output_type):
        await asyncio.sleep(3600)


def _start(client, playbook_id="account-outreach"):
    return client.post(
        "/gtm/playbook-runs", json={**START, "playbook_id": playbook_id}
    )


def _wait_for_no_tasks(client, timeout=5.0):
    deadline = time.monotonic() + timeout
    while client.service._run_tasks:
        assert time.monotonic() < deadline, "run task did not stop"
        time.sleep(0.02)


def test_cancel_a_running_run(client, monkeypatch):
    monkeypatch.setattr(service_module, "CamelRunner", HangingRunner)
    started = _start(client)
    assert started.status_code == 202, started.text
    run_id = started.json()["id"]

    response = client.post(f"/gtm/playbook-runs/{run_id}/cancel")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["id"] == run_id
    assert body["state"] == "cancelled" and body["error"] == "Cancelled"
    _wait_for_no_tasks(client)
    assert client.get(f"/gtm/playbook-runs/{run_id}").json()["state"] == (
        "cancelled"
    )
    assert client.get("/gtm/review-items").json() == []

    again = client.post(f"/gtm/playbook-runs/{run_id}/cancel")
    assert again.status_code == 409
    assert again.json()["detail"] == "Run is not running"


def test_cancel_a_finished_run_is_409(client):
    store = client.service.store
    store.create_run("done1", "account-outreach", {})
    store.fail_run("done1", "engine error")
    response = client.post("/gtm/playbook-runs/done1/cancel")
    assert response.status_code == 409
    assert response.json()["detail"] == "Run is not running"
    assert store.get_run("done1").state is RunState.FAILED


def test_cancel_an_unknown_run_is_404(client):
    response = client.post("/gtm/playbook-runs/nope/cancel")
    assert response.status_code == 404
    assert response.json()["detail"] == "run not found"


def test_too_many_runs_is_429_and_stores_nothing(client, monkeypatch):
    monkeypatch.setattr(service_module, "CamelRunner", HangingRunner)
    monkeypatch.setenv("NORTHGTM_GTM_MAX_CONCURRENT_RUNS", "1")
    first = _start(client)
    assert first.status_code == 202, first.text

    refused = _start(client)
    assert refused.status_code == 429
    assert refused.json()["detail"] == (
        "Too many runs in progress. Wait for one to finish or cancel it."
    )
    assert [r.id for r in client.service.store.list_runs()] == [
        first.json()["id"]
    ]
    client.post(f"/gtm/playbook-runs/{first.json()['id']}/cancel")
    _wait_for_no_tasks(client)


def test_cancel_requires_local_control_auth(tmp_path, monkeypatch, playbooks):
    service = GtmService(
        GtmStore(tmp_path / "auth.sqlite3"),
        playbooks,
        model_builder=lambda settings: object(),
    )
    service.store.create_run("r1", "account-outreach", {})
    monkeypatch.setattr(gtm_controller, "get_gtm_service", lambda: service)
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)  # no auth override
    with TestClient(app) as unauthenticated:
        response = unauthenticated.post("/gtm/playbook-runs/r1/cancel")
    assert response.status_code in {401, 403, 503}, response.text
    assert service.store.get_run("r1").state is RunState.RUNNING


def test_the_search_test_endpoint_reports_the_result(client):
    response = client.post("/gtm/search/test", json={"url": "localhost:8080"})
    assert response.status_code == 200, response.text
    assert response.json() == {
        "ok": False,
        "code": "bad_address",
        "message": "the address must start with http:// or https://",
    }


def test_a_playbook_requiring_search_without_a_provider_is_a_422(
    client, playbooks
):
    import yaml

    data = yaml.safe_load((playbooks / "account-outreach.yaml").read_text())
    data.update(id="deep", requires=["web_fetch", "search"])
    (playbooks / "deep.yaml").write_text(yaml.safe_dump(data))
    response = client.post(
        "/gtm/playbook-runs", json={**START, "playbook_id": "deep"}
    )
    assert response.status_code == 422, response.text
    assert "Settings > Connectors > Web search" in response.json()["detail"]
    assert client.get("/gtm/playbook-runs").json() == []
