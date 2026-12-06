# ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""The /gtm HTTP layer: playbook listing, run start errors, review bodies."""

import logging
import shutil

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.auth import require_local_control_principal
from app.controller import gtm_controller
from app.controller.gtm_controller import ApproveBody, RejectBody
from app.exception.handler import register_exception_handlers
from app.gtm.service import GtmService, default_playbooks_dir
from app.gtm.store import GtmStore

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
        ("approve", {"reviewer": "   "}),
        ("reject", {"reviewer": " \t ", "reason": "no source"}),
        ("reject", {"reviewer": "Ana", "reason": "   "}),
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
    assert ApproveBody(reviewer="  Ana Reviewer ").reviewer == "Ana Reviewer"
    body = RejectBody(reviewer=" Ana ", reason="  no source  ")
    assert (body.reviewer, body.reason) == ("Ana", "no source")
