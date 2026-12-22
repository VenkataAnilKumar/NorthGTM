# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Phase 12: the MCP server, its tools and its settings API (ADR 0014).
Tool calls go through the ``mcp`` package's own client over HTTP."""

from __future__ import annotations

import asyncio
import json
import socket
import sqlite3
from contextlib import asynccontextmanager

import httpx
import pytest
import pytest_asyncio
from fastapi import FastAPI
from fastapi.testclient import TestClient
from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client

from app.auth import require_local_control_principal
from app.component import code
from app.controller import gtm_controller, gtm_mcp_controller
from app.exception.handler import register_exception_handlers
from app.gtm import service as service_module
from app.gtm.deletion import _space_tables
from app.gtm.mcp_server import Runtime, _Guard
from app.gtm.mcp_store import CALLS_KEPT, McpStore
from app.gtm.store import TooManyRunsError
from tests.app.gtm.test_campaigns import (
    KEY,
    MODEL,
    SPACE,
    THREE,
    GatedRunner,
    _idle,
    _service,
    seed,
)
from tests.app.gtm.test_lists import research

ACCOUNT = "a" * 64
OTHER_ACCOUNT = "b" * 64
OTHER_SPACE = "space_b"
ARCHIVED = "space_archived"
CAMPAIGN_RUN = {
    "playbook": "account-outreach",
    "title_words": "RevOps",
    "persona": "RevOps",
    "accounts": "all",
}
TOOLS = {
    "list_spaces",
    "list_accounts",
    "get_account",
    "get_run",
    "list_review_items",
    "search",
    "list_campaigns",
    "get_campaign",
    "list_deal_exports",
    "start_account_run",
    "start_battlecard",
    "start_launch_kit",
    "start_pipeline_digest",
    "start_campaign_run",
}


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


@pytest.fixture
def svc(monkeypatch, tmp_path):
    monkeypatch.setattr(service_module, "CamelRunner", GatedRunner)
    monkeypatch.setattr(
        service_module, "open_homepage", lambda *a, **k: ("Home page.", False)
    )
    monkeypatch.setenv("NO_PROXY", "127.0.0.1,localhost")
    monkeypatch.setenv("no_proxy", "127.0.0.1,localhost")
    GatedRunner.gate = None
    GatedRunner.started = []
    GatedRunner.fail = set()
    service = _service(tmp_path)
    monkeypatch.setattr(service_module, "_service", service)
    gtm_mcp_controller.get_mcp_server.cache_clear()
    yield service
    gtm_mcp_controller.get_mcp_server.cache_clear()


class Env:
    def __init__(self, svc, port: int, token: str) -> None:
        self.svc = svc
        self.server = gtm_mcp_controller.get_mcp_server()
        self.store: McpStore = self.server.store
        self.port = port
        self.token = token
        self.url = f"http://127.0.0.1:{port}/mcp"

    def runtime(self, account=ACCOUNT, model=MODEL, spaces=None) -> None:
        self.server.runtimes.put(
            Runtime(
                account=account,
                spaces=spaces
                if spaces is not None
                else {SPACE: "EU", OTHER_SPACE: "US"},
                model=model,
                search=None,
            )
        )

    @asynccontextmanager
    async def session(self, token: str | None = None):
        headers = {"Authorization": f"Bearer {token or self.token}"}
        async with streamablehttp_client(self.url, headers=headers) as (
            read,
            write,
            _,
        ):
            async with ClientSession(read, write) as session:
                await session.initialize()
                yield session

    async def call(self, tool: str, **arguments):
        async with self.session() as session:
            return await session.call_tool(tool, arguments)

    async def ok(self, tool: str, **arguments) -> dict:
        result = await self.call(tool, **arguments)
        assert not result.isError, result.content[0].text
        return result.structuredContent

    async def refused(self, tool: str, **arguments) -> str:
        result = await self.call(tool, **arguments)
        assert result.isError
        return result.content[0].text

    def calls(self):
        return self.store.calls(ACCOUNT, None, 100)


@pytest_asyncio.fixture
async def env(svc):
    port = free_port()
    server = gtm_mcp_controller.get_mcp_server()
    server.store.save_settings(ACCOUNT, True, port, 20)
    token, _ = server.store.new_token(ACCOUNT)
    server.store.set_spaces(ACCOUNT, [SPACE, ARCHIVED])
    environment = Env(svc, port, token)
    environment.runtime()
    await server.apply()
    assert server.status(port, True) == "running"
    yield environment
    await _idle(svc)
    await server.close()


