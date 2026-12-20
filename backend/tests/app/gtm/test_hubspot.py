# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""Phase 6: the HubSpot connection, the import and stored contacts, against
a fake of HubSpot's CRM API."""

from __future__ import annotations

import logging
import re
import threading
from pathlib import Path

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.auth import require_local_control_principal
from app.controller import gtm_controller, gtm_hubspot_controller
from app.exception.handler import register_exception_handlers
from app.gtm import hubspot, hubspot_import
from app.gtm.hubspot import (
    ALLOWED,
    HubSpotClient,
    RateLimiter,
)
from app.gtm.hubspot_import import HubSpotService
from app.gtm.lists import ListStore
from app.gtm.service import GtmService, default_playbooks_dir
from app.gtm.space_secrets import SpaceSecrets
from app.gtm.store import GtmStore
from app.workspace_bundle.secrets import (
    WorkspaceSecretBrokerError,
    WorkspaceSecretResolution,
    WorkspaceSecretVerification,
)
from tests.app.gtm.fake_hubspot import KEY, FakeHubSpot

SPACE = "space_a"
REF = "wsvault_" + "c" * 32
OTHER_REF = "wsvault_" + "d" * 32
DIGEST = "e" * 64


class FakeBroker:
    def __init__(self) -> None:
        self.values = {REF: KEY, OTHER_REF: "a-rotated-key"}

    def resolve_many(self, identities):
        out = []
        for identity in identities:
            assert identity.revision_id == "gtm-hubspot"
            assert identity.slot_id == "service-key"
            if identity.secret_ref not in self.values:
                raise WorkspaceSecretBrokerError(
                    "Workspace secret is unavailable"
                )
            out.append(
                WorkspaceSecretResolution(
                    identity=identity, value=self.values[identity.secret_ref]
                )
            )
        return tuple(out)

    def verify_many(self, identities):
        return tuple(
            WorkspaceSecretVerification(
                identity=identity,
                state="available"
                if identity.secret_ref in self.values
                else "missing",
            )
            for identity in identities
        )


@pytest.fixture
def hub():
    return FakeHubSpot()


def make_service(store, hub, broker, sleeps=None):
    def client(key, **kwargs):
        return HubSpotClient(
            key,
            limiter=RateLimiter(per_second=10_000),
            sleep=(sleeps.append if sleeps is not None else lambda _s: None),
            **kwargs,
        )

    return HubSpotService(
        store,
        secrets=SpaceSecrets(lambda: broker),
        client=client,
        transport=hub.transport,
    )


@pytest.fixture
def client(monkeypatch, tmp_path, hub):
    store = GtmStore(tmp_path / "gtm.sqlite3")
    service = GtmService(
        store, default_playbooks_dir(), model_builder=lambda settings: object()
    )
    broker = FakeBroker()
    sleeps: list[float] = []
    hubspot = make_service(store, hub, broker, sleeps)
    monkeypatch.setattr(gtm_controller, "get_gtm_service", lambda: service)
    monkeypatch.setattr(
        gtm_hubspot_controller, "get_hubspot_service", lambda: hubspot
    )
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)
    app.dependency_overrides[require_local_control_principal] = lambda: None
    with TestClient(app) as test_client:
        test_client.store = store
        test_client.hubspot = hubspot
        test_client.broker = broker
        test_client.sleeps = sleeps
        test_client.db_path = tmp_path / "gtm.sqlite3"
        yield test_client


def connect(client, ref=REF):
    return client.put(
        f"/gtm/spaces/{SPACE}/hubspot",
        json={"secret_ref": ref, "account_scope_digest": DIGEST},
    )


def run_import(client):
    response = client.post(
        f"/gtm/spaces/{SPACE}/hubspot/imports", json={"started_by": "Ana"}
    )
    assert response.status_code == 202, response.text
    import_id = response.json()["id"]
    client.hubspot.wait(import_id, 10)
    return client.get(f"/gtm/hubspot/imports/{import_id}").json()


def contacts(client, domain):
    response = client.get(
        f"/gtm/spaces/{SPACE}/contacts", params={"domain": domain}
    )
    assert response.status_code == 200
    return response.json()


def accounts(client):
    return {
        row["domain"]: row
        for row in client.get(
            "/gtm/accounts", params={"space_id": SPACE}
        ).json()
    }


