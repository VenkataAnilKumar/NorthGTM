# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Phase 11: deleting GTM data (ADR 0013)."""

import asyncio
import json
import sqlite3
import threading
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from northgtm_gtm import ImportRow, approve

from app.auth import require_local_control_principal
from app.controller import gtm_controller
from app.exception.handler import register_exception_handlers
from app.gtm import deletion as deletion_module, service as service_module
from app.gtm.campaigns import CampaignStore
from app.gtm.deletion import (
    Accounts,
    DeletionBlockedError,
    GtmDeletions,
    SpaceBusyError,
)
from app.gtm.drafts_folder import get_drafts_folder_service
from app.gtm.hubspot_store import HubSpotStore, NewContact
from app.gtm.lists import ListStore
from app.gtm.mail_store import MailboxSettings, MailStore
from app.gtm.schedule_firings import FiringStore, ScheduleFirings
from app.gtm.service import GtmService, default_playbooks_dir
from app.gtm.session_links import (
    CreateSessionLinkRequest,
    SessionLinkStore,
)
from app.gtm.store import GtmStore, RunNotFoundError, SpaceClosingError
from tests.app.gtm.test_lists import research

SPACE = "space_a"
OTHER = "space_b"


class Saves:
    """The drafts-folder save lock as the deletes see it."""

    def __init__(self) -> None:
        self.saving: set[str] = set()
        self.lock = threading.Lock()

    @contextmanager
    def held(self):
        with self.lock:
            yield frozenset(self.saving)


@pytest.fixture
def store(tmp_path) -> GtmStore:
    return GtmStore(tmp_path / "gtm.sqlite3")


@pytest.fixture
def saves() -> Saves:
    return Saves()


@pytest.fixture
def deletions(store, saves) -> GtmDeletions:
    return GtmDeletions(store, saves.held)


def seed(store, domain, tag, space_id=SPACE, run_id=None):
    """An account with everything Phase 11 deletes: a run with a claim and
    a draft, a decision and a save, an import, a name, a contact, campaign
    places, a session link and a schedule firing. ``tag`` is unique text."""
    run_id = run_id or f"{tag}-run"
    research(
        store,
        run_id,
        domain,
        f"Quote {tag} claim",
        space_id=space_id,
        subject=f"Subject {tag}",
        body=f"Body {tag}",
    )
    if space_id is None:
        return run_id
    item = store.get_run(run_id).result.review_item
    store.decide(
        item.id,
        store.get_review_item(item.id).item.revision,
        lambda pending: approve(pending, f"Reviewer {tag}", datetime.now(UTC)),
    )
    MailStore(store).record_save(
        review_item_id=item.id,
        space_id=space_id,
        saved_by="Sam",
        approver="Sam",
        mailbox_address="me@sender.example",
        recipient=f"{tag}@recipient.example",
        folder="Drafts",
        status="saved",
    )
    store.import_accounts(space_id, [ImportRow(row=2, domain=domain)])
    hubspot = HubSpotStore(store)
    hubspot.save_names(space_id, {domain: f"Company {tag}"})
    hubspot.write_contacts(
        space_id,
        "imp",
        {
            domain: [
                NewContact(
                    hubspot_id=tag,
                    name=f"Contact {tag}",
                    email=f"{tag}@contact.example",
                )
            ]
        },
    )
    campaigns = CampaignStore(store)
    campaign, _, _ = campaigns.create(space_id, f"Campaign {domain}", [domain])
    with store._connect() as db:
        db.execute(
            "INSERT INTO gtm_campaign_runs(id, campaign_id, space_id,"
            " playbook_id, state, persona, angle, title_words_json, seniority,"
            " scope, model_platform, model_type, created_at, updated_at)"
            " VALUES (?,?,?,'account-outreach','finished','p','a','[]','any',"
            " 'all','x','y','t','t')",
            (f"{campaign.id}-run", campaign.id, space_id),
        )
        db.execute(
            "INSERT INTO gtm_campaign_run_accounts(campaign_run_id, domain,"
            " position, state, contact_json, run_id) VALUES (?,?,0,"
            " 'completed',?,?)",
            (
                f"{campaign.id}-run",
                domain,
                json.dumps({"email": f"{tag}@contact.example"}),
                run_id,
            ),
        )
    SessionLinkStore(store._path).create(
        CreateSessionLinkRequest(
            space_id=space_id, project_id=f"{tag}-session", ref=domain
        )
    )
    firings = FiringStore(store)
    execution = f"{space_id}-{domain}-exec"
    firings.claim(execution, 1, "Weekly", space_id, "campaign_run")
    with store._connect() as db:
        db.execute(
            "UPDATE gtm_schedule_firings SET run_id=?, review_item_id=?"
            " WHERE execution_id=?",
            (run_id, item.id, execution),
        )
    return run_id


