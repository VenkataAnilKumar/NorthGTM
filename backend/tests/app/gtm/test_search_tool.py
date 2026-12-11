# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""The search tool and the SearXNG test, against fake providers."""

import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlsplit

import pytest

from app.gtm import search_tool
from app.gtm.fetch_tool import RunBudget
from app.gtm.search_tool import (
    GoogleSearch,
    SearxngSearch,
    build_search_tool,
    check_searxng,
)


class Provider:
    """A fake search server: answers every GET with ``status`` and ``body``
    and records the query parameters."""

    def __init__(self):
        self.status = 200
        self.body: object = {
            "results": [
                {
                    "title": f"Acme news {n}",
                    "url": f"https://news.example/acme-{n}",
                    "content": "Acme raised a round",
                }
                for n in range(12)
            ]
        }
        self.queries: list[dict] = []
        provider = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):  # noqa: N802
                parts = urlsplit(self.path)
                provider.queries.append(
                    {"path": parts.path, **parse_qs(parts.query)}
                )
                data = (
                    provider.body
                    if isinstance(provider.body, bytes)
                    else json.dumps(provider.body).encode()
                )
                self.send_response(provider.status)
                self.end_headers()
                self.wfile.write(data)

            def log_message(self, *args):
                pass

        self.httpd = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.httpd.server_port}"


@pytest.fixture
def provider():
    server = Provider()
    yield server
    server.httpd.shutdown()


def searxng_tool(provider, *, searches=5, max_results=10, withheld=()):
    return build_search_tool(
        SearxngSearch(provider="searxng", url=provider.url + "/"),
        budget=RunBudget(pages=12, searches=searches),
        withheld=withheld,
        max_results=max_results,
    ).func


def test_searxng_results_are_listed_and_marked_as_not_sources(provider):
    result = searxng_tool(provider, max_results=5)("acme.example funding")
    assert provider.queries == [
        {"path": "/search", "q": ["acme.example funding"], "format": ["json"]}
    ]
    assert "These are not sources" in result
    assert (
        "5. Acme news 4\n   https://news.example/acme-4\n   Acme raised a round"
        in result
    )
    assert "acme-5" not in result


def test_a_search_with_no_results_says_so(provider):
    provider.body = {"results": []}
    assert searxng_tool(provider)("acme") == 'No results for "acme".'


def test_a_run_has_a_search_budget(provider):
    search = searxng_tool(provider, searches=2)
    search("acme")
    search("acme pricing")
    assert search("acme jobs").startswith(
        "Not searched: this run has used all 2"
    )
    assert len(provider.queries) == 2


def test_a_query_with_a_private_input_is_refused_and_not_counted(provider):
    search = searxng_tool(
        provider, searches=1, withheld=["Dev Patel", "Head of RevOps"]
    )
    assert search("dev patel acme").startswith("Refused to search")
    assert search("Acme head-of-revops").startswith("Refused to search")
    assert provider.queries == []
    assert "Acme news" in search("acme")  # the refusals took no search


def test_a_provider_failure_goes_to_the_model(provider):
    provider.status = 500
    assert searxng_tool(provider)("acme") == "Search failed: HTTP 500"


def test_the_test_search_succeeds(provider):
    assert check_searxng(provider.url) == {"ok": True}
    assert provider.queries[0]["q"] == ["example"]


@pytest.mark.parametrize(
    ("setup", "code"),
    [
        (lambda p: setattr(p, "status", 403), "json_disabled"),
        (lambda p: setattr(p, "status", 500), "other"),
        (lambda p: setattr(p, "body", b"<html>search</html>"), "other"),
        (lambda p: setattr(p, "body", {"answers": []}), "other"),
    ],
)
def test_the_test_search_says_why_it_failed(provider, setup, code):
    setup(provider)
    result = check_searxng(provider.url)
    assert result["ok"] is False and result["code"] == code
    assert result["message"]


@pytest.mark.parametrize("address", ["localhost:8080", "ftp://a.example", ""])
def test_the_test_search_needs_an_http_address(address):
    assert check_searxng(address)["code"] == "bad_address"


def test_the_test_search_reports_an_address_that_doesnt_answer():
    result = check_searxng("http://127.0.0.1:9")
    assert (
        result["code"] == "unreachable" and "127.0.0.1:9" in result["message"]
    )


def test_google_sends_the_key_and_engine_and_never_shows_the_key(
    provider, monkeypatch
):
    monkeypatch.setattr(
        search_tool, "GOOGLE_URL", provider.url + "/customsearch/v1"
    )
    provider.body = {
        "items": [
            {
                "title": "Acme",
                "link": "https://acme.example/",
                "snippet": "Payroll",
            },
            {"title": "Bad", "link": "ftp://x", "snippet": ""},
        ]
    }
    settings = GoogleSearch(
        provider="google", api_key="AIza-secret", engine_id="cx1"
    )
    assert "AIza-secret" not in repr(settings)
    search = build_search_tool(
        settings, budget=RunBudget(pages=12, searches=5), max_results=5
    ).func
    result = search("acme")
    assert "1. Acme\n   https://acme.example/\n   Payroll" in result
    assert "ftp://" not in result
    [query] = provider.queries
    assert query["key"] == ["AIza-secret"] and query["cx"] == ["cx1"]
    assert query["num"] == ["5"]

    provider.status = 400
    provider.body = {"error": {"message": "API key not valid"}}
    assert search("acme") == "Search failed: API key not valid"
    monkeypatch.setattr(search_tool, "GOOGLE_URL", "http://127.0.0.1:9/v1")
    failed = search("acme")
    assert failed.startswith("Search failed") and "AIza-secret" not in failed
