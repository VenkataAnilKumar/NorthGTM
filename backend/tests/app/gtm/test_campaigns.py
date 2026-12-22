# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""Phase 7: campaigns, their queue in the Brain and their API (ADR 0009)."""

from __future__ import annotations

import asyncio
import logging
import re
import threading
import time
import uuid
from contextlib import contextmanager
from datetime import UTC, datetime

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from northgtm_engine import RunResult
from northgtm_gtm import ImportRow, ReviewStatus, Seniority

from app.auth import require_local_control_principal
from app.controller import gtm_controller
from app.exception.handler import register_exception_handlers
from app.gtm import campaigns as campaigns_module, service as service_module
from app.gtm.campaigns import (
    CampaignFullError,
    CampaignNameTakenError,
    CampaignRunActiveError,
    CampaignRunStateError,
    NoMatchingContactError,
    NotInSpaceError,
    RunSettings,
)
from app.gtm.deletion import Accounts, GtmDeletions
from app.gtm.hubspot_store import HubSpotStore
from app.gtm.service import (
    GtmService,
    ModelSettings,
    StartRunRequest,
    default_playbooks_dir,
)
from app.gtm.store import GtmStore, RunState, TooManyRunsError

SPACE = "space_a"
NOW = datetime(2026, 12, 16, tzinfo=UTC).isoformat()
KEY = "sk-campaign-secret-key"
MODEL = ModelSettings(
    model_platform="openai-compatible-model", model_type="m", api_key=KEY
)


class GatedRunner:
    """Stands in for CamelRunner: answers for whichever account the prompt
    is about, and waits at ``gate`` while it is closed."""

    gate: asyncio.Event | None = None
    started: list[str] = []
    fail: set[str] = set()

    def __init__(self, model_factory, tools=None, *, max_iteration=20):
        pass

    async def run(self, agent, prompt, output_type):
        if agent.name == "scout":
            domain = re.search(r"fact about (\S+) taken", prompt).group(1)
            GatedRunner.started.append(domain)
            if GatedRunner.gate is not None:
                await GatedRunner.gate.wait()
            if domain in GatedRunner.fail:
                from northgtm_engine import EngineError

                raise EngineError(f"model failed for {domain}")
            raw = {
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
                    {
                        "id": "c1",
                        "text": "Hiring",
                        "source_ids": ["s1"],
                        "quote": "We are hiring.",
                    }
                ],
                "unknowns": [],
                "produced_by": {
                    "agent": "x",
                    "agent_version": "0",
                    "created_at": NOW,
                },
            }
        else:
            ids = re.search(
                r"Use exactly: id=(\S+) account_id=(\S+) contact_id=(\S+)",
                prompt,
            )
            raw = {
                "id": ids.group(1),
                "account_id": ids.group(2),
                "contact_id": ids.group(3),
                "channel": "email",
                "subject": "Hello",
                "body": "Saw you are hiring.",
                "claim_ids": ["c1"],
            }
        output = output_type.model_validate(raw)
        return RunResult[output_type](
            output=output, agent=agent.name, agent_version="0"
        )


@pytest.fixture
def svc(monkeypatch, tmp_path):
    monkeypatch.setattr(service_module, "CamelRunner", GatedRunner)
    monkeypatch.setattr(
        service_module, "open_homepage", lambda *a, **k: ("Home page.", False)
    )
    GatedRunner.gate = None
    GatedRunner.started = []
    GatedRunner.fail = set()
    return _service(tmp_path)


def _service(tmp_path) -> GtmService:
    return GtmService(
        GtmStore(tmp_path / "gtm.sqlite3"),
        default_playbooks_dir(),
        model_builder=lambda settings: object(),
    )