def rows_with(store, text: str) -> dict[str, int]:
    """Rows in each table holding ``text`` in any column."""
    found = {}
    with sqlite3.connect(store._path) as db:
        tables = [
            name
            for (name,) in db.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            )
        ]
        for table in tables:
            columns = [
                row[1] for row in db.execute(f"PRAGMA table_info({table})")
            ]
            where = " OR ".join(f"CAST({c} AS TEXT) LIKE ?" for c in columns)
            (count,) = db.execute(
                f"SELECT COUNT(*) FROM {table} WHERE {where}",
                [f"%{text}%"] * len(columns),
            ).fetchone()
            if count:
                found[table] = count
    return found


def file_bytes(store) -> bytes:
    data = store._path.read_bytes()
    wal = store._path.with_name(store._path.name + "-wal")
    return data + (wal.read_bytes() if wal.exists() else b"")


def log(deletions, space_id=SPACE):
    return deletions.log(space_id, None, 100).entries


# -- D-1, D-2 --------------------------------------------------------------


def test_deleting_an_account_leaves_nothing_of_it(store, deletions):
    seed(store, "acme.example", "zq1acme")
    seed(store, "acme.example", "zq1other", space_id=OTHER)
    research(
        store, "nospace", "acme.example", "Kept zq1nospace", space_id=None
    )
    seed(store, "beta.example", "zq1beta")

    preview = deletions.preview_accounts(
        Accounts(space_id=SPACE, domains=["https://www.acme.example/"])
    )
    assert preview.model_dump() == {
        "runs": 1,
        "drafts": 1,
        "contacts": 1,
        "session_ids": ["zq1acme-session"],
        "blocked": None,
    }
    counts = deletions.delete_accounts(
        Accounts(space_id=SPACE, domains=["acme.example"]), "Sam"
    )
    assert counts.model_dump() == {
        "accounts": 1,
        "runs": 1,
        "drafts": 1,
        "contacts": 1,
        "sessions": 1,
    }
    assert rows_with(store, "zq1acme") == {}
    with store._connect() as db:
        assert not db.execute(
            "SELECT 1 FROM accounts WHERE space_id=? AND domain='acme.example'",
            (SPACE,),
        ).fetchone()
        firing = db.execute(
            "SELECT run_id, review_item_id, run_deleted_at"
            " FROM gtm_schedule_firings"
            " WHERE execution_id='space_a-acme.example-exec'"
        ).fetchone()
    assert firing[0] is None and firing[1] is None and firing[2] is not None
    # Another Space's, No Space's and another account's records stay.
    assert rows_with(store, "zq1other") and rows_with(store, "zq1beta")
    assert rows_with(store, "zq1nospace")
    (line,) = log(deletions)
    assert (line.kind, line.domain, line.deleted_by) == (
        "account",
        "acme.example",
        "Sam",
    )
    assert (line.runs, line.drafts, line.contacts, line.sessions) == (
        1,
        1,
        1,
        1,
    )
    assert "zq1" not in line.model_dump_json()


def test_a_no_space_account_is_deleted_without_touching_a_space(
    store, deletions
):
    research(store, "n1", "acme.example", "Gone zq2gone", space_id=None)
    seed(store, "acme.example", "zq2space")
    deletions.delete_accounts(
        Accounts(space_id=None, domains=["acme.example"]), "Sam"
    )
    assert rows_with(store, "zq2gone") == {}
    assert rows_with(store, "zq2space")
    assert [line.domain for line in log(deletions, None)] == ["acme.example"]
    assert log(deletions) == []


def test_select_all_with_a_search_and_unticked_rows(store, deletions):
    for name in ("alpha", "alps", "beta", "altitude"):
        research(store, f"r-{name}", f"{name}.example", f"Claim {name}")
    target = Accounts(
        space_id=SPACE,
        all_in_space=True,
        q="al",
        except_domains=["alps.example"],
    )
    assert deletions.preview_accounts(target).runs == 2
    assert deletions.delete_accounts(target, "Sam").accounts == 2
    left = ListStore(store).account_rows(SPACE, None, None, 10)[0]
    assert sorted(row.domain for row in left) == [
        "alps.example",
        "beta.example",
    ]