# -- connection -----------------------------------------------------------
def test_a_key_is_tested_with_both_reads_and_saved(client, hub):
    response = connect(client)
    assert response.status_code == 200, response.text
    assert response.json()["connection"]["secret_ref"] == REF
    assert hub.requests == [
        ("GET", "/crm/v3/objects/companies"),
        ("GET", "/crm/v3/objects/contacts"),
    ]
    view = client.get(f"/gtm/spaces/{SPACE}/hubspot").json()
    assert view["key_state"] == "available"
    assert view["last_import"] is None


def test_a_wrong_key_is_refused_and_nothing_saved(client):
    response = connect(client, OTHER_REF)
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "bad_key"
    view = client.get(f"/gtm/spaces/{SPACE}/hubspot").json()
    assert view["connection"] is None


def test_a_missing_scope_is_named(client, hub):
    hub.scopes = frozenset({"crm.objects.companies.read"})
    response = connect(client)
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert detail["code"] == "missing_scope"
    assert detail["scope"] == "crm.objects.contacts.read"


def test_changing_the_key_returns_the_old_reference(client, hub):
    connect(client)
    client.broker.values[OTHER_REF] = KEY
    response = connect(client, OTHER_REF)
    assert response.json()["replaced_secret_ref"] == REF


def test_an_unreadable_key_is_reported(client):
    connect(client)
    del client.broker.values[REF]
    view = client.get(f"/gtm/spaces/{SPACE}/hubspot").json()
    assert view["key_state"] == "missing"
    response = client.post(
        f"/gtm/spaces/{SPACE}/hubspot/imports", json={"started_by": "Ana"}
    )
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "key_unavailable"


def test_no_import_without_a_connection(client):
    response = client.post(
        f"/gtm/spaces/{SPACE}/hubspot/imports", json={"started_by": "Ana"}
    )
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "not_connected"


# -- import ---------------------------------------------------------------
def test_companies_and_contacts_are_imported_across_pages(client, hub):
    for index in range(1, 231):
        hub.company(index, f"company{index}.example")
    hub.company(231, "", name="No Domain Inc")
    hub.company(232, "10.0.0.5", name="Router")
    hub.company(233, "not a domain", name="Bad")
    hub.company(234, "https://www.Company1.example/about")  # same as 1
    hub.contact(
        "501",
        "1",
        firstname="Dana",
        lastname="Lee",
        jobtitle="CFO",
        email="dana@company1.example",
    )
    hub.contact(
        "502", "234", firstname="Sam", lastname="", email="not-an-address"
    )
    hub.contact(
        "503", "150", firstname="", lastname="", email="x@company150.example"
    )
    hub.contact("504", "150", firstname="Kim", jobtitle="VP Sales")
    connect(client)

    result = run_import(client)

    assert result["state"] == "finished"
    assert result["companies_read"] == 234
    assert result["added"] == 230
    assert result["existing"] == 1  # company 234 shares company1's domain
    assert result["contacts"] == 3
    assert [
        (s["name"], s["reason"], s["value"]) for s in result["skipped"]
    ] == [
        ("No Domain Inc", "empty", None),
        ("Router", "ip_or_localhost", "10.0.0.5"),
        ("Bad", "not_domain", "not a domain"),
    ]
    rows = accounts(client)
    assert rows["company1.example"]["source"] == "hubspot"
    shared = contacts(client, "company1.example")
    assert [(c["name"], c["title"], c["email"]) for c in shared] == [
        ("Dana Lee", "CFO", "dana@company1.example"),
        ("Sam", None, None),
    ]
    assert [c["name"] for c in contacts(client, "company150.example")] == [
        "Kim"
    ]
    pages = [r for r in hub.requests if r[1] == "/crm/v3/objects/companies"]
    assert len(pages) == 1 + 3  # the key test, then three pages


def test_accounts_already_in_the_space_get_contacts(client, hub):
    imported = client.post(
        f"/gtm/spaces/{SPACE}/accounts/import",
        json={"csv": "domain\nacme.example\n"},
    )
    assert imported.status_code == 200, imported.text
    hub.company(1, "acme.example")
    hub.contact("9", "1", firstname="Ana", email="ana@acme.example")
    connect(client)
    result = run_import(client)
    assert (result["added"], result["existing"]) == (0, 1)
    assert accounts(client)["acme.example"]["source"] == "csv"
    assert [c["name"] for c in contacts(client, "acme.example")] == ["Ana"]