def seed(svc: GtmService, domains, contacts=None, suppressed=()):
    """Import ``domains`` into the Space, store ``contacts`` (domain ->
    [(name, title, email)]) and suppress addresses."""
    svc.store.import_accounts(
        SPACE, [ImportRow(row=i + 2, domain=d) for i, d in enumerate(domains)]
    )
    with svc.store._connect() as db:
        for domain, people in (contacts or {}).items():
            for name, title, email in people:
                db.execute(
                    "INSERT INTO gtm_contacts(id, space_id, domain, hubspot_id, name,"
                    " title, email, import_id, imported_at) VALUES (?,?,?,?,?,?,?,?,?)",
                    (
                        uuid.uuid4().hex,
                        SPACE,
                        domain,
                        uuid.uuid4().hex,
                        name,
                        title,
                        email,
                        "imp",
                        NOW,
                    ),
                )
        for entry in suppressed:
            db.execute(
                "INSERT INTO gtm_suppressions(space_id, entry, added_at) VALUES (?,?,?)",
                (SPACE, entry, NOW),
            )


def settings(**overrides) -> RunSettings:
    data = {
        "playbook_id": "account-outreach",
        "persona": "RevOps",
        "angle": "",
        "title_words": ["RevOps"],
        "seniority": Seniority.MANAGER,
        "scope": "all",
    }
    data.update(overrides)
    return RunSettings(**data)


@contextmanager
def svc_saves():
    """No save to a drafts folder is going in these tests."""
    yield frozenset()


async def _until(condition, timeout=10.0):
    deadline = asyncio.get_running_loop().time() + timeout
    while not condition():
        assert asyncio.get_running_loop().time() < deadline, "timed out"
        await asyncio.sleep(0.01)


async def _idle(svc: GtmService) -> None:
    for _ in range(50):
        await asyncio.wait_for(svc.wait_idle(), 10)
        await asyncio.sleep(0.01)
        if not svc.campaigns._tasks and not svc._tasks:
            return


THREE = {
    "a.example": [("Ana", "RevOps lead", "ana@a.example")],
    "b.example": [("Bo", "RevOps", "bo@b.example")],
    "c.example": [("Cy", "VP RevOps", "cy@c.example")],
}


# -- campaigns and their accounts -----------------------------------------
def test_names_are_unique_in_a_space_ignoring_case(svc):
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, " Q1 list ")
    assert campaign.name == "Q1 list"
    with pytest.raises(CampaignNameTakenError):
        store.create(SPACE, "q1 LIST")
    store.create("space_b", "Q1 list")  # another Space
    other, _, _ = store.create(SPACE, "Other")
    with pytest.raises(CampaignNameTakenError):
        store.rename(other.id, "Q1 List")
    assert store.rename(other.id, "Renamed").name == "Renamed"


def test_select_all_takes_every_account_in_the_space_researched_or_imported(
    svc,
):
    seed(svc, ["a.example", "b.example"])
    svc.store.create_run(
        "r1",
        "account-outreach",
        {"inputs": {"company_domain": "old.example"}},
        space_id=SPACE,
    )
    store = svc.campaigns.store
    assert store.count_space_accounts(SPACE) == 3
    campaign, added, already = store.create(SPACE, "All", all_in_space=True)
    assert (added, already, campaign.accounts) == (3, 0, 3)
    assert store.add_accounts(
        campaign.id, ["A.example", "b.example"], False
    ) == (0, 2)
    # Select all, then unticking one, adds every other account.
    most, added, _ = store.create(
        SPACE, "Most", all_in_space=True, except_domains=["https://A.example"]
    )
    assert added == 2
    assert "a.example" not in {
        row.domain for row in store.accounts(most.id).accounts
    }


def test_an_account_outside_the_space_or_past_the_limit_is_refused(
    svc, monkeypatch
):
    seed(svc, ["a.example", "b.example", "c.example"])
    store = svc.campaigns.store
    with pytest.raises(NotInSpaceError):
        store.create(SPACE, "X", ["a.example", "nope.example"])
    assert store.list(SPACE) == []  # nothing was created
    monkeypatch.setattr(campaigns_module, "MAX_CAMPAIGN_ACCOUNTS", 2)
    campaign, _, _ = store.create(SPACE, "Small", ["a.example"])
    with pytest.raises(CampaignFullError) as error:
        store.add_accounts(campaign.id, ["b.example", "c.example"], False)
    assert (error.value.current, error.value.adding) == (1, 2)
    assert store.get(campaign.id).accounts == 1