def test_a_long_selection_goes_in_batches(store, deletions, monkeypatch):
    monkeypatch.setattr(deletion_module, "BATCH", 2)
    for n in range(5):
        research(store, f"r{n}", f"a{n}.example", "Claim")
    counts = deletions.delete_accounts(
        Accounts(space_id=SPACE, all_in_space=True), "Sam"
    )
    assert (counts.accounts, counts.runs) == (5, 5)
    assert len(log(deletions)) == 5


# -- D-3 -------------------------------------------------------------------


def test_deleting_a_run_keeps_the_account_and_its_newer_brief(
    store, deletions
):
    old = seed(store, "acme.example", "zq3old")
    research(store, "new", "acme.example", "Newer zq3new claim")
    deletions.delete_run(old, "Sam")
    # The contact, name (and its search row) and campaign place are the
    # account's, not the run's.
    assert rows_with(store, "zq3old") == {
        "gtm_account_names": 1,
        "gtm_search_rows": 1,
        "gtm_campaign_run_accounts": 1,
        "gtm_contacts": 1,
        "session_links": 1,
    }
    with store._connect() as db:
        assert (
            db.execute(
                "SELECT run_id FROM gtm_campaign_run_accounts"
            ).fetchone()[0]
            is None
        )
    lists = ListStore(store)
    assert lists.search(SPACE, "zq3new", 10).claims
    (line,) = log(deletions)
    assert (line.kind, line.playbook_id, line.domain) == (
        "run",
        "account-outreach",
        "acme.example",
    )


def test_deleting_a_digest_run_deletes_its_deals(store, deletions):
    store.create_run(
        "digest",
        "pipeline-digest",
        {"inputs": {}},
        space_id=SPACE,
        digest_deals=[['{"name": "Deal zq4"}']],
    )
    store.fail_run("digest", "x")
    assert rows_with(store, "zq4") == {"gtm_digest_deals": 1}
    deletions.delete_run("digest", "Sam")
    assert rows_with(store, "zq4") == {}
    (line,) = log(deletions)
    assert (line.domain, line.playbook_id) == (None, "pipeline-digest")


# -- D-10 -----------------------------------------------------------------


def test_a_researching_run_blocks(store, deletions):
    store.create_run(
        "running",
        "account-outreach",
        {"inputs": {"company_domain": "acme.example"}},
        space_id=SPACE,
    )
    target = Accounts(space_id=SPACE, domains=["acme.example"])
    assert deletions.preview_accounts(target).blocked == "researching"
    with pytest.raises(DeletionBlockedError) as raised:
        deletions.delete_accounts(target, "Sam")
    assert raised.value.code == "researching"
    with pytest.raises(DeletionBlockedError):
        deletions.delete_run("running", "Sam")
    assert store.get_run("running")


def test_a_save_in_progress_blocks(store, deletions, saves):
    run_id = seed(store, "acme.example", "zq5")
    saves.saving.add(store.get_run(run_id).result.review_item.id)
    assert deletions.preview_run(run_id).blocked == "saving"
    with pytest.raises(DeletionBlockedError) as raised:
        deletions.delete_run(run_id, "Sam")
    assert raised.value.code == "saving"


def test_a_hubspot_import_blocks_accounts_not_runs(store, deletions):
    run_id = seed(store, "acme.example", "zq6")
    HubSpotStore(store).start_import(SPACE, "Sam")
    with pytest.raises(DeletionBlockedError) as raised:
        deletions.delete_accounts(
            Accounts(space_id=SPACE, domains=["acme.example"]), "Sam"
        )
    assert raised.value.code == "import_running"
    deletions.delete_run(run_id, "Sam")