def test_an_import_names_new_and_existing_accounts(client, hub):
    """L-13: a CSV account found by a HubSpot import gets the name too."""
    client.post(
        f"/gtm/spaces/{SPACE}/accounts/import",
        json={"csv": "domain\nacme.example\n"},
    )
    hub.company(1, "acme.example", name="Acme Corp")
    hub.company(2, "beta.example", name="Beta Labs")
    connect(client)
    run_import(client)
    rows, total = ListStore(client.store).account_rows(
        SPACE, "labs", None, 100
    )
    assert total == 1 and (rows[0].domain, rows[0].name) == (
        "beta.example",
        "Beta Labs",
    )
    rows, _ = ListStore(client.store).account_rows(SPACE, "corp", None, 100)
    assert [(row.domain, row.name) for row in rows] == [
        ("acme.example", "Acme Corp")
    ]


def test_a_second_import_replaces_contacts_and_keeps_shared_domains(
    client, hub
):
    for index in range(1, 151):
        hub.company(index, f"c{index}.example")
    hub.company(151, "c1.example")  # same domain, on the second page
    hub.contact("1", "1", firstname="First")
    hub.contact("2", "151", firstname="Second")
    hub.contact("3", "2", firstname="Gone")
    connect(client)
    run_import(client)
    assert {c["name"] for c in contacts(client, "c1.example")} == {
        "First",
        "Second",
    }

    hub.links["2"] = []
    second = run_import(client)
    assert second["added"] == 0
    assert {c["name"] for c in contacts(client, "c1.example")} == {
        "First",
        "Second",
    }
    assert contacts(client, "c2.example") == []


def test_the_company_limit_stops_the_import(client, hub, monkeypatch):
    monkeypatch.setattr(hubspot_import, "MAX_COMPANIES", 150)
    for index in range(1, 201):
        hub.company(index, f"c{index}.example")
    connect(client)
    result = run_import(client)
    assert result["state"] == "company_limit"
    assert result["companies_read"] == 150
    assert len(accounts(client)) == 150


def test_the_contact_limit_stops_the_import(client, hub, monkeypatch):
    monkeypatch.setattr(hubspot_import, "MAX_CONTACTS", 3)
    hub.company(1, "a.example")
    for index in range(10, 15):
        hub.contact(str(index), "1", firstname=f"P{index}")
    connect(client)
    result = run_import(client)
    assert result["state"] == "contact_limit"
    assert result["contacts"] == 3


def test_more_than_100_contacts_keeps_the_first_100(client, hub):
    hub.company(1, "big.example")
    for index in range(1000, 1120):
        hub.contact(str(index), "1", firstname=f"P{index}")
    hub.company(2, "paged.example")
    hub.contact("7", "2", firstname="Only")
    hub.more_links.add("2")
    connect(client)
    result = run_import(client)
    assert result["over_100"] == 2
    assert len(contacts(client, "big.example")) == 100


def test_a_contact_of_two_companies_with_one_domain_is_stored_once(
    client, hub, monkeypatch
):
    hub.company(1, "dup.example")
    hub.company(2, "dup.example")
    hub.company(3, "two.example")
    hub.contact("7", "1", firstname="Ana")
    hub.links["2"] = ["7"]
    hub.links["3"] = ["8", "8"]
    hub.contact("8", "3", firstname="Bo")
    connect(client)
    result = run_import(client)
    assert [c["hubspot_id"] for c in contacts(client, "dup.example")] == ["7"]
    assert [c["hubspot_id"] for c in contacts(client, "two.example")] == ["8"]
    assert result["contacts"] == 2
    # Two pages: the second company's contact is already stored.
    monkeypatch.setattr(hubspot, "PAGE_SIZE", 1)
    again = run_import(client)
    assert [c["hubspot_id"] for c in contacts(client, "dup.example")] == ["7"]
    assert again["contacts"] == 2


def test_contacts_of_an_account_removed_during_the_import_are_not_stored(
    client, hub
):
    hub.company(1, "gone.example")
    hub.contact("7", "1", firstname="Ana")
    connect(client)
    store = client.hubspot.hubspot

    def remove_then_write(space_id, import_id, found):
        gtm = store._store
        removed = next(
            a
            for a in gtm.list_accounts(space_id)
            if a.domain == "gone.example"
        )
        gtm.remove_account(removed.id)
        return write(space_id, import_id, found)

    write = store.write_contacts
    store.write_contacts = remove_then_write
    result = run_import(client)
    assert result["contacts"] == 0
    assert contacts(client, "gone.example") == []