def raw(env: Env, headers: dict | None = None) -> httpx.Response:
    return httpx.post(
        env.url,
        headers={
            "Accept": "application/json, text/event-stream",
            "Content-Type": "application/json",
            **(headers or {}),
        },
        json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
        trust_env=False,
    )


# -- X-2, X-13: who may call ----------------------------------------------
@pytest.mark.asyncio
async def test_calls_need_the_current_token(env):
    assert (await asyncio.to_thread(raw, env)).status_code == 401
    wrong = {"Authorization": "Bearer not-the-token"}
    assert (await asyncio.to_thread(raw, env, wrong)).status_code == 401
    old = env.token
    env.token, _ = env.store.new_token(ACCOUNT)
    replaced = {"Authorization": f"Bearer {old}"}
    response = await asyncio.to_thread(raw, env, replaced)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    good = {"Authorization": f"Bearer {env.token}"}
    assert (await asyncio.to_thread(raw, env, good)).status_code == 200


@pytest.mark.asyncio
async def test_web_pages_and_other_hosts_are_refused(env):
    auth = {"Authorization": f"Bearer {env.token}"}
    evil_origin = {**auth, "Origin": "http://evil.example"}
    assert (await asyncio.to_thread(raw, env, evil_origin)).status_code == 403
    evil_host = {**auth, "Host": "evil.example"}
    assert (await asyncio.to_thread(raw, env, evil_host)).status_code == 421
    own = {**auth, "Origin": f"http://127.0.0.1:{env.port}"}
    assert (await asyncio.to_thread(raw, env, own)).status_code == 200


@pytest.mark.asyncio
async def test_a_call_from_another_address_is_refused(env):
    sent = []

    async def app(scope, receive, send):  # pragma: no cover - not reached
        raise AssertionError("reached the MCP app")

    async def send(message):
        sent.append(message)

    scope = {"type": "http", "client": ("10.0.0.5", 4000), "headers": []}
    await _Guard(app, env.server)(scope, None, send)
    assert sent[0]["status"] == 403


@pytest.mark.asyncio
async def test_signed_out_or_another_account_is_refused(env):
    auth = {"Authorization": f"Bearer {env.token}"}
    env.server.runtimes.clear()
    response = await asyncio.to_thread(raw, env, auth)
    assert response.status_code == 403
    assert response.json() == {
        "detail": "Sign in to NorthGTM on this computer."
    }
    # Another account signed in, with its own server on the same port.
    env.store.save_settings(OTHER_ACCOUNT, True, env.port, 20)
    env.runtime(account=OTHER_ACCOUNT)
    await env.server.apply()
    assert (await asyncio.to_thread(raw, env, auth)).status_code == 401