def test_a_block_in_a_later_batch_reports_what_went(
    store, deletions, monkeypatch
):
    monkeypatch.setattr(deletion_module, "BATCH", 1)
    research(store, "r1", "a1.example", "Claim")
    research(store, "r2", "a2.example", "Claim")
    original = GtmDeletions._check_accounts
    calls = []

    def check(self, db, space_id, domains, saving):
        calls.append(list(domains))
        if domains == ["a2.example"] and len(calls) == 3:
            raise DeletionBlockedError("researching")
        return original(self, db, space_id, domains, saving)

    monkeypatch.setattr(GtmDeletions, "_check_accounts", check)
    with pytest.raises(DeletionBlockedError) as raised:
        deletions.delete_accounts(
            Accounts(space_id=SPACE, all_in_space=True), "Sam"
        )
    assert raised.value.deleted.accounts == 1
    assert len(log(deletions)) == 1


# -- D-9 -------------------------------------------------------------------


def test_deleted_text_is_not_in_the_files(store, deletions):
    seed(store, "acme.example", "zq7secret")
    seed(store, "beta.example", "zq7kept")
    assert b"zq7secret@contact.example" in file_bytes(store)
    deletions.delete_accounts(
        Accounts(space_id=SPACE, domains=["acme.example"]), "Sam"
    )
    data = file_bytes(store)
    for text in (
        b"zq7secret@contact.example",
        b"Quote zq7secret claim",
        b"Body zq7secret",
    ):
        assert text not in data
    assert b"zq7kept@contact.example" in data


def test_deleted_text_is_gone_while_the_app_polls(store, deletions):
    seed(store, "acme.example", "zq13secret")
    stop = threading.Event()

    def poll():
        lists = ListStore(store)
        while not stop.is_set():
            lists.account_rows(SPACE, None, None, 100)

    readers = [threading.Thread(target=poll) for _ in range(3)]
    for reader in readers:
        reader.start()
    try:
        deletions.delete_accounts(
            Accounts(space_id=SPACE, domains=["acme.example"]), "Sam"
        )
    finally:
        stop.set()
        for reader in readers:
            reader.join()
    assert b"zq13secret@contact.example" not in file_bytes(store)


def test_an_older_file_is_vacuumed_once(tmp_path):
    path = tmp_path / "gtm.sqlite3"
    GtmStore(path)
    with sqlite3.connect(path) as db:
        db.execute("PRAGMA user_version=0")
        db.execute("PRAGMA secure_delete=OFF")
        db.execute("CREATE TABLE junk(x)")
        db.execute("INSERT INTO junk VALUES (?)", ("zq8freed" * 50,))
        db.commit()
        db.execute("DELETE FROM junk")
        db.commit()
        db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    assert b"zq8freed" in path.read_bytes()
    GtmStore(path)
    assert b"zq8freed" not in path.read_bytes()
    with sqlite3.connect(path) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 1


# -- D-5 -------------------------------------------------------------------


def test_deleting_a_space_leaves_no_row_of_it(store, deletions):
    seed(store, "acme.example", "zq9a")
    seed(store, "acme.example", "zq9other", space_id=OTHER)
    MailStore(store).save_mailbox(
        SPACE,
        MailboxSettings(
            host="imap.example",
            port=993,
            security="tls",
            username="u",
            sender_name="S",
            sender_address="s@example.com",
        ),
        "mail-ref",
        "mail-digest",
    )
    MailStore(store).add_suppressions(SPACE, ["zq9@suppressed.example"])
    HubSpotStore(store).save_connection(SPACE, "hub-ref", "hub-digest")
    deletions.set_retention(SPACE, 90)
    deletions.delete_run("zq9a-run", "Sam")

    deleted = deletions.delete_space_rows(SPACE)
    assert deleted.model_dump() == {
        "mailbox": {
            "secret_ref": "mail-ref",
            "account_scope_digest": "mail-digest",
        },
        "hubspot": {
            "secret_ref": "hub-ref",
            "account_scope_digest": "hub-digest",
        },
    }
    assert rows_with(store, SPACE) == {}
    assert rows_with(store, "zq9a") == {}
    assert rows_with(store, OTHER)
    assert deletions.delete_space_rows(SPACE).model_dump() == {
        "mailbox": None,
        "hubspot": None,
    }


def test_no_run_starts_in_a_space_being_deleted(store):
    store.closing.add(SPACE)
    with pytest.raises(SpaceClosingError):
        store.create_run(
            "late",
            "account-outreach",
            {"inputs": {"company_domain": "acme.example"}},
            space_id=SPACE,
        )
    assert store.create_run(
        "elsewhere",
        "account-outreach",
        {"inputs": {"company_domain": "acme.example"}},
        space_id=OTHER,
    )
    with pytest.raises(RunNotFoundError):
        store.get_run("late")