def test_accounts_page_by_cursor_in_added_order(svc):
    domains = [f"d{i}.example" for i in range(5)]
    seed(svc, domains)
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Five", domains)
    first = store.accounts(campaign.id, 0, 2)
    assert [a.domain for a in first.accounts] == domains[:2]
    assert first.total == 5 and first.next_after is not None
    store.remove_account(campaign.id, "d0.example")  # doesn't shift the cursor
    second = store.accounts(campaign.id, first.next_after, 2)
    assert [a.domain for a in second.accounts] == domains[2:4]
    assert {a.state for a in second.accounts} == {"not_run"}


# -- matching and the preview ---------------------------------------------
def test_preview_counts_matches_suppressed_and_researched_accounts(
    svc, monkeypatch
):
    monkeypatch.setenv("NORTHGTM_GTM_MAX_CONCURRENT_RUNS", "3")
    seed(
        svc,
        ["a.example", "b.example", "csv.example", "s.example"],
        {**THREE, "s.example": [("Sid", "RevOps", "sid@s.example")]},
        suppressed=["@s.example"],
    )
    svc.store.create_run(
        "done",
        "account-outreach",
        {"inputs": {"company_domain": "a.example"}},
        space_id=SPACE,
    )
    with svc.store._connect() as db:
        db.execute("UPDATE playbook_runs SET state='completed'")
    store = svc.campaigns.store
    campaign, _, _ = store.create(
        SPACE, "P", ["a.example", "b.example", "csv.example", "s.example"]
    )
    preview = store.preview(campaign.id, "revops", "all", 3)
    assert preview.model_dump() == {
        "total": 4,
        "matched": 2,
        "unmatched": 2,
        "researched_before": 1,
        "without_draft": 4,
        "slots": 2,
    }
    assert store.preview(campaign.id, "Finance", "all", 1).matched == 0
    assert store.preview(campaign.id, "Finance", "all", 1).slots == 1


@pytest.mark.asyncio
async def test_a_campaign_run_with_no_match_starts_nothing(svc):
    seed(svc, ["csv.example"])
    campaign, _, _ = svc.campaigns.store.create(SPACE, "None", ["csv.example"])
    with pytest.raises(NoMatchingContactError):
        await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    assert svc.campaigns.store.get(campaign.id).latest_run is None


@pytest.mark.asyncio
async def test_only_account_playbooks_and_some_title_words(svc):
    seed(svc, ["a.example"], THREE)
    campaign, _, _ = svc.campaigns.store.create(SPACE, "C", ["a.example"])
    with pytest.raises(ValueError, match="can't run on a campaign"):
        await svc.campaigns.start(
            campaign.id, settings(playbook_id="launch-kit"), MODEL, None
        )
    with pytest.raises(ValueError, match="title word"):
        await svc.campaigns.start(
            campaign.id, settings(title_words=[]), MODEL, None
        )