def test_over_100_counts_only_contacts_that_were_stored(client, hub):
    hub.company(1, "big.example")
    for index in range(1000, 1120):
        hub.contact(str(index), "1", firstname=f"P{index}")
    connect(client)
    answer = hub.handle

    def contacts_fail(request):
        if request.url.path == "/crm/v3/objects/contacts/batch/read":
            return httpx.Response(500, json={})
        return answer(request)

    hub.handle = contacts_fail
    result = run_import(client)
    assert result["state"] == "failed"
    assert result["contacts"] == 0
    assert result["over_100"] == 0


def test_a_429_is_waited_out_and_three_stop_the_import(client, hub):
    hub.company(1, "a.example")
    connect(client)
    hub.failures = [(429, {"Retry-After": "7"}), (429, {"Retry-After": "900"})]
    assert run_import(client)["state"] == "finished"
    assert client.sleeps == [7.0, 60.0]

    hub.failures = [(429, {})] * 3
    result = run_import(client)
    assert result["state"] == "rate_limited"
    assert "429" in result["reason"]


def test_server_errors_are_retried_twice_then_fail(client, hub):
    hub.company(1, "a.example")
    connect(client)
    hub.failures = [(503, {}), (500, {})]
    assert run_import(client)["state"] == "finished"
    hub.failures = [(502, {})] * 3
    result = run_import(client)
    assert result["state"] == "failed"
    assert result["reason"] == "HubSpot answered 502"


def test_a_key_rejected_mid_import_keeps_what_was_stored(client, hub):
    for index in range(1, 151):
        hub.company(index, f"c{index}.example")
    connect(client)
    original = hub.handle
    calls = {"pages": 0}

    def handle(request):
        if request.url.path == "/crm/v3/objects/companies":
            calls["pages"] += 1
            if calls["pages"] == 2:
                hub.key = "rotated"
        return original(request)

    hub.handle = handle
    result = run_import(client)
    assert result["state"] == "key_rejected"
    assert result["added"] == 100


def test_cancel_stops_before_the_next_request(client, hub):
    for index in range(1, 151):
        hub.company(index, f"c{index}.example")
    connect(client)
    hub.hold = threading.Event()
    started = client.post(
        f"/gtm/spaces/{SPACE}/hubspot/imports", json={"started_by": "Ana"}
    ).json()
    assert hub.held.wait(5)
    assert (
        client.post(f"/gtm/hubspot/imports/{started['id']}/cancel").status_code
        == 200
    )
    hub.hold.set()
    client.hubspot.wait(started["id"], 10)
    result = client.get(f"/gtm/hubspot/imports/{started['id']}").json()
    assert result["state"] == "cancelled"
    assert result["added"] == 100  # the page it was reading is kept


def test_one_import_at_a_time_and_no_deleting_contacts_meanwhile(client, hub):
    hub.company(1, "a.example")
    hub.contact("1", "1", firstname="Ana")
    connect(client)
    run_import(client)
    hub.hold = threading.Event()
    started = client.post(
        f"/gtm/spaces/{SPACE}/hubspot/imports", json={"started_by": "Ana"}
    ).json()
    assert hub.held.wait(5)
    second = client.post(
        f"/gtm/spaces/{SPACE}/hubspot/imports", json={"started_by": "Ana"}
    )
    assert second.json()["detail"]["code"] == "import_running"
    refused = client.delete(
        f"/gtm/spaces/{SPACE}/contacts", params={"domain": "a.example"}
    )
    assert refused.status_code == 409
    view = client.get(f"/gtm/spaces/{SPACE}/hubspot").json()
    assert view["last_import"]["state"] == "running"
    hub.hold.set()
    client.hubspot.wait(started["id"], 10)
    deleted = client.delete(
        f"/gtm/spaces/{SPACE}/contacts", params={"domain": "a.example"}
    )
    assert deleted.json() == {"deleted": 1}
    assert contacts(client, "a.example") == []