def test_a_space_with_a_run_or_a_save_going_is_not_deleted(
    store, deletions, saves
):
    run_id = seed(store, "acme.example", "zq9b")
    saves.saving.add(store.get_run(run_id).result.review_item.id)
    with pytest.raises(SpaceBusyError, match="save to a drafts folder"):
        deletions.wait_for_saves(SPACE, 0)
    with pytest.raises(SpaceBusyError, match="save to a drafts folder"):
        deletions.delete_space_rows(SPACE)
    saves.saving.clear()
    store.create_run(
        "running",
        "account-outreach",
        {"inputs": {"company_domain": "beta.example"}},
        space_id=SPACE,
    )
    deletions.wait_for_saves(SPACE, 0)
    with pytest.raises(SpaceBusyError, match="run"):
        deletions.delete_space_rows(SPACE)
    assert rows_with(store, "zq9b")
    # A save in another Space doesn't hold this one.
    other = seed(store, "acme.example", "zq9c", space_id=OTHER)
    saves.saving.add(store.get_run(other).result.review_item.id)
    store.cancel_run("running")
    assert deletions.delete_space_rows(SPACE)
    assert rows_with(store, "zq9b") == {}


@pytest.mark.asyncio
async def test_waiting_for_a_spaces_digest_firings_cancels_none(store):
    firings = ScheduleFirings(GtmService(store, default_playbooks_dir()))
    gate = asyncio.Event()
    task = asyncio.create_task(gate.wait())
    firings._tasks[task] = SPACE
    assert not await firings.wait_space(SPACE, 0.01)
    assert not task.cancelled()
    assert await firings.wait_space(OTHER, 0)
    gate.set()
    assert await firings.wait_space(SPACE, 1)


# -- D-6 -------------------------------------------------------------------


def age(store, run_id, days):
    at = (datetime.now(UTC) - timedelta(days=days)).isoformat()
    with store._connect() as db:
        db.execute(
            "UPDATE playbook_runs SET created_at=? WHERE id=?", (at, run_id)
        )


def test_old_records_go_unless_pending_or_in_a_going_campaign(
    store, deletions
):
    old = seed(store, "acme.example", "zq10old")  # approved
    age(store, old, 100)
    research(store, "pending", "beta.example", "Pending zq10pending")
    age(store, "pending", 100)
    research(store, "young", "gamma.example", "Young zq10young")
    age(store, "young", 10)
    research(store, "in-campaign", "delta.example", "Campaign zq10camp")
    age(store, "in-campaign", 100)
    campaign, _, _ = CampaignStore(store).create(SPACE, "Going", [])
    with store._connect() as db:
        db.execute(
            "INSERT INTO gtm_campaign_runs(id, campaign_id, space_id,"
            " playbook_id, state, persona, angle, title_words_json, seniority,"
            " scope, model_platform, model_type, created_at, updated_at)"
            " VALUES ('going', ?, ?, 'account-outreach', 'paused', 'p', 'a',"
            " '[]', 'any', 'all', 'x', 'y', 't', 't')",
            (campaign.id, SPACE),
        )
        db.execute(
            "UPDATE playbook_runs SET campaign_run_id='going' WHERE id=?",
            ("in-campaign",),
        )
    store.create_run(
        "other-space",
        "competitive-battlecard",
        {"inputs": {}},
        space_id=OTHER,
    )
    age(store, "other-space", 100)

    assert deletions.preview_retention(SPACE, 30).model_dump() == {
        "runs": 1,
        "drafts": 1,
    }
    assert deletions.set_retention(SPACE, 30).runs == 1
    assert rows_with(store, "Quote zq10old") == {}
    for kept in ("pending", "young", "in-campaign", "other-space"):
        assert store.get_run(kept)
    (line,) = log(deletions)
    assert (line.kind, line.days, line.deleted_by, line.runs) == (
        "age",
        30,
        None,
        1,
    )
    # A pass that deletes nothing adds no line.
    assert deletions.retention_passes() == 0
    assert len(log(deletions)) == 1
    assert deletions.retention(SPACE).days == 30
    deletions.set_retention(SPACE, None)
    assert deletions.retention(SPACE).days is None


# -- API -------------------------------------------------------------------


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