# -- the queue -------------------------------------------------------------
@pytest.mark.asyncio
async def test_a_campaign_runs_every_matched_account_one_slot_at_a_time(svc):
    seed(svc, [*THREE, "csv.example"], THREE)
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", [*THREE, "csv.example"])
    GatedRunner.gate = asyncio.Event()
    run = await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    assert run.counts.researching == 1 and run.counts.waiting == 2
    assert run.counts.no_match == 1 and (run.done, run.total) == (0, 3)
    # With the default cap of 2 the campaign leaves one slot free (C-8).
    await _until(lambda: GatedRunner.started)
    await asyncio.sleep(0.05)
    assert len(GatedRunner.started) == 1
    GatedRunner.gate.set()
    await _until(lambda: store.get_run(run.id).state == "finished")
    await _idle(svc)
    done = store.get_run(run.id)
    assert done.counts.in_review == 3 and done.counts.no_match == 1
    assert (done.done, done.total) == (3, 3)
    assert done.ended_at is not None
    assert GatedRunner.started == ["a.example", "b.example", "c.example"]
    # Each account's own run records the campaign; the contact is the match,
    # with seniority raised by the title (C-15).
    runs = {
        r.request["inputs"]["company_domain"]: r
        for r in svc.store.list_runs(space_id=SPACE)
    }
    assert {r.campaign_id for r in runs.values()} == {campaign.id}
    assert runs["a.example"].request["contact"]["name"] == "Ana"
    assert runs["a.example"].request["contact"]["seniority"] == "manager"
    assert runs["c.example"].request["contact"]["seniority"] == "vp"
    page = store.accounts(campaign.id)
    assert [(a.domain, a.state) for a in page.accounts] == [
        ("a.example", "in_review"),
        ("b.example", "in_review"),
        ("c.example", "in_review"),
        ("csv.example", "no_match"),
    ]
    assert page.accounts[0].contact.name == "Ana"


@pytest.mark.asyncio
async def test_a_person_can_start_research_while_a_campaign_runs(svc):
    seed(svc, list(THREE), THREE)
    campaign, _, _ = svc.campaigns.store.create(SPACE, "Q1", list(THREE))
    GatedRunner.gate = asyncio.Event()
    await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    await _until(lambda: GatedRunner.started)
    by_hand = StartRunRequest(
        playbook_id="account-outreach",
        inputs={"company_domain": "hand.example", "persona": "RevOps"},
        contact={
            "id": "h1",
            "account_id": "hand.example",
            "name": "Hu",
            "seniority": "manager",
        },
        space_id=SPACE,
        model=MODEL,
    )
    record = await svc.start_run_async(by_hand)
    assert record.campaign_id is None
    with pytest.raises(TooManyRunsError):  # the cap of 2 is reached
        await svc.start_run_async(by_hand)
    GatedRunner.gate.set()
    await _until(
        lambda: (
            svc.campaigns.store.get(campaign.id).latest_run.state == "finished"
        )
    )
    await _idle(svc)


@pytest.mark.asyncio
async def test_two_campaigns_together_leave_one_slot_free(svc):
    seed(svc, list(THREE), THREE)
    store = svc.campaigns.store
    first, _, _ = store.create(SPACE, "Q1", ["a.example", "b.example"])
    second, _, _ = store.create(SPACE, "Q2", ["c.example"])
    GatedRunner.gate = asyncio.Event()
    one = await svc.campaigns.start(first.id, settings(), MODEL, None)
    two = await svc.campaigns.start(second.id, settings(), MODEL, None)
    await _until(lambda: GatedRunner.started)
    await asyncio.sleep(0.05)
    # One slot of the default 2 for all campaign runs (C-8).
    assert GatedRunner.started == ["a.example"]
    assert store.get_run(two.id).counts.waiting == 1
    GatedRunner.gate.set()
    await _until(lambda: store.get_run(two.id).state == "finished")
    await _until(lambda: store.get_run(one.id).state == "finished")
    await _idle(svc)
    assert sorted(GatedRunner.started) == [
        "a.example",
        "b.example",
        "c.example",
    ]


