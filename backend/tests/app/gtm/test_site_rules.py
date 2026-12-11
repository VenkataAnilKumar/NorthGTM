# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""robots.txt (RFC 9309, except that 429 blocks) and per-host spacing."""

import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from app.gtm import site_rules
from app.gtm.fetch_tool import (
    OpenedUrls,
    RunBudget,
    SiteBlocked,
    build_fetch_tool,
    fetch_page,
)
from app.gtm.site_rules import (
    MAX_ROBOTS_BYTES,
    RobotsDisallowed,
    SiteAccess,
    SiteRules,
    parse_robots,
)

# -- parsing -----------------------------------------------------------


def test_the_northgtm_group_wins_over_star():
    rules = parse_robots(
        "User-agent: *\nDisallow: /\n\nUser-agent: northgtm\nDisallow: /private\n"
    )
    assert rules.allows("/about")
    assert not rules.allows("/private/x")


def test_star_applies_when_no_group_names_northgtm():
    rules = parse_robots(
        "User-agent: OtherBot\nDisallow: /\n\nUser-agent: *\nDisallow: /cart\n"
    )
    assert rules.allows("/about")
    assert not rules.allows("/cart")


def test_no_matching_group_allows_everything():
    assert parse_robots("User-agent: OtherBot\nDisallow: /\n").allows("/")


def test_a_group_can_name_several_agents_and_groups_merge():
    rules = parse_robots(
        "User-agent: a\nUser-agent: NorthGTM\nDisallow: /one\n"
        "User-agent: NORTHGTM/2.0\nDisallow: /two\n"
    )
    assert not rules.allows("/one") and not rules.allows("/two")
    assert rules.allows("/three")


def test_the_longest_match_wins_and_allow_wins_a_tie():
    rules = parse_robots(
        "User-agent: *\nDisallow: /docs\nAllow: /docs/public\n"
        "Disallow: /tie\nAllow: /tie\n"
    )
    assert not rules.allows("/docs/private")
    assert rules.allows("/docs/public/page")
    assert rules.allows("/tie")


@pytest.mark.parametrize(
    ("rule", "path", "allowed"),
    [
        ("/*.pdf$", "/files/report.pdf", False),
        ("/*.pdf$", "/files/report.pdf?x=1", True),
        ("/*.pdf$", "/files/report.pdfs", True),
        ("/search*q=", "/search?q=acme", False),
        ("/a$", "/a", False),
        ("/a$", "/ab", True),
        ("/caf%C3%A9", "/café", False),
        ("/café", "/caf%c3%a9", False),
        ("/path", "/PATH", True),  # paths compare case-sensitively
    ],
)
def test_patterns(rule, path, allowed):
    rules = parse_robots(f"User-agent: *\nDisallow: {rule}\n")
    assert rules.allows(path) is allowed


def test_empty_rules_comments_and_lines_before_any_group_are_ignored():
    rules = parse_robots(
        "﻿Disallow: /\n# comment\nUser-agent: * # all\nDisallow:\n"
        "Disallow: /x # not this\nSitemap: https://a.example/s.xml\n"
    )
    assert rules.allows("/")
    assert not rules.allows("/x")


def test_crawl_delay_is_read_from_the_group():
    rules = parse_robots("User-agent: *\nCrawl-delay: 7.5\nDisallow: /x\n")
    assert rules.crawl_delay == 7.5
    assert (
        parse_robots("User-agent: *\nCrawl-delay: soon\n").crawl_delay is None
    )


# -- reading robots.txt ------------------------------------------------


class Site:
    """A loopback site whose robots.txt answer a test sets."""

    def __init__(self):
        self.robots_status = 200
        self.robots_body = b""
        self.robots_delay = 0.0
        self.requests: list[str] = []
        site = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):  # noqa: N802
                site.requests.append(self.path)
                if self.path == "/robots.txt":
                    time.sleep(site.robots_delay)
                    self.send_response(site.robots_status)
                    self.end_headers()
                    self.wfile.write(site.robots_body)
                    return
                if self.path == "/old":
                    self.send_response(301)
                    self.send_header("Location", "/private/page")
                    self.end_headers()
                    return
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                self.end_headers()
                self.wfile.write(b"<p>Hello from the page</p>")

            def log_message(self, *args):
                pass

        self.httpd = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.base = f"http://127.0.0.1:{self.httpd.server_port}"

    def pages(self) -> list[str]:
        return [p for p in self.requests if p != "/robots.txt"]


@pytest.fixture
def site():
    server = Site()
    yield server
    server.httpd.shutdown()


def fetch(url, site_access, opened=None):
    return fetch_page(
        url, opened or OpenedUrls(), site=site_access, allow_private=True
    )


def test_a_disallowed_page_is_refused_and_not_opened(site):
    site.robots_body = b"User-agent: *\nDisallow: /private\n"
    opened = OpenedUrls()
    tool = build_fetch_tool(
        opened,
        site=SiteAccess(),
        budget=RunBudget(pages=12, searches=0),
        allow_private=True,
    )
    result = tool.func(f"{site.base}/private/page")
    assert result.startswith("Refused") and "robots.txt" in result
    assert "doesn't allow NorthGTM" in result
    assert opened.urls == [] and site.pages() == []
    assert "Hello" in tool.func(f"{site.base}/about")


def test_a_redirect_hop_is_checked_too(site):
    site.robots_body = b"User-agent: *\nDisallow: /private\n"
    opened = OpenedUrls()
    with pytest.raises(RobotsDisallowed):
        fetch(f"{site.base}/old", SiteAccess(), opened)
    assert opened.urls == [] and site.pages() == ["/old"]


