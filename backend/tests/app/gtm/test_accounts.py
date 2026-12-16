# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""Imported accounts: the store and the /gtm account endpoints."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.auth import require_local_control_principal
from app.controller import gtm_controller
from app.exception.handler import register_exception_handlers
from app.gtm.service import GtmService, default_playbooks_dir
from app.gtm.store import GtmStore


@pytest.fixture
def store(tmp_path):
    return GtmStore(tmp_path / "gtm.sqlite3")


@pytest.fixture
def client(monkeypatch, store):
    service = GtmService(
        store, default_playbooks_dir(), model_builder=lambda s: object()
    )
    monkeypatch.setattr(gtm_controller, "get_gtm_service", lambda: service)
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)
    app.dependency_overrides[require_local_control_principal] = lambda: None
    with TestClient(app) as test_client:
        yield test_client


def add_run(store, run_id, space_id, domain):
    store.create_run(
        run_id,
        "account-outreach",
        {"inputs": {"company_domain": domain}},
        space_id=space_id,
    )


def import_csv(client, text, space_id="space_a"):
    return client.post(
        f"/gtm/spaces/{space_id}/accounts/import", json={"csv": text}
    )


def test_import_adds_new_domains_and_reports_the_rest(client, store):
    add_run(store, "r1", "space_a", "https://www.researched.example/")
    first = import_csv(client, "domain\nacme.example\n")
    assert first.status_code == 200, first.text

    response = import_csv(
        client,
        "Website,Name\n"
        "acme.example,already imported\n"
        "researched.example,has a run\n"
        "globex.example,new\n"
        ",empty\n"
        "GLOBEX.example,repeat\n",
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert (body["added"], body["existing"]) == (1, 2)
    assert body["skipped"] == [
        {"row": 5, "reason": "empty", "value": None, "repeats_row": None},
        {
            "row": 6,
            "reason": "repeat",
            "value": "GLOBEX.example",
            "repeats_row": 4,
        },
    ]
    listed = client.get("/gtm/accounts", params={"space_id": "space_a"})
    assert [a["domain"] for a in listed.json()] == [
        "globex.example",
        "acme.example",
    ]
    assert listed.json()[0]["import_id"] == body["import_id"]
    assert set(listed.json()[0]) == {
        "id",
        "space_id",
        "domain",
        "import_id",
        "created_at",
        "source",
        "campaigns",
    }
    assert listed.json()[0]["source"] == "csv"


def test_spaces_keep_their_own_accounts(client):
    import_csv(client, "domain\nacme.example\n", "space_a")
    again = import_csv(client, "domain\nacme.example\n", "space_b").json()
    assert again["added"] == 1
    every = client.get("/gtm/accounts").json()
    assert sorted(a["space_id"] for a in every) == ["space_a", "space_b"]
    only_b = client.get("/gtm/accounts", params={"space_id": "space_b"})
    assert [a["space_id"] for a in only_b.json()] == ["space_b"]


@pytest.mark.parametrize(
    ("text", "status", "code"),
    [
        ("domain\n" + "a" * 1_000_001, 413, "too_large"),
        ("name\nacme\n", 422, "no_domain_column"),
        ("domain\n" + "a.example\n" * 1001, 422, "too_many_rows"),
        ('domain\n"acme.example\n', 422, "bad_csv"),
    ],
)
def test_a_file_level_error_stores_nothing(client, text, status, code):
    response = import_csv(client, text)
    assert response.status_code == status, response.text
    assert response.json()["detail"]["code"] == code
    assert response.json()["detail"]["message"]
    assert client.get("/gtm/accounts").json() == []


def test_undo_removes_what_the_import_added_except_researched(client, store):
    import_csv(client, "domain\nkept.example\n")  # an earlier import
    body = import_csv(client, "domain\nacme.example\nglobex.example\n").json()
    add_run(store, "r1", "space_a", "globex.example")  # researched since

    undone = client.delete(f"/gtm/imports/{body['import_id']}")
    assert undone.status_code == 200, undone.text
    assert undone.json() == {"removed": 1, "kept": 1}
    remaining = [a["domain"] for a in client.get("/gtm/accounts").json()]
    assert sorted(remaining) == ["globex.example", "kept.example"]
    assert client.delete("/gtm/imports/unknown").json() == {
        "removed": 0,
        "kept": 0,
    }


def test_an_account_without_runs_can_be_removed(client, store):
    import_csv(client, "domain\nacme.example\nglobex.example\n")
    accounts = {
        a["domain"]: a["id"] for a in client.get("/gtm/accounts").json()
    }
    add_run(store, "r1", "space_a", "globex.example")
    add_run(store, "r2", "space_b", "acme.example")  # another Space's run

    assert (
        client.delete(f"/gtm/accounts/{accounts['acme.example']}").status_code
        == 204
    )
    refused = client.delete(f"/gtm/accounts/{accounts['globex.example']}")
    assert refused.status_code == 409
    assert refused.json()["detail"]["code"] == "has_runs"
    missing = client.delete(f"/gtm/accounts/{accounts['acme.example']}")
    assert missing.status_code == 404
    assert missing.json()["detail"]["code"] == "not_found"
    assert [a["domain"] for a in client.get("/gtm/accounts").json()] == [
        "globex.example"
    ]


def test_the_accounts_table_is_created_on_an_existing_file(tmp_path):
    import sqlite3

    path = tmp_path / "old.sqlite3"
    sqlite3.connect(path).execute(
        "CREATE TABLE playbook_runs (id TEXT PRIMARY KEY, playbook_id TEXT"
        " NOT NULL, state TEXT NOT NULL, request_json TEXT NOT NULL,"
        " result_json TEXT, error TEXT, created_at TEXT NOT NULL,"
        " updated_at TEXT NOT NULL)"
    ).connection.commit()
    store = GtmStore(path)
    assert store.list_accounts() == []