def test_removing_the_connection_cancels_a_running_import(client, hub):
    for index in range(1, 151):
        hub.company(index, f"c{index}.example")
    connect(client)
    hub.hold = threading.Event()
    started = client.post(
        f"/gtm/spaces/{SPACE}/hubspot/imports", json={"started_by": "Ana"}
    ).json()
    assert hub.held.wait(5)
    removed = client.delete(f"/gtm/spaces/{SPACE}/hubspot").json()
    assert removed["connection"]["secret_ref"] == REF
    hub.hold.set()
    client.hubspot.wait(started["id"], 10)
    assert (
        client.get(f"/gtm/hubspot/imports/{started['id']}").json()["state"]
        == "cancelled"
    )
    assert "c1.example" in accounts(client)  # imported accounts stay


def test_removing_or_undoing_deletes_contacts(client, hub):
    hub.company(1, "a.example")
    hub.company(2, "b.example")
    hub.contact("1", "1", firstname="Ana")
    hub.contact("2", "2", firstname="Bo")
    connect(client)
    result = run_import(client)
    account_a = accounts(client)["a.example"]
    assert client.delete(f"/gtm/accounts/{account_a['id']}").status_code == 204
    assert contacts(client, "a.example") == []
    undo = client.delete(f"/gtm/imports/{result['id']}")
    assert undo.status_code == 200
    assert contacts(client, "b.example") == []


def test_an_import_running_at_a_restart_is_interrupted(client, tmp_path, hub):
    client.hubspot.hubspot.start_import(SPACE, "Ana")
    again = HubSpotService(
        GtmStore(client.db_path), secrets=SpaceSecrets(FakeBroker)
    )
    last = again.hubspot.last_import(SPACE)
    assert last.state == "interrupted"
    assert last.reason == "interrupted by a Brain restart"


# -- read-only and secrecy -------------------------------------------------
def test_the_client_makes_only_read_requests():
    assert {method for method, _ in ALLOWED} == {"GET", "POST"}
    assert {path for method, path in ALLOWED if method == "POST"} == {
        "/crm/v4/associations/companies/contacts/batch/read",
        "/crm/v3/objects/contacts/batch/read",
    }
    source = (
        Path(__file__).resolve().parents[3] / "app" / "gtm" / "hubspot.py"
    ).read_text(encoding="utf-8")
    assert set(re.findall(r"self\._client\.(\w+)\(", source)) == {
        "request",
        "close",
    }
    for word in ("PATCH", "PUT", "DELETE", "/batch/create", "/batch/update"):
        assert word not in source
    with HubSpotClient("k") as hubspot, pytest.raises(ValueError):
        hubspot._request("POST", "/crm/v3/objects/contacts")


def test_the_key_is_never_stored_or_logged(client, hub, caplog):
    hub.company(1, "a.example")
    with caplog.at_level(logging.DEBUG):
        connect(client)
        result = run_import(client)
        connect(client, OTHER_REF)
    stored = b"".join(
        path.read_bytes()
        for path in client.db_path.parent.iterdir()
        if path.name.startswith("gtm.sqlite3")
    )
    assert KEY.encode() not in stored
    assert KEY not in caplog.text
    assert KEY not in str(result)


def test_the_limiter_allows_ten_requests_a_second():
    now = [0.0]
    waits: list[float] = []

    def sleep(seconds):
        waits.append(seconds)
        now[0] += seconds

    limiter = RateLimiter(per_second=10, clock=lambda: now[0], sleep=sleep)
    for _ in range(25):
        limiter.wait()
    assert waits == [1.0, 1.0]
    assert now[0] == 2.0


def test_imports_in_two_threads_share_one_limiter():
    limiter = RateLimiter(per_second=10)
    times: list[float] = []
    lock = threading.Lock()

    def burst():
        import time

        for _ in range(10):
            limiter.wait()
            with lock:
                times.append(time.monotonic())

    threads = [threading.Thread(target=burst) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    times.sort()
    assert times[-1] - times[0] >= 0.9  # 20 requests can't fit in one second


def test_a_domain_the_contact_limit_cut_off_keeps_its_contacts(
    client, hub, monkeypatch
):
    hub.company(1, "a.example")
    hub.company(2, "b.example")
    hub.contact("1", "1", firstname="Ana")
    hub.contact("2", "2", firstname="Bo")
    connect(client)
    run_import(client)
    monkeypatch.setattr(hubspot_import, "MAX_CONTACTS", 1)
    result = run_import(client)
    assert result["state"] == "contact_limit"
    assert [c["name"] for c in contacts(client, "a.example")] == ["Ana"]
    assert [c["name"] for c in contacts(client, "b.example")] == ["Bo"]