@pytest.mark.asyncio
async def test_a_pump_during_start_or_resume_does_not_pause_the_run(
    svc, monkeypatch
):
    seed(svc, list(THREE), THREE)
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", list(THREE))
    GatedRunner.gate = asyncio.Event()
    stored = threading.Event()
    release = threading.Event()
    create_run = store.create_run

    def slow_create_run(*args):
        run_id = create_run(*args)
        stored.set()
        release.wait(5)
        return run_id

    monkeypatch.setattr(store, "create_run", slow_create_run)
    start = asyncio.create_task(
        svc.campaigns.start(campaign.id, settings(), MODEL, None)
    )
    await asyncio.to_thread(stored.wait, 5)
    # A run ending elsewhere pumps while the run is stored but not started.
    pump = asyncio.create_task(svc.campaigns.pump())
    await asyncio.sleep(0.05)
    release.set()
    run = await start
    await pump
    assert store.get_run(run.id).state == "running"
    await svc.campaigns.pause(run.id)
    set_state = store.set_state
    stored.clear()
    release.clear()

    def slow_set_state(*args):
        set_state(*args)
        if args[2] == "running":
            stored.set()
            release.wait(5)

    monkeypatch.setattr(store, "set_state", slow_set_state)
    resume = asyncio.create_task(svc.campaigns.resume(run.id, MODEL, None))
    await asyncio.to_thread(stored.wait, 5)
    pump = asyncio.create_task(svc.campaigns.pump())
    await asyncio.sleep(0.05)
    release.set()
    await resume
    await pump
    assert store.get_run(run.id).state == "running"
    assert store.get_run(run.id).paused_by is None
    await svc.campaigns.cancel(run.id)
    GatedRunner.gate.set()
    await _idle(svc)


@pytest.mark.asyncio
async def test_one_failure_does_not_stop_the_others(svc, monkeypatch):
    seed(svc, list(THREE), THREE)
    GatedRunner.fail = {"b.example"}
    real = svc._prepare_run

    def prepare(request, campaign=None, **kwargs):
        if request.inputs["company_domain"] == "c.example":
            raise ValueError("could not start")
        return real(request, campaign, **kwargs)

    monkeypatch.setattr(svc, "_prepare_run", prepare)
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", list(THREE))
    run = await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    await _until(lambda: store.get_run(run.id).state == "finished")
    await _idle(svc)
    done = store.get_run(run.id)
    assert (done.counts.in_review, done.counts.failed) == (1, 2)
    reasons = {
        a.domain: a.reason for a in store.accounts(campaign.id).accounts
    }
    assert reasons["c.example"] == "could not start"
    assert "model failed for b.example" in reasons["b.example"]


@pytest.mark.asyncio
async def test_an_account_deleted_as_it_is_reached_is_not_run(
    svc, monkeypatch
):
    """The pump reads the next account, then the account is deleted before
    its run is stored (ADR 0013): no run starts for it."""
    seed(svc, list(THREE), THREE)
    store = svc.campaigns.store
    deletions = GtmDeletions(svc.store, svc_saves)
    real = store.next_waiting

    def next_then_delete(run_id):
        waiting = real(run_id)
        if waiting is not None and waiting[0] == "b.example":
            deletions.delete_accounts(
                Accounts(space_id=SPACE, domains=["b.example"]), "Sam"
            )
        return waiting

    monkeypatch.setattr(store, "next_waiting", next_then_delete)
    campaign, _, _ = store.create(SPACE, "Q1", list(THREE))
    run = await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    await _until(lambda: store.get_run(run.id).state == "finished")
    await _idle(svc)
    assert GatedRunner.started == ["a.example", "c.example"]
    assert {
        r.request["inputs"]["company_domain"]
        for r in svc.store.list_runs(space_id=SPACE)
    } == {"a.example", "c.example"}