def test_api_previews_deletes_and_logs(client):
    store = client.store
    seed(store, "acme.example", "zq11")
    research(store, "r2", "beta.example", "Claim")
    target = {"space_id": SPACE, "domains": ["acme.example"]}
    preview = client.post("/gtm/deletions/preview", json=target).json()
    assert preview["session_ids"] == ["zq11-session"]
    assert client.post("/gtm/deletions", json=target).json()["code"] == 100
    done = client.post(
        "/gtm/deletions", json={**target, "deleted_by": " Sam "}
    ).json()
    assert done["accounts"] == 1 and done["sessions"] == 1
    run = client.post(
        "/gtm/deletions", json={"run_id": "r2", "deleted_by": "Sam"}
    ).json()
    assert run["runs"] == 1
    assert (
        client.post(
            "/gtm/deletions", json={"run_id": "r2", "deleted_by": "Sam"}
        ).status_code
        == 404
    )
    page = client.get(
        "/gtm/deletions", params={"space_id": SPACE, "limit": 1}
    ).json()
    assert page["entries"][0]["kind"] == "run"
    rest = client.get(
        "/gtm/deletions",
        params={"space_id": SPACE, "after": page["next_after"]},
    ).json()
    assert [line["domain"] for line in rest["entries"]] == ["acme.example"]
    assert rest["next_after"] is None
    for bad in (
        {"run_id": "x", "space_id": SPACE},
        {"space_id": SPACE},
        {"no_space": True, "all_in_space": True},
        {"space_id": SPACE, "q": "a", "domains": ["a.example"]},
    ):
        refused = client.post("/gtm/deletions/preview", json=bad).json()
        assert refused["code"] == 100


def test_api_reports_a_block(client):
    client.store.create_run(
        "running",
        "account-outreach",
        {"inputs": {"company_domain": "acme.example"}},
        space_id=SPACE,
    )
    answer = client.post(
        "/gtm/deletions",
        json={
            "space_id": SPACE,
            "domains": ["acme.example"],
            "deleted_by": "S",
        },
    )
    assert answer.status_code == 409
    detail = answer.json()["detail"]
    assert detail["code"] == "researching"
    assert detail["deleted"]["accounts"] == 0


def test_api_retention(client):
    assert client.get(f"/gtm/spaces/{SPACE}/retention").json() == {
        "days": None
    }
    too_short = client.put(f"/gtm/spaces/{SPACE}/retention", json={"days": 29})
    assert too_short.json()["code"] == 100
    saved = client.put(f"/gtm/spaces/{SPACE}/retention", json={"days": 90})
    assert saved.json() == {"days": 90, "runs": 0, "drafts": 0}
    assert client.get(
        f"/gtm/spaces/{SPACE}/retention/preview", params={"days": 3650}
    ).json() == {"runs": 0, "drafts": 0}
    too_long = client.get(
        f"/gtm/spaces/{SPACE}/retention/preview", params={"days": 3651}
    )
    assert too_long.json()["code"] == 100


def test_api_deletes_a_space_and_stops_its_runs(client):
    store = client.store
    seed(store, "acme.example", "zq12")
    store.create_run(
        "running",
        "account-outreach",
        {"inputs": {"company_domain": "beta.example"}},
        space_id=SPACE,
    )
    answer = client.delete(f"/gtm/spaces/{SPACE}")
    assert answer.status_code == 200
    assert answer.json() == {"mailbox": None, "hubspot": None}
    assert rows_with(store, SPACE) == {}
    assert store.closing == set()


def test_api_keeps_a_space_whose_save_does_not_end(client, monkeypatch):
    store = client.store
    run_id = seed(store, "acme.example", "zq13")
    monkeypatch.setattr(deletion_module, "STOP_TIMEOUT_SECONDS", 0.05)
    drafts = get_drafts_folder_service()
    drafts._saving.add(store.get_run(run_id).result.review_item.id)
    try:
        answer = client.delete(f"/gtm/spaces/{SPACE}")
    finally:
        drafts._saving.clear()
    assert answer.status_code == 503
    assert "save to a drafts folder" in answer.json()["detail"]["message"]
    assert rows_with(store, "zq13")
    # Runs start in the Space again.
    assert store.closing == set()
    assert store.create_run(
        "after",
        "account-outreach",
        {"inputs": {"company_domain": "beta.example"}},
        space_id=SPACE,
    )
