# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""The browser tool against a fake browser host (``POST /open``)."""

import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from app.gtm.browser_tool import (
    BROWSER_TOKEN_ENV,
    BROWSER_URL_ENV,
    BrowserEndpoint,
    browser_endpoint,
    build_browser_tool,
)
from app.gtm.fetch_tool import OpenedUrls, RunBudget
from app.gtm.site_rules import SiteAccess

TOKEN = "t" * 64


class FakeBrowser:
    """Answers /open from ``pages`` (url -> answer) and records requests."""

    def __init__(self):
        self.pages: dict[str, tuple[int, dict]] = {}
        self.requests: list[dict] = []
        self.auth: list[str] = []
        browser = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):  # noqa: N802
                body = json.loads(
                    self.rfile.read(int(self.headers["Content-Length"]))
                )
                browser.requests.append(body)
                browser.auth.append(self.headers.get("Authorization", ""))
                status, answer = browser.pages.get(
                    body["url"],
                    (502, {"error": "load_failed", "message": "x"}),
                )
                data = json.dumps(answer).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(data)

            def log_message(self, *args):
                pass

        self.httpd = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.httpd.server_port}"

    def page(self, url, text="Rendered pricing: $49 a seat", **extra):
        self.pages[url] = (
            200,
            {
                "final_url": url,
                "title": "Pricing",
                "text": text,
                "links": [],
                "redirected_to": None,
                **extra,
            },
        )


class Site:
    """The site's own server: only robots.txt, which the Brain reads."""

    def __init__(self, robots=b""):
        self.requests: list[str] = []
        site = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):  # noqa: N802
                site.requests.append(self.path)
                self.send_response(200)
                self.end_headers()
                self.wfile.write(robots)

            def log_message(self, *args):
                pass

        self.httpd = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.base = f"http://127.0.0.1:{self.httpd.server_port}"


@pytest.fixture
def browser():
    fake = FakeBrowser()
    yield fake
    fake.httpd.shutdown()


@pytest.fixture
def site():
    server = Site(b"User-agent: *\nDisallow: /private\n")
    yield server
    server.httpd.shutdown()


def tool(
    browser,
    opened,
    *,
    pages=12,
    withheld=(),
    max_chars=None,
    allow_private=True,
):
    return build_browser_tool(
        opened,
        endpoint=BrowserEndpoint(browser.url, TOKEN),
        site=SiteAccess(),
        budget=RunBudget(pages=pages, searches=0),
        allow_private=allow_private,
        withheld=withheld,
        max_chars=max_chars,
    ).func


def test_the_endpoint_comes_from_the_desktop_app(monkeypatch):
    monkeypatch.delenv(BROWSER_URL_ENV, raising=False)
    monkeypatch.delenv(BROWSER_TOKEN_ENV, raising=False)
    assert browser_endpoint() is None
    monkeypatch.setenv(BROWSER_URL_ENV, "http://127.0.0.1:53111/")
    assert browser_endpoint() is None  # no token
    monkeypatch.setenv(BROWSER_TOKEN_ENV, TOKEN)
    endpoint = browser_endpoint()
    assert endpoint.url == "http://127.0.0.1:53111"
    assert endpoint.headers == {"Authorization": f"Bearer {TOKEN}"}


def test_an_opened_page_is_a_source_with_text_and_links(browser, site):
    url = f"{site.base}/pricing"
    browser.page(
        url,
        links=["https://acme.example/about", "javascript:x()", "x" * 400],
    )
    opened = OpenedUrls()
    result = tool(browser, opened)(url)
    assert result.startswith(f"URL: {url}\n\nTitle: Pricing")
    assert "Rendered pricing: $49 a seat" in result
    assert "Links:\nhttps://acme.example/about" in result
    assert "javascript" not in result and "xxxx" not in result
    assert opened.urls == [url]
    assert opened.pages == {url: [result]}
    assert browser.requests == [{"url": url, "max_chars": 12_000}]
    assert browser.auth == [f"Bearer {TOKEN}"]
    assert site.requests == ["/robots.txt"]  # read by the Brain first