@pytest.mark.asyncio
async def test_pause_resume_and_cancel(svc):
    seed(svc, list(THREE), THREE)
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", list(THREE))
    GatedRunner.gate = asyncio.Event()
    run = await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    with pytest.raises(CampaignRunActiveError):
        await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    paused = await svc.campaigns.pause(run.id)
    assert (paused.state, paused.paused_by) == ("paused", "person")
    GatedRunner.gate.set()  # the run in progress finishes; nothing new starts
    await _until(lambda: store.get_run(run.id).counts.in_review == 1)
    await _idle(svc)
    assert store.get_run(run.id).counts.waiting == 2
    with pytest.raises(CampaignRunStateError):
        await svc.campaigns.pause(run.id)

    GatedRunner.gate.clear()
    other = ModelSettings(
        model_platform="openai-compatible-model", model_type="other"
    )
    resumed = await svc.campaigns.resume(run.id, other, None)
    assert (resumed.state, resumed.model_type) == ("running", "other")
    await _until(lambda: len(GatedRunner.started) == 2)
    cancelled = await svc.campaigns.cancel(run.id)
    await _idle(svc)
    cancelled = store.get_run(run.id)
    assert cancelled.state == "cancelled" and cancelled.ended_at is not None
    assert (cancelled.counts.in_review, cancelled.counts.cancelled) == (1, 2)
    assert len(GatedRunner.started) == 2


@pytest.mark.asyncio
async def test_a_restart_pauses_the_run_and_no_key_is_stored(svc, tmp_path):
    seed(svc, list(THREE), THREE)
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", list(THREE))
    GatedRunner.gate = asyncio.Event()
    run = await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    await _until(lambda: GatedRunner.started)

    restarted = _service(tmp_path)  # what a new Brain process sees
    after = restarted.campaigns.store.get_run(run.id)
    assert (after.state, after.paused_by) == ("paused", "restart")
    assert after.counts.failed == 1 and after.counts.waiting == 2
    for path in tmp_path.glob("gtm.sqlite3*"):
        assert KEY.encode() not in path.read_bytes()

    GatedRunner.gate.set()
    await svc.campaigns.cancel(run.id)
    await _idle(svc)


@pytest.mark.asyncio
async def test_a_run_with_nothing_waiting_finishes_on_restart(svc, tmp_path):
    seed(svc, ["a.example"], THREE)
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", ["a.example"])
    GatedRunner.gate = asyncio.Event()
    run = await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    await _until(lambda: GatedRunner.started)
    restarted = _service(tmp_path)
    assert restarted.campaigns.store.get_run(run.id).state == "finished"
    GatedRunner.gate.set()
    await _idle(svc)


@pytest.mark.asyncio
async def test_removed_accounts_and_deleted_contacts_are_not_run(svc):
    seed(
        svc,
        [*THREE, "d.example"],
        {**THREE, "d.example": [("Di", "RevOps", "di@d.example")]},
    )
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", [*THREE, "d.example"])
    GatedRunner.gate = asyncio.Event()
    run = await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    await _until(lambda: GatedRunner.started)
    store.remove_account(campaign.id, "b.example")  # from the campaign
    account = next(
        a for a in svc.store.list_accounts(SPACE) if a.domain == "c.example"
    )
    assert account.campaigns == 1
    svc.store.remove_account(account.id)  # from the Space
    HubSpotStore(svc.store).delete_contacts(SPACE, "d.example")
    GatedRunner.gate.set()
    await _until(lambda: store.get_run(run.id).state == "finished")
    await _idle(svc)
    assert GatedRunner.started == ["a.example"]
    done = store.get_run(run.id)
    assert (done.counts.in_review, done.counts.no_match, done.total) == (
        1,
        1,
        1,
    )
    assert [a.domain for a in store.accounts(campaign.id).accounts] == [
        "a.example",
        "d.example",
    ]
    with svc.store._connect() as db:
        row = db.execute(
            "SELECT contact_json FROM gtm_campaign_run_accounts WHERE domain='d.example'"
        ).fetchone()
    assert row["contact_json"] is None


@pytest.mark.asyncio
async def test_a_later_run_can_take_only_accounts_without_a_draft(svc):
    seed(svc, list(THREE), THREE)
    GatedRunner.fail = {"b.example"}
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", ["a.example", "b.example"])
    first = await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    await _until(lambda: store.get_run(first.id).state == "finished")
    await _idle(svc)
    store.add_accounts(campaign.id, ["c.example"], False)
    assert store.preview(campaign.id, "RevOps", "without_draft", 2).total == 2
    GatedRunner.fail = set()
    GatedRunner.started = []
    second = await svc.campaigns.start(
        campaign.id, settings(scope="without_draft"), MODEL, None
    )
    await _until(lambda: store.get_run(second.id).state == "finished")
    await _idle(svc)
    assert GatedRunner.started == ["b.example", "c.example"]


