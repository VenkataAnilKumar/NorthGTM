# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""A playbook that requires search and the browser, end to end.

The real Brain runs it with a scripted model, a fake SearXNG instance, a fake
browser host (the desktop app's ``POST /open``) and a local site with a
robots.txt. Nothing needs the network.
"""

from __future__ import annotations

import json
import shutil
import threading
from collections.abc import Iterator
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest
import yaml

from .brain import Brain
from .fake_openai import FakeOpenAI, call, has_tool, no_tools, say
from .test_gtm_review import DRAFT, wait_done

NOW = datetime(2026, 12, 11, tzinfo=UTC).isoformat()
TOKEN = "e2e-browser-token"


def _serve(handler: type[BaseHTTPRequestHandler]) -> HTTPServer:
    httpd = HTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


@pytest.fixture
def world(tmp_path: Path) -> Iterator[dict]:
    seen: dict[str, list] = {"site": [], "search": [], "browser": []}

    class Site(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            seen["site"].append(self.path)
            body = (
                b"User-agent: *\nDisallow: /private\n"
                if self.path == "/robots.txt"
                else b"<p>Ledgerline runs payroll.</p>"
            )
            self.send_response(200)
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    site = _serve(Site)
    base = f"http://127.0.0.1:{site.server_port}"

    class Searxng(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            seen["search"].append(self.path)
            results = [
                {"title": "Pricing", "url": f"{base}/pricing", "content": ""},
                {
                    "title": "Ledgerline raises",
                    "url": "https://news.example/ledgerline",
                    "content": "Series B",
                },
            ]
            self.send_response(200)
            self.end_headers()
            self.wfile.write(json.dumps({"results": results}).encode())

        def log_message(self, *args):
            pass

    searxng = _serve(Searxng)

    class Browser(BaseHTTPRequestHandler):
        def do_POST(self):  # noqa: N802
            length = int(self.headers["Content-Length"])
            body = json.loads(self.rfile.read(length))
            seen["browser"].append(
                (body["url"], self.headers.get("Authorization"))
            )
            page = {
                "final_url": body["url"],
                "title": "Pricing",
                "text": "Plans from $49 a seat. Prices rose in November 2026.",
                "links": [],
                "redirected_to": None,
            }
            self.send_response(200)
            self.end_headers()
            self.wfile.write(json.dumps(page).encode())

        def log_message(self, *args):
            pass

    browser = _serve(Browser)

    playbooks = tmp_path / "playbooks"
    playbooks.mkdir()
    shipped = Path(__file__).resolve().parents[3] / "content" / "playbooks"
    shutil.copy(shipped / "account-outreach.yaml", playbooks)
    data = yaml.safe_load((shipped / "account-outreach.yaml").read_text())
    data.update(
        id="deep-research",
        requires=["web_fetch", "search", "browser"],
        uses=[],
    )
    (playbooks / "deep-research.yaml").write_text(yaml.safe_dump(data))

    yield {
        "base": base,
        "searxng": f"http://127.0.0.1:{searxng.server_port}",
        "seen": seen,
        "env": {
            "NORTHGTM_GTM_BROWSER_URL": f"http://127.0.0.1:{browser.server_port}",
            "NORTHGTM_GTM_BROWSER_TOKEN": TOKEN,
            "NORTHGTM_PLAYBOOKS_DIR": str(playbooks),
        },
    }
    for server in (site, searxng, browser):
        server.shutdown()


@pytest.fixture
def research_brain(
    fake_model: FakeOpenAI, tmp_path: Path, world: dict
) -> Iterator[Brain]:
    instance = Brain(tmp_path / "brain", fake_model.base_url, env=world["env"])
    instance.start()
    try:
        yield instance
    finally:
        instance.stop()


def brief(base: str) -> str:
    def source(sid: str, url: str) -> dict:
        return {
            "id": sid,
            "title": sid,
            "origin": "web",
            "url": url,
            "retrieved_at": NOW,
        }

    return json.dumps(
        {
            "account_id": "ledgerline",
            "sources": [
                source("s1", f"{base}/pricing"),
                # A search result the agent never opened.
                source("s2", "https://news.example/ledgerline"),
            ],
            "claims": [
                {
                    "id": "c1",
                    "text": "Plans from $49",
                    "source_ids": ["s1"],
                    "quote": "Plans from $49 a seat.",
                }
            ],
            "signals": [
                {
                    "id": "g1",
                    "kind": "pricing_change",
                    "summary": "Prices rose",
                    "occurred_on": "2026-11",
                    "source_ids": ["s1"],
                    "quote": "Prices rose in November 2026.",
                },
                {
                    "id": "g2",
                    "kind": "funding",
                    "summary": "Raised a Series B",
                    "occurred_on": None,
                    "source_ids": ["s2"],
                },
            ],
            "unknowns": [],
            "produced_by": {
                "agent": "x",
                "agent_version": "0",
                "created_at": NOW,
            },
        }
    )


def test_a_playbook_requiring_search_and_browser_runs_end_to_end(
    research_brain: Brain, fake_model: FakeOpenAI, world: dict
):
    base = world["base"]
    fake_model.when(
        has_tool("open_in_browser"),
        [
            call("search_web", query="ledgerline"),
            call("open_in_browser", url=f"{base}/pricing"),
            call("fetch_url", url=f"{base}/private/plans"),
            say(brief(base)),
        ],
    )
    fake_model.when(no_tools, [say(DRAFT)])
    host = base.removeprefix("http://")
    response = research_brain.client.post(
        "/gtm/playbook-runs",
        json={
            "playbook_id": "deep-research",
            "inputs": {"company_domain": host, "persona": "RevOps"},
            "contact": {
                "id": "ct1",
                "account_id": "ledgerline",
                "name": "Sam",
                "seniority": "manager",
            },
            "model": {
                "model_platform": "openai-compatible-model",
                "model_type": "scripted-model",
                "api_key": "sk-scripted",
                "api_url": fake_model.base_url,
            },
            "search": {"provider": "searxng", "url": world["searxng"]},
        },
    )
    assert response.status_code == 202, response.text
    run = wait_done(research_brain, response.json()["id"])

    assert run["state"] == "completed", (run, research_brain.log_tail())
    assert run["request"]["search"] == {"provider": "searxng"}
    result_brief = run["result"]["brief"]
    # The page opened in the browser is a source; the unopened search
    # result isn't, and the signal citing only it became an unknown.
    assert [s["url"] for s in result_brief["sources"]] == [f"{base}/pricing"]
    assert [g["id"] for g in result_brief["signals"]] == ["g1"]
    topics = [u["topic"] for u in result_brief["unknowns"]]
    assert "signal g2" in topics and "source s2" in topics
    assert all(c["passed"] for c in run["result"]["checks"]), run["result"]

    seen = world["seen"]
    assert len(seen["search"]) == 1 and "format=json" in seen["search"][0]
    assert seen["browser"] == [(f"{base}/pricing", f"Bearer {TOKEN}")]
    # robots.txt was read, and the page it disallows was never requested.
    assert "/robots.txt" in seen["site"]
    assert not any(path.startswith("/private") for path in seen["site"])
    tool_results = [
        str(message.get("content"))
        for body in fake_model.requests
        for message in body.get("messages") or []
        if message.get("role") == "tool"
    ]
    assert any("These are not sources" in text for text in tool_results)
    assert any("$49 a seat" in text for text in tool_results)
    assert any(
        "robots.txt doesn't allow NorthGTM" in text for text in tool_results
    )
