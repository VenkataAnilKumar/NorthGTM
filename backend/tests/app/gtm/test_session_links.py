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

"""Session links: a Session (Project) linked to the account it is about."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.auth import require_local_control_principal
from app.controller import gtm_controller, gtm_session_links_controller
from app.exception.handler import register_exception_handlers
from app.gtm.session_links import CreateSessionLinkRequest, SessionLinkStore
from app.gtm.store import GtmStore

# Project ids are other stores' identifiers: stored exactly as given.
ODD_PROJECT_ID = " Proj_ABC/123 "


@pytest.fixture
def store(tmp_path):
    return SessionLinkStore(tmp_path / "gtm.sqlite3")


def link(space_id="space-1", project_id="p1", ref="acme.example"):
    return CreateSessionLinkRequest(
        space_id=space_id, project_id=project_id, ref=ref
    )


def test_create_then_list(store):
    created = store.create(link())
    assert created.kind == "account"
    assert created.ref == "acme.example"
    assert store.list_links() == [created]


def test_is_account_session_matches_space_and_project(store):
    store.create(link(project_id="p1"))
    assert store.is_account_session(space_id="space-1", project_id="p1")
    assert not store.is_account_session(space_id="space-1", project_id="p2")
    assert not store.is_account_session(space_id="space-2", project_id="p1")
    store.delete(link(project_id="p1"))
    assert not store.is_account_session(space_id="space-1", project_id="p1")


def test_project_and_space_ids_are_stored_as_given(store):
    created = store.create(
        link(space_id="Space ID", project_id=ODD_PROJECT_ID)
    )
    assert created.project_id == ODD_PROJECT_ID
    assert created.space_id == "Space ID"
    (listed,) = store.list_links(ref="acme.example")
    assert listed.project_id == ODD_PROJECT_ID


def test_ref_is_normalised_like_a_domain(store):
    created = store.create(link(ref="  ACME.example "))
    assert created.ref == "acme.example"
    assert store.list_links(ref="ACME.EXAMPLE") == [created]


def test_linking_twice_keeps_one_link(store):
    first = store.create(link())
    again = store.create(link())
    assert again == first
    assert len(store.list_links()) == 1


def test_filters(store):
    a = store.create(link(space_id="s1", project_id="p1", ref="acme.example"))
    b = store.create(link(space_id="s1", project_id="p2", ref="beta.example"))
    c = store.create(link(space_id="s2", project_id="p3", ref="acme.example"))
    assert {x.project_id for x in store.list_links(space_id="s1")} == {
        a.project_id,
        b.project_id,
    }
    assert {x.project_id for x in store.list_links(ref="acme.example")} == {
        a.project_id,
        c.project_id,
    }
    assert store.list_links(space_id="s2", ref="acme.example") == [c]
    assert store.list_links(space_id="s3") == []
    assert (
        store.list_links(kind="account", space_id="s1", ref="x.example") == []
    )
    assert len(store.list_links(limit=2)) == 2


def test_newest_first(store):
    store.create(link(project_id="old"))
    store.create(link(project_id="new"))
    assert [x.project_id for x in store.list_links()] == ["new", "old"]


def test_shares_the_gtm_database_file(tmp_path):
    path = tmp_path / "gtm.sqlite3"
    GtmStore(path)
    links = SessionLinkStore(path)
    links.create(link())
    GtmStore(path)  # reopening the run store keeps the links table
    assert len(SessionLinkStore(path).list_links()) == 1


@pytest.mark.parametrize(
    "body",
    [
        {"space_id": "", "project_id": "p", "ref": "a.example"},
        {"space_id": "s", "project_id": "", "ref": "a.example"},
        {"space_id": "s", "project_id": "p", "ref": "   "},
        {"space_id": "s", "project_id": "p", "ref": "a.example", "kind": "x"},
    ],
)
def test_invalid_requests(body):
    with pytest.raises(ValidationError):
        CreateSessionLinkRequest(**body)


@pytest.fixture
def client(monkeypatch, tmp_path):
    links = SessionLinkStore(tmp_path / "gtm.sqlite3")
    monkeypatch.setattr(
        gtm_session_links_controller, "get_session_link_store", lambda: links
    )
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)
    app.dependency_overrides[require_local_control_principal] = lambda: None
    with TestClient(app) as test_client:
        yield test_client


def test_http_create_and_list(client):
    response = client.post(
        "/gtm/session-links",
        json={
            "space_id": "s1",
            "project_id": ODD_PROJECT_ID,
            "kind": "account",
            "ref": "Acme.example",
        },
    )
    assert response.status_code == 201
    body = response.json()
    assert body["project_id"] == ODD_PROJECT_ID
    assert body["ref"] == "acme.example"

    client.post(
        "/gtm/session-links",
        json={"space_id": "s2", "project_id": "p2", "ref": "beta.example"},
    )
    listed = client.get(
        "/gtm/session-links", params={"space_id": "s1", "ref": "acme.example"}
    ).json()
    assert [x["project_id"] for x in listed] == [ODD_PROJECT_ID]
    assert len(client.get("/gtm/session-links").json()) == 2
    assert (
        client.get(
            "/gtm/session-links", params={"ref": "nobody.example"}
        ).json()
        == []
    )


def test_http_rejects_an_unknown_kind(client):
    response = client.post(
        "/gtm/session-links",
        json={"space_id": "s", "project_id": "p", "kind": "x", "ref": "a.b"},
    )
    # The Brain answers validation errors with its {code: 100} envelope.
    assert response.status_code in (200, 422)
    assert "project_id" not in response.json()


def test_routes_require_the_local_principal():
    paths = {
        (route.path, method)
        for route in gtm_controller.router.routes
        for method in getattr(route, "methods", ())
    }
    assert ("/gtm/session-links", "POST") in paths
    assert ("/gtm/session-links", "GET") in paths
    route = next(
        r
        for r in gtm_controller.router.routes
        if r.path == "/gtm/session-links"
    )
    calls = [d.call for d in route.dependant.dependencies]
    assert require_local_control_principal in calls


def test_delete_removes_only_that_link(store):
    keep = store.create(link(project_id="keep"))
    store.create(link(project_id=ODD_PROJECT_ID))
    assert store.delete(link(project_id=ODD_PROJECT_ID)) is True
    assert store.delete(link(project_id=ODD_PROJECT_ID)) is False
    assert store.list_links() == [keep]


def test_http_delete(client):
    body = {"space_id": "s1", "project_id": ODD_PROJECT_ID, "ref": "a.example"}
    client.post("/gtm/session-links", json=body)
    response = client.post("/gtm/session-links/delete", json=body)
    assert response.status_code == 204
    assert client.get("/gtm/session-links").json() == []
    # Removing it again is harmless.
    assert (
        client.post("/gtm/session-links/delete", json=body).status_code == 204
    )