@pytest.mark.asyncio
async def test_deleting_a_campaign_cancels_its_run_and_keeps_its_drafts(svc):
    seed(svc, list(THREE), THREE)
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", list(THREE))
    GatedRunner.gate = asyncio.Event()
    run = await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    await _until(lambda: GatedRunner.started)
    GatedRunner.gate.set()
    await _until(lambda: store.get_run(run.id).counts.in_review >= 1)
    await svc.campaigns.delete_campaign(campaign.id)
    await _idle(svc)
    assert store.list(SPACE) == []
    runs = svc.store.list_runs(space_id=SPACE)
    assert runs and {r.campaign_id for r in runs} == {campaign.id}
    assert all(r.state is not RunState.RUNNING for r in runs)
    views = svc.store.list_review_views(ReviewStatus.PENDING, space_id=SPACE)
    assert views and {record.campaign_id for record, _ in views} == {
        campaign.id
    }


@pytest.mark.asyncio
async def test_review_items_page_newest_first_by_cursor(svc):
    seed(svc, list(THREE), THREE)
    store = svc.campaigns.store
    campaign, _, _ = store.create(SPACE, "Q1", list(THREE))
    run = await svc.campaigns.start(campaign.id, settings(), MODEL, None)
    await _until(lambda: store.get_run(run.id).state == "finished")
    await _idle(svc)
    first, total = store.review_page(
        campaign.id, ReviewStatus.PENDING, None, 2
    )
    assert total == 3 and len(first) == 2
    last = first[-1][0]
    rest, _ = store.review_page(
        campaign.id,
        ReviewStatus.PENDING,
        (last.created_at.isoformat(), last.item.id),
        2,
    )
    seen = [r.item.id for r, _ in first + rest]
    assert len(seen) == 3 and len(set(seen)) == 3


# -- the API ---------------------------------------------------------------
@pytest.fixture
def client(svc, monkeypatch):
    monkeypatch.setattr(gtm_controller, "get_gtm_service", lambda: svc)
    from app.controller import gtm_campaigns_controller

    monkeypatch.setattr(
        gtm_campaigns_controller, "get_gtm_service", lambda: svc
    )
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)
    app.dependency_overrides[require_local_control_principal] = lambda: None
    with TestClient(app) as test_client:
        yield test_client