@pytest.mark.parametrize("status", [401, 403, 404, 410])
def test_a_4xx_robots_txt_allows_everything(site, status):
    site.robots_status = status
    site.robots_body = b"User-agent: *\nDisallow: /\n"
    assert "Hello" in fetch(f"{site.base}/about", SiteAccess())


@pytest.mark.parametrize("status", [429, 500, 503])
def test_a_429_or_5xx_blocks_the_site_for_the_run_and_isnt_cached(
    site, status
):
    site.robots_status = status
    run = SiteAccess()
    with pytest.raises(SiteBlocked, match=f"HTTP {status}"):
        fetch(f"{site.base}/about", run)
    with pytest.raises(SiteBlocked):
        fetch(f"{site.base}/other", run)
    assert site.requests == ["/robots.txt"]  # blocked without asking again
    site.robots_status = 200
    # Another run reads robots.txt again: the failure wasn't cached.
    assert "Hello" in fetch(f"{site.base}/about", SiteAccess())


def test_a_robots_txt_that_cant_be_reached_blocks_the_site():
    with pytest.raises(SiteBlocked, match="couldn't be reached"):
        fetch("http://127.0.0.1:9/about", SiteAccess())


def test_a_robots_txt_that_doesnt_answer_in_time_blocks_the_site(
    site, monkeypatch
):
    monkeypatch.setattr(site_rules, "ROBOTS_TIMEOUT_SECONDS", 0.2)
    site.robots_delay = 1
    with pytest.raises(SiteBlocked, match="no answer"):
        fetch(f"{site.base}/about", SiteAccess())


def test_the_blocked_tool_result_says_why(site):
    site.robots_status = 503
    tool = build_fetch_tool(
        OpenedUrls(),
        site=SiteAccess(),
        budget=RunBudget(pages=12, searches=0),
        allow_private=True,
    )
    result = tool.func(f"{site.base}/about")
    assert result.startswith("Could not open") and "robots.txt" in result


def test_robots_txt_is_read_once_an_hour_per_site(site):
    now = [1000.0]
    rules = SiteRules(min_interval=0, clock=lambda: now[0])
    fetch(f"{site.base}/a", SiteAccess(rules))
    fetch(f"{site.base}/b", SiteAccess(rules))
    assert site.requests.count("/robots.txt") == 1
    now[0] += 3600
    fetch(f"{site.base}/c", SiteAccess(rules))
    assert site.requests.count("/robots.txt") == 2


def test_the_cache_keeps_the_500_most_recent_sites(monkeypatch):
    rules = SiteRules(min_interval=0)
    read: list[str] = []

    def fake_read(origin, host, **kwargs):
        read.append(origin)
        return site_rules.ALLOW_ALL

    monkeypatch.setattr(rules, "_read", fake_read)
    for n in range(501):
        rules.robots(
            f"https://s{n}.example",
            f"s{n}.example",
            allow_private=False,
            proxy=None,
        )
    rules.robots(
        "https://s500.example", "s500.example", allow_private=False, proxy=None
    )
    assert len(read) == 501  # still cached
    rules.robots(
        "https://s0.example", "s0.example", allow_private=False, proxy=None
    )
    assert len(read) == 502  # the oldest was dropped


def test_only_the_first_500_kib_are_read(site):
    filler = b"# " + b"x" * (MAX_ROBOTS_BYTES - 3) + b"\n"
    site.robots_body = filler + b"User-agent: *\nDisallow: /\n"
    assert "Hello" in fetch(f"{site.base}/about", SiteAccess())


# -- spacing -----------------------------------------------------------


class FakeTime:
    def __init__(self):
        self.now = 0.0
        self.waits: list[float] = []

    def clock(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.waits.append(seconds)
        self.now += seconds


def test_requests_to_one_host_start_2_seconds_apart():
    t = FakeTime()
    rules = SiteRules(clock=t.clock, sleep=t.sleep)
    rules.wait_turn("a.example")
    rules.wait_turn("a.example")
    rules.wait_turn("b.example")  # another host doesn't wait
    t.now += 0.5
    rules.wait_turn("a.example")
    assert t.waits == [2.0, 1.5]


def test_a_crawl_delay_lengthens_the_gap_up_to_30_seconds():
    t = FakeTime()
    rules = SiteRules(clock=t.clock, sleep=t.sleep)
    rules.wait_turn("a.example", crawl_delay=10)
    rules.wait_turn("a.example", crawl_delay=10)
    rules.wait_turn("b.example", crawl_delay=120)
    rules.wait_turn("b.example", crawl_delay=120)
    assert t.waits == [10.0, 30.0]


def test_spacing_is_shared_by_every_run_and_robots_txt_takes_a_slot(site):
    t = FakeTime()
    rules = SiteRules(clock=t.clock, sleep=t.sleep)
    fetch(f"{site.base}/a", SiteAccess(rules))  # robots.txt, then the page
    fetch(f"{site.base}/b", SiteAccess(rules))  # another run, same host
    assert t.waits == [2.0, 2.0]
    assert site.requests == ["/robots.txt", "/a", "/b"]


def test_the_shared_rules_use_the_crawl_delay_of_the_site(site):
    t = FakeTime()
    rules = SiteRules(clock=t.clock, sleep=t.sleep)
    site.robots_body = b"User-agent: *\nCrawl-delay: 5\n"
    fetch(f"{site.base}/a", SiteAccess(rules))
    fetch(f"{site.base}/b", SiteAccess(rules))
    assert t.waits == [2.0, 5.0]