def test_the_text_is_cut_to_the_character_cap(browser, site):
    url = f"{site.base}/long"
    browser.page(url, text="y" * 10_000)
    result = tool(browser, OpenedUrls(), max_chars=3000)(url)
    assert len(result.split("\n\n", 1)[1]) == 3000
    assert browser.requests[0]["max_chars"] == 3000


def test_a_redirect_is_checked_then_opened(browser, site):
    start, target = f"{site.base}/old", f"{site.base}/new"
    browser.pages[start] = (
        200,
        {
            "final_url": start,
            "title": "",
            "text": "",
            "links": [],
            "redirected_to": "/new",
        },
    )
    browser.page(target)
    opened = OpenedUrls()
    result = tool(browser, opened)(start)
    assert "Rendered pricing" in result
    assert opened.urls == [start, target]
    assert [r["url"] for r in browser.requests] == [start, target]


def test_a_redirect_robots_txt_disallows_is_not_opened(browser, site):
    start = f"{site.base}/old"
    browser.pages[start] = (
        200,
        {
            "final_url": start,
            "title": "",
            "text": "",
            "links": [],
            "redirected_to": f"{site.base}/private/page",
        },
    )
    opened = OpenedUrls()
    result = tool(browser, opened)(start)
    assert result.startswith("Refused") and "robots.txt" in result
    assert opened.urls == [] and len(browser.requests) == 1


def test_a_redirect_to_a_private_address_is_refused(browser, monkeypatch):
    monkeypatch.delenv("NORTHGTM_GTM_ALLOW_PRIVATE_FETCH", raising=False)
    opened = OpenedUrls()
    result = tool(browser, opened, allow_private=False)(
        "http://127.0.0.1/admin"
    )
    assert result.startswith("Refused") and "private" in result
    assert browser.requests == [] and opened.urls == []


def test_more_than_4_redirects_are_not_followed(browser, site):
    for n in range(6):
        browser.pages[f"{site.base}/r{n}"] = (
            200,
            {
                "final_url": "",
                "title": "",
                "text": "",
                "links": [],
                "redirected_to": f"/r{n + 1}",
            },
        )
    opened = OpenedUrls()
    result = tool(browser, opened)(f"{site.base}/r0")
    assert "too many redirects" in result
    assert len(browser.requests) == 5 and opened.urls == []


@pytest.mark.parametrize(
    ("code", "text"),
    [
        ("timeout", "didn't load in 20 seconds"),
        ("blocked_address", "private or local"),
        ("load_failed", "didn't load"),
        ("unauthorized", "token"),
    ],
)
def test_browser_errors_go_to_the_model(browser, site, code, text):
    url = f"{site.base}/x"
    browser.pages[url] = (504, {"error": code, "message": "details"})
    opened = OpenedUrls()
    result = tool(browser, opened)(url)
    assert result.startswith("Could not open") and text in result
    assert opened.urls == []


def test_a_browser_that_doesnt_answer_is_an_error_not_a_crash(site):
    opened = OpenedUrls()
    result = build_browser_tool(
        opened,
        endpoint=BrowserEndpoint("http://127.0.0.1:9", TOKEN),
        site=SiteAccess(),
        budget=RunBudget(pages=12, searches=0),
        allow_private=True,
    ).func(f"{site.base}/x")
    assert result.startswith("Could not open") and "didn't answer" in result


def test_private_inputs_never_reach_the_browser(browser, site):
    result = tool(browser, OpenedUrls(), withheld=["Head of RevOps"])(
        f"{site.base}/?q=head-of-revops"
    )
    assert result.startswith("Refused") and browser.requests == []


def test_each_call_takes_a_page_from_the_budget(browser, site):
    url = f"{site.base}/pricing"
    browser.page(url)
    open_page = tool(browser, OpenedUrls(), pages=2)
    assert "Rendered" in open_page(url)
    assert "Rendered" in open_page(url)
    assert open_page(url).startswith("Not opened: this run has used all 2")
    assert len(browser.requests) == 2