@pytest.mark.asyncio
async def test_before_the_first_runtime_it_says_still_starting(svc):
    port = free_port()
    server = gtm_mcp_controller.get_mcp_server()
    server.store.save_settings(ACCOUNT, True, port, 20)
    token, _ = server.store.new_token(ACCOUNT)
    await gtm_mcp_controller.start_at_boot()
    try:
        env = Env(svc, port, token)
        response = await asyncio.to_thread(
            raw, env, {"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 503
        assert response.json() == {
            "detail": "NorthGTM is still starting. Try again in a minute."
        }
    finally:
        await server.close()


@pytest.mark.asyncio
async def test_turning_it_off_stops_answering(env):
    env.store.save_settings(ACCOUNT, False, env.port, 20)
    await env.server.apply()
    with pytest.raises(httpx.ConnectError):
        await asyncio.to_thread(raw, env)


@pytest.mark.asyncio
async def test_a_port_in_use_is_reported(env):
    with socket.socket() as taken:
        taken.bind(("127.0.0.1", 0))
        taken.listen()
        port = taken.getsockname()[1]
        env.store.save_settings(ACCOUNT, True, port, 20)
        await env.server.apply()
        assert env.server.status(port, True) == "port_in_use"
    await env.server.apply()  # freed: the next runtime starts it
    assert env.server.status(port, True) == "running"


@pytest.mark.asyncio
async def test_it_restarts_on_a_port_with_connections_closing(env):
    async with httpx.AsyncClient(trust_env=False) as agent:
        await agent.post(env.url, json={})  # kept open: the server closes it
        env.store.save_settings(ACCOUNT, False, env.port, 20)
        await env.server.apply()
    env.store.save_settings(ACCOUNT, True, env.port, 20)
    await env.server.apply()
    assert env.server.status(env.port, True) == "running"


@pytest.mark.asyncio
async def test_a_failed_startup_is_tried_again(env, monkeypatch):
    async def fails(scope, receive, send):
        await receive()
        await send({"type": "lifespan.startup.failed", "message": "no"})

    port = free_port()
    env.store.save_settings(ACCOUNT, True, port, 20)
    with monkeypatch.context() as patch:
        patch.setattr(env.server, "_app", lambda port: fails)
        await env.server.apply()
        assert env.server.status(port, True) == "starting"
    await env.server.apply()
    assert env.server.status(port, True) == "running"


# -- X-3, X-9: what an agent sees -----------------------------------------
@pytest.mark.asyncio
async def test_the_tools_are_the_fourteen_and_none_decides(env):
    async with env.session() as session:
        listed = (await session.list_tools()).tools
    assert {tool.name for tool in listed} == TOOLS


@pytest.mark.asyncio
async def test_only_ticked_active_spaces_are_reachable(env):
    spaces = await env.ok("list_spaces")
    assert spaces == {"spaces": [{"space_id": SPACE, "name": "EU"}]}
    for space_id in (OTHER_SPACE, ARCHIVED, "space_gone"):
        assert (
            await env.refused("list_accounts", space_id=space_id)
        ) == "Space not found."
    research(env.svc.store, "nospace", "acme.example", "Claim", space_id=None)
    assert await env.refused("get_run", run_id="nospace") == "Run not found."


@pytest.mark.asyncio
async def test_unticked_on_runtime_when_no_longer_active(env, svc):
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)
    app.dependency_overrides[require_local_control_principal] = lambda: None
    with TestClient(app) as client:
        response = client.put(
            "/gtm/mcp/runtime",
            json={
                "account_scope_digest": ACCOUNT,
                "spaces": [{"id": OTHER_SPACE, "name": "U" * 255}],
                "model": None,
            },
        )
        assert response.status_code == 204
    assert env.store.spaces(ACCOUNT) == []


# -- X-4: read tools --------------------------------------------------------
@pytest.mark.asyncio
async def test_get_account_finds_one_among_many_like_it(env, svc):
    seed(svc, ["ai.example"])
    seed(svc, [f"a{i}.ai.example" for i in range(101)])
    account = await env.ok("get_account", space_id=SPACE, website="ai.example")
    assert account["runs"] == [] and account["contacts"] == []


@pytest.mark.asyncio
async def test_read_tools_return_what_the_app_shows(env, svc):
    seed(svc, list(THREE), THREE)
    research(svc.store, "r1", "a.example", "A hires", space_id=SPACE)
    research(svc.store, "r2", "x.example", "Other", space_id=OTHER_SPACE)
    campaign, _, _ = svc.campaigns.store.create(SPACE, "Q1", list(THREE))

    accounts = await env.ok("list_accounts", space_id=SPACE)
    assert {row["domain"] for row in accounts["accounts"]} == set(THREE)
    found = await env.ok("list_accounts", space_id=SPACE, query="b.ex")
    assert [row["domain"] for row in found["accounts"]] == ["b.example"]

    account = await env.ok("get_account", space_id=SPACE, website="a.example")
    assert account["brief_run_id"] == "r1"
    assert account["brief"]["claims"][0]["text"] == "A hires"
    assert account["contacts"][0]["email"] == "ana@a.example"
    assert [run["run_id"] for run in account["runs"]] == ["r1"]
    assert (
        await env.refused("get_account", space_id=SPACE, website="no.example")
    ) == "Account not found."

    run = await env.ok("get_run", run_id="r1")
    assert run["run"]["id"] == "r1"
    assert run["review_items"][0]["item"]["status"] == "pending"
    assert await env.refused("get_run", run_id="r2") == "Run not found."

    review = await env.ok("list_review_items", space_id=SPACE)
    assert [item["run_id"] for item in review["items"]] == ["r1"]

    hits = await env.ok("search", space_id=SPACE, query="hires")
    assert [claim["text"] for claim in hits["claims"]] == ["A hires"]

    listed = await env.ok("list_campaigns", space_id=SPACE)
    assert [c["name"] for c in listed["campaigns"]] == ["Q1"]
    one = await env.ok("get_campaign", campaign_id=campaign.id)
    assert one["accounts"]["total"] == 3

    exports = await env.ok("list_deal_exports", space_id=SPACE)
    assert exports == {"exports": [], "next_cursor": None}

    lines = env.calls()
    assert lines[0].tool == "list_deal_exports"
    assert lines[0].result == "ok" and lines[0].space_id == SPACE
    read = next(
        line for line in lines if (line.tool, line.result) == ("get_run", "ok")
    )
    assert read.run_id is None
    refused = next(line for line in lines if line.result == "refused")
    assert refused.reason == "Run not found." and refused.space_id is None


# -- X-5 to X-8: start tools --------------------------------------------------
@pytest.mark.asyncio
async def test_start_account_run_with_a_hubspot_contact(env, svc):
    seed(svc, ["a.example"], {"a.example": THREE["a.example"]})
    account = await env.ok("get_account", space_id=SPACE, website="a.example")
    started = await env.ok(
        "start_account_run",
        space_id=SPACE,
        website="https://www.a.example/",
        playbook="account-outreach",
        persona="RevOps",
        contact_id=account["contacts"][0]["id"],
    )
    record = svc.store.get_run(started["run_id"])
    assert record.started_by_agent is True
    assert record.request["contact"]["email"] == "ana@a.example"
    assert record.request["inputs"]["company_domain"] == "a.example"
    await _idle(svc)
    run = await env.ok("get_run", run_id=started["run_id"])
    assert run["review_items"][0]["started_by_agent"] is True
    assert env.store.used_today(ACCOUNT) == 1
    line = next(c for c in env.calls() if c.tool == "start_account_run")
    assert line.run_id == started["run_id"]


@pytest.mark.asyncio
async def test_start_tools_validate_as_the_app_does(env, svc):
    common = {"space_id": SPACE, "website": "a.example"}
    assert (
        await env.refused(
            "start_account_run", playbook="account-outreach", **common
        )
    ) == "Send contact_id or contact, not both."
    assert (
        await env.refused(
            "start_account_run",
            playbook="account-outreach",
            contact_id="nobody",
            **common,
        )
    ) == "Contact not found."
    # No persona here and none in the Space: the Brain's own refusal.
    message = await env.refused(
        "start_account_run",
        playbook="account-outreach",
        contact={"name": "Ana", "seniority": "manager"},
        **common,
    )
    assert "persona" in message
    assert env.store.used_today(ACCOUNT) == 0
    # Arguments FastMCP refuses before the tool runs: short and logged.
    message = await env.refused(
        "start_account_run",
        playbook="account-outreach",
        contact={"name": "Ana"},
        **common,
    )
    assert message == "Invalid input: contact.seniority: Field required."
    line = env.calls()[0]
    assert (line.tool, line.result, line.reason) == (
        "start_account_run",
        "refused",
        message,
    )


@pytest.mark.asyncio
async def test_no_model_starts_nothing(env, svc):
    env.runtime(model=None)
    message = await env.refused(
        "start_battlecard", space_id=SPACE, competitor_website="rival.example"
    )
    assert message == (
        "No model is selected in NorthGTM. Add one under Settings > Models."
    )
    assert svc.store.list_runs(10) == []


@pytest.mark.asyncio
async def test_the_daily_limit_stops_starts(env, svc):
    env.store.save_settings(ACCOUNT, True, env.port, 1)
    args = {
        "space_id": SPACE,
        "website": "a.example",
        "playbook": "account-outreach",
        "persona": "RevOps",
        "contact": {"name": "Ana", "seniority": "manager"},
    }
    started = await env.ok("start_account_run", **args)
    assert svc.store.get_run(started["run_id"]).started_by_agent
    message = await env.refused("start_account_run", **args)
    assert message == (
        "Today's limit of 1 agent runs is reached. It resets at midnight on "
        "this computer."
    )
    assert len(svc.store.list_runs(10)) == 1


@pytest.mark.asyncio
async def test_start_tools_map_inputs_to_playbooks(env, svc, monkeypatch):
    started = []

    async def start_run_async(request, started_by_agent=False):
        started.append((request, started_by_agent))
        return svc.store.create_run(
            f"r{len(started)}", request.playbook_id, {}, space_id=SPACE
        )

    monkeypatch.setattr(svc, "start_run_async", start_run_async)
    await env.ok(
        "start_battlecard", space_id=SPACE, competitor_website="rival.example"
    )
    await env.ok(
        "start_launch_kit",
        space_id=SPACE,
        launch_url="https://a.example/launch",
        persona="RevOps",
    )
    await env.ok("start_pipeline_digest", space_id=SPACE, export_id="exp1")
    assert [
        (r.playbook_id, r.inputs, r.space_id, r.model.api_key, by_agent)
        for r, by_agent in started
    ] == [
        (
            "competitive-battlecard",
            {"competitor_domain": "rival.example"},
            SPACE,
            KEY,
            True,
        ),
        (
            "launch-kit",
            {"launch_url": "https://a.example/launch", "persona": "RevOps"},
            SPACE,
            KEY,
            True,
        ),
        ("pipeline-digest", {"export": "exp1"}, SPACE, KEY, True),
    ]
    assert env.store.used_today(ACCOUNT) == 3


@pytest.mark.asyncio
async def test_a_campaign_run_counts_each_account(env, svc):
    seed(svc, list(THREE), THREE)
    campaign, _, _ = svc.campaigns.store.create(SPACE, "Q1", list(THREE))
    args = {"campaign_id": campaign.id, **CAMPAIGN_RUN}
    env.store.save_settings(ACCOUNT, True, env.port, 2)
    assert (await env.refused("start_campaign_run", **args)) == (
        "This campaign run would start 3 runs; 2 are left today."
    )
    env.store.save_settings(ACCOUNT, True, env.port, 20)
    started = await env.ok("start_campaign_run", **args)
    assert started["accounts_to_start"] == 3
    assert env.store.used_today(ACCOUNT) == 3
    run = svc.campaigns.store.get_run(started["campaign_run_id"])
    assert run.started_by_agent is True
    await _idle(svc)
    runs = svc.store.list_runs(10, space_id=SPACE)
    assert len(runs) == 3 and all(r.started_by_agent for r in runs)
    line = env.calls()[0]
    assert line.campaign_run_id == started["campaign_run_id"]
    assert line.campaign_id == campaign.id


@pytest.mark.asyncio
async def test_a_campaign_run_never_starts_more_than_it_counted(
    env, svc, monkeypatch
):
    seed(svc, list(THREE), THREE)
    campaign, _, _ = svc.campaigns.store.create(SPACE, "Q1", list(THREE))
    preview = svc.campaigns.store.preview

    def before_an_import(*args):
        return preview(*args).model_copy(update={"matched": 2})

    monkeypatch.setattr(svc.campaigns.store, "preview", before_an_import)
    message = await env.refused(
        "start_campaign_run", campaign_id=campaign.id, **CAMPAIGN_RUN
    )
    assert message == (
        "More accounts match now than a moment ago. Start the run again."
    )
    assert env.store.used_today(ACCOUNT) == 0
    assert svc.campaigns.store.active_run_id(campaign.id) is None


@pytest.mark.asyncio
async def test_a_refused_start_is_given_back_after_sign_out(
    env, svc, monkeypatch
):
    async def start_run_async(request, started_by_agent=False):
        assert env.store.used_today(ACCOUNT) == 1
        env.server.runtimes.clear()
        raise TooManyRunsError

    monkeypatch.setattr(svc, "start_run_async", start_run_async)
    message = await env.refused(
        "start_battlecard", space_id=SPACE, competitor_website="rival.example"
    )
    assert message == gtm_controller.TOO_MANY_RUNS_DETAIL
    assert env.store.used_today(ACCOUNT) == 0


@pytest.mark.asyncio
async def test_runs_stored_before_an_error_still_count(env, svc, monkeypatch):
    seed(svc, list(THREE), THREE)
    campaign, _, _ = svc.campaigns.store.create(SPACE, "Q1", list(THREE))

    async def locked(*args, **kwargs):
        raise sqlite3.OperationalError("database is locked")

    with monkeypatch.context() as patch:
        patch.setattr(svc.campaigns, "pump", locked)
        message = await env.refused(
            "start_campaign_run", campaign_id=campaign.id, **CAMPAIGN_RUN
        )
    assert message == "The tool failed. Try again, or check NorthGTM."
    assert svc.campaigns.store.active_run_id(campaign.id) is not None
    assert env.store.used_today(ACCOUNT) == 3

    monkeypatch.setattr(svc, "start_run_async", locked)
    await env.refused(
        "start_battlecard", space_id=SPACE, competitor_website="rival.example"
    )
    assert env.store.used_today(ACCOUNT) == 4


# -- X-2, X-9, X-11: the token and the call log -------------------------------
@pytest.mark.asyncio
async def test_a_call_that_cant_be_logged_still_answers(env, monkeypatch):
    def locked(*args):
        raise sqlite3.OperationalError("database is locked")

    monkeypatch.setattr(env.store, "log_call", locked)
    assert (await env.ok("list_spaces"))["spaces"]


@pytest.mark.asyncio
async def test_the_token_and_model_key_are_never_kept(
    env, svc, caplog, tmp_path
):
    await env.refused("list_accounts", space_id=OTHER_SPACE)
    await env.ok("list_spaces")
    await asyncio.to_thread(raw, env, {"Authorization": "Bearer wrong-token"})
    with sqlite3.connect(tmp_path / "gtm.sqlite3") as db:
        dump = "\n".join(db.iterdump())
    for secret in (env.token, KEY):
        assert secret not in dump
        assert secret not in caplog.text
    lines = json.dumps([line.model_dump(mode="json") for line in env.calls()])
    assert env.token not in lines and KEY not in lines


def test_the_call_log_keeps_the_newest_500(svc):
    store = gtm_mcp_controller.get_mcp_server().store
    for n in range(CALLS_KEPT + 3):
        store.log_call(ACCOUNT, f"t{n}", SPACE, "ok")
    store.log_call(OTHER_ACCOUNT, "other", None, "ok")
    with svc.store._connect() as db:
        (mine,) = db.execute(
            "SELECT COUNT(*) FROM gtm_mcp_calls WHERE account_scope_digest=?",
            (ACCOUNT,),
        ).fetchone()
    assert mine == CALLS_KEPT
    newest = store.calls(ACCOUNT, None, 2)
    assert [c.tool for c in newest] == [
        f"t{CALLS_KEPT + 2}",
        f"t{CALLS_KEPT + 1}",
    ]
    following = store.calls(
        ACCOUNT, (newest[-1].at.isoformat(), newest[-1].id), 1
    )
    assert following[0].tool == f"t{CALLS_KEPT}"


def test_a_space_delete_covers_the_mcp_tables(svc):
    with svc.store._connect() as db:
        tables = set(_space_tables(db))
    assert {"gtm_mcp_spaces", "gtm_mcp_calls"} <= tables


# -- the settings API ----------------------------------------------------------
@pytest.fixture
def client(svc):
    app = FastAPI()
    register_exception_handlers(app)
    app.include_router(gtm_controller.router)
    app.dependency_overrides[require_local_control_principal] = lambda: None
    with TestClient(app) as test_client:
        yield test_client
    asyncio.run(gtm_mcp_controller.stop())


def test_settings_api(client):
    view = client.get("/gtm/mcp", params={"account_scope_digest": ACCOUNT})
    assert view.json() == {
        "enabled": False,
        "port": 5100,
        "daily_limit": 20,
        "space_ids": [],
        "token": None,
        "used_today": 0,
        "status": "off",
    }
    created = client.post(
        "/gtm/mcp/token", json={"account_scope_digest": ACCOUNT}
    ).json()
    assert len(created["token"]) >= 43
    assert created["last4"] == created["token"][-4:]
    view = client.get("/gtm/mcp", params={"account_scope_digest": ACCOUNT})
    assert view.json()["token"]["last4"] == created["last4"]
    assert created["token"] not in view.text
    spaces = client.put(
        "/gtm/mcp/spaces",
        json={"account_scope_digest": ACCOUNT, "space_ids": [SPACE]},
    )
    assert spaces.json()["space_ids"] == [SPACE]
    for port, limit in ((80, 20), (5100, 0), (5100, 501)):
        bad = client.put(
            "/gtm/mcp",
            json={
                "account_scope_digest": ACCOUNT,
                "enabled": True,
                "port": port,
                "daily_limit": limit,
            },
        )
        assert bad.json()["code"] == code.form_error
    bad_digest = client.get("/gtm/mcp", params={"account_scope_digest": "x"})
    assert bad_digest.json()["code"] == code.form_error
    calls = client.get(
        "/gtm/mcp/calls", params={"account_scope_digest": ACCOUNT}
    )
    assert calls.json() == {"calls": [], "next_after": None}