def test_api_creates_adds_and_refuses(client, svc, monkeypatch):
    seed(svc, list(THREE), THREE)
    created = client.post(
        f"/gtm/spaces/{SPACE}/campaigns",
        json={"name": "Q1", "domains": ["a.example"]},
    )
    assert created.status_code == 201
    body = created.json()
    assert (body["added"], body["campaign"]["accounts"]) == (1, 1)
    campaign_id = body["campaign"]["id"]
    taken = client.post(f"/gtm/spaces/{SPACE}/campaigns", json={"name": "q1"})
    assert (
        taken.status_code == 409
        and taken.json()["detail"]["code"] == "name_taken"
    )
    both = client.post(
        f"/gtm/campaigns/{campaign_id}/accounts",
        json={"domains": ["b.example"], "all_in_space": True},
    )
    # The app-wide convention: a request validation error is HTTP 200, code 100.
    assert both.json()["code"] == 100
    left_out = client.post(
        f"/gtm/campaigns/{campaign_id}/accounts",
        json={"domains": ["b.example"], "except_domains": ["c.example"]},
    )
    assert left_out.json()["code"] == 100
    added = client.post(
        f"/gtm/campaigns/{campaign_id}/accounts", json={"all_in_space": True}
    )
    assert added.json() == {"added": 2, "already": 1}
    assert client.get(f"/gtm/spaces/{SPACE}/accounts/count").json() == {
        "total": 3
    }
    monkeypatch.setattr(campaigns_module, "MAX_CAMPAIGN_ACCOUNTS", 3)
    seed(svc, ["d.example"])
    full = client.post(
        f"/gtm/campaigns/{campaign_id}/accounts",
        json={"domains": ["d.example"]},
    )
    assert full.status_code == 409
    detail = full.json()["detail"]
    assert (detail["code"], detail["current"], detail["adding"]) == (
        "campaign_full",
        3,
        1,
    )
    preview = client.post(
        f"/gtm/campaigns/{campaign_id}/preview", json={"title_words": "revops"}
    )
    assert preview.json()["matched"] == 3
    missing = client.delete(
        f"/gtm/campaigns/{campaign_id}/accounts/zzz.example"
    )
    assert missing.status_code == 404
    assert (
        client.delete(
            f"/gtm/campaigns/{campaign_id}/accounts/a.example"
        ).status_code
        == 204
    )
    assert (
        client.get(f"/gtm/campaigns/{campaign_id}/accounts").json()["total"]
        == 2
    )
    assert client.get("/gtm/campaigns/nope").status_code == 404


def test_api_never_returns_the_model_key(client, svc, caplog):
    seed(svc, list(THREE), THREE)
    campaign_id = client.post(
        f"/gtm/spaces/{SPACE}/campaigns",
        json={"name": "Q1", "all_in_space": True},
    ).json()["campaign"]["id"]
    # A refused request doesn't echo the key in its errors or the log.
    with caplog.at_level(logging.WARNING):
        refused = client.post(
            f"/gtm/campaigns/{campaign_id}/runs",
            json={
                "playbook_id": "account-outreach",
                "persona": "RevOps",
                "title_words": "RevOps",
                "model": {"model_platform": "openai", "api_key": KEY},
            },
        )
    assert refused.json()["code"] == 100
    assert KEY not in refused.text and KEY not in caplog.text
    started = client.post(
        f"/gtm/campaigns/{campaign_id}/runs",
        json={
            "playbook_id": "account-outreach",
            "persona": "RevOps",
            "title_words": "RevOps",
            "seniority": "manager",
            "model": MODEL.model_dump(),
        },
    )
    assert started.status_code == 202, started.text
    run_id = started.json()["id"]
    for response in (
        started,
        client.get(f"/gtm/campaigns/{campaign_id}"),
        client.get("/gtm/campaign-runs"),
        client.get(f"/gtm/campaigns/{campaign_id}/accounts"),
    ):
        assert KEY not in response.text
    deadline = time.monotonic() + 10
    while (
        client.get(f"/gtm/campaigns/{campaign_id}").json()["latest_run"][
            "state"
        ]
        != "finished"
    ):
        assert time.monotonic() < deadline, "timed out"
        time.sleep(0.05)
    for response in (
        client.get(f"/gtm/campaigns/{campaign_id}"),
        client.get(f"/gtm/campaigns/{campaign_id}/review-items"),
    ):
        assert KEY not in response.text
    page = client.get(
        f"/gtm/campaigns/{campaign_id}/review-items", params={"limit": 2}
    ).json()
    assert page["total"] == 3 and len(page["items"]) == 2
    assert {item["campaign_id"] for item in page["items"]} == {campaign_id}
    rest = client.get(
        f"/gtm/campaigns/{campaign_id}/review-items",
        params={"limit": 2, "after": page["next_after"]},
    ).json()
    assert len(rest["items"]) == 1 and rest["next_after"] is None
    wrong = client.post(f"/gtm/campaign-runs/{run_id}/pause")
    assert (
        wrong.status_code == 409
        and wrong.json()["detail"]["code"] == "wrong_state"
    )
    assert client.post("/gtm/campaign-runs/nope/pause").status_code == 404
