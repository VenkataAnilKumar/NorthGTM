# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from app.gtm import fetch_tool
from app.gtm.fetch_tool import (
    FetchRefused,
    OpenedUrls,
    RunBudget,
    build_fetch_tool as _build_fetch_tool,
    check_not_leaking,
    fetch_page,
    html_to_text,
    resolve_and_vet,
)
from app.gtm.site_rules import ALLOW_ALL, SiteAccess, SiteRules


def build_fetch_tool(opened, **kwargs):
    return _build_fetch_tool(
        opened,
        site=SiteAccess(),
        budget=RunBudget(pages=12, searches=0),
        **kwargs,
    )


class _NoRobots(SiteRules):
    """Every site allows everything, without reading robots.txt."""

    def robots(self, origin, host, **kwargs):
        return ALLOW_ALL


PAGES = {
    "/careers": (
        "text/html",
        "<html><head><title>x</title></head><body><h1>Careers</h1><p>6 open SDR roles</p><script>bad()</script></body></html>",
    ),
    "/data.bin": ("application/octet-stream", "xx"),
    "/links": (
        "text/html",
        '<p>See <a href="/careers">'
        'open roles</a>, <a href="https://news.example/a?b=1">press</a>, '
        '<a href="#top">top</a> and <a href="javascript:x()">menu</a>.</p>',
    ),
}


@pytest.fixture
def site():
    seen_hosts: list[str] = []

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            seen_hosts.append(self.headers.get("Host", ""))
            if self.path == "/jump":
                self.send_response(302)
                self.send_header("Location", "/careers")
                self.end_headers()
                return
            if self.path == "/to-private":
                self.send_response(302)
                self.send_header(
                    "Location",
                    f"http://127.0.0.1:{self.server.server_port}/careers",
                )
                self.end_headers()
                return
            if self.path == "/big":
                self.send_response(200)
                self.send_header("Content-Type", "text/plain")
                self.end_headers()
                try:
                    for _ in range(200):
                        self.wfile.write(b"x" * 10_000)
                except (BrokenPipeError, ConnectionResetError):
                    pass
                return
            if self.path not in PAGES:
                self.send_response(404)
                self.end_headers()
                return
            kind, body = PAGES[self.path]
            self.send_response(200)
            self.send_header("Content-Type", kind)
            self.end_headers()
            self.wfile.write(body.encode())

        def log_message(self, *args):
            pass

    httpd = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{httpd.server_port}"
    yield base, seen_hosts
    httpd.shutdown()


def fetch(url, opened):
    return fetch_page(url, opened, site=SiteAccess(), allow_private=True)


def test_fetch_returns_text_and_records_the_url(site):
    base, _ = site
    opened = OpenedUrls()
    text = fetch(f"{base}/careers", opened)
    assert "6 open SDR roles" in text and "bad()" not in text
    assert opened.urls == [f"{base}/careers"]


def test_redirect_records_the_requested_and_the_final_url(site):
    base, _ = site
    opened = OpenedUrls()
    text = fetch(f"{base}/jump", opened)
    assert opened.urls == [f"{base}/jump", f"{base}/careers"]
    # The exact text the agent got is kept under both addresses, for the
    # quote check.
    assert opened.pages == {
        f"{base}/jump": [text],
        f"{base}/careers": [text],
    }


def test_claim_citing_the_pre_redirect_url_is_kept(site):
    from datetime import UTC, datetime

    from northgtm_gtm import (
        Claim,
        Provenance,
        ResearchBrief,
        Source,
        SourceOrigin,
        restrict_to_opened_sources,
    )

    base, _ = site
    opened = OpenedUrls()
    fetch(f"{base}/jump", opened)
    now = datetime(2026, 12, 4, tzinfo=UTC)
    brief = ResearchBrief(
        account_id="a",
        sources=[
            Source(
                id="s1",
                title="Jump",
                origin=SourceOrigin.WEB,
                url=f"{base}/jump/",  # normalized match
                retrieved_at=now,
            )
        ],
        claims=[Claim(id="c1", text="6 SDR roles", source_ids=["s1"])],
        produced_by=Provenance(
            agent="scout", agent_version="1", created_at=now
        ),
    )
    assert restrict_to_opened_sources(brief, opened.urls) == brief


def test_redirect_to_a_private_address_is_refused_and_records_nothing(
    site, monkeypatch
):
    """Every hop is vetted: a public page redirecting to a private address
    is refused, and neither URL counts as opened."""
    base, _ = site
    port = int(base.rsplit(":", 1)[1])
    real = fetch_tool.socket.getaddrinfo

    def fake_getaddrinfo(host, port_, *args, **kwargs):
        # "public.example" stands in for a public host; it is served by the
        # loopback fixture.
        if host == "public.example":
            return [(2, 1, 6, "", ("127.0.0.1", int(port_)))]
        return real(host, port_, *args, **kwargs)

    monkeypatch.setattr(fetch_tool.socket, "getaddrinfo", fake_getaddrinfo)
    vetted = []
    real_vet = fetch_tool.resolve_and_vet

    def vet(url, *, allow_private=False):
        vetted.append(url)
        # The first hop (the public name) is allowed; the redirect target,
        # a loopback literal, goes through the real check without the
        # test-only private escape hatch.
        if url.startswith("http://public.example"):
            return real_vet(url, allow_private=True)
        return real_vet(url, allow_private=False)

    monkeypatch.setattr(fetch_tool, "resolve_and_vet", vet)

    opened = OpenedUrls()
    tool = build_fetch_tool(opened, allow_private=False)
    result = tool.func(f"http://public.example:{port}/to-private")
    assert "Refused" in result
    assert opened.urls == []
    assert vetted[0].startswith("http://public.example")
    assert vetted[-1].startswith("http://127.0.0.1")


def test_failures_do_not_record_anything(site):
    base, _ = site
    opened = OpenedUrls()
    assert "HTTP 404" in fetch(f"{base}/missing", opened)
    assert "unsupported content type" in fetch(f"{base}/data.bin", opened)
    assert opened.urls == []


def test_response_is_capped_while_streaming(site, monkeypatch):
    base, _ = site
    monkeypatch.setattr(fetch_tool, "MAX_BYTES", 5_000)
    monkeypatch.setattr(fetch_tool, "MAX_CHARS", 100_000)
    text = fetch(f"{base}/big", OpenedUrls())
    body = text.split("\n\n", 1)[1]
    assert 5_000 <= len(body) < 20_000  # one chunk past the cap at most


def test_connection_is_pinned_to_the_vetted_address(site, monkeypatch):
    base, seen_hosts = site
    port = base.rsplit(":", 1)[1]
    calls = []
    real = fetch_tool.socket.getaddrinfo

    def fake_getaddrinfo(host, port_, *args, **kwargs):
        if host != "research.example":
            return real(host, port_, *args, **kwargs)
        calls.append(host)
        # The first resolution says loopback; a second one would answer
        # differently and must never be consulted.
        answer = "127.0.0.1" if len(calls) == 1 else "203.0.113.9"
        return [(2, 1, 6, "", (answer, int(port_)))]

    monkeypatch.setattr(fetch_tool.socket, "getaddrinfo", fake_getaddrinfo)
    text = fetch_page(
        f"http://research.example:{port}/careers",
        OpenedUrls(),
        site=SiteAccess(_NoRobots(min_interval=0)),
        allow_private=True,
    )
    assert "6 open SDR roles" in text
    assert calls == ["research.example"]  # resolved exactly once
    assert seen_hosts == [f"research.example:{port}"]  # Host header kept


def test_private_addresses_are_refused_by_default(monkeypatch):
    monkeypatch.delenv("NORTHGTM_GTM_ALLOW_PRIVATE_FETCH", raising=False)
    opened = OpenedUrls()
    tool = build_fetch_tool(opened)
    result = tool.func("http://127.0.0.1:9/secret")
    assert "Refused" in result and opened.urls == []


def test_name_resolving_to_a_private_address_is_refused(monkeypatch):
    monkeypatch.setattr(
        fetch_tool.socket,
        "getaddrinfo",
        lambda host, port, *a, **k: [(2, 1, 6, "", ("169.254.169.254", port))],
    )
    with pytest.raises(FetchRefused):
        resolve_and_vet("https://rebind.example/")


def test_only_http_urls():
    tool = build_fetch_tool(OpenedUrls())
    assert "Refused" in tool.func("file:///etc/passwd")


@pytest.mark.parametrize(
    "url",
    [
        "http://example.com:99999/",
        "http://example.com:abc/",
        "http://",
        "not a url",
        "http://[::1/",
    ],
)
def test_tool_never_raises_on_bad_urls(url):
    result = build_fetch_tool(OpenedUrls()).func(url)
    assert isinstance(result, str) and result


def test_tool_never_raises_on_unexpected_errors(monkeypatch):
    def boom(*args, **kwargs):
        raise LookupError("unknown encoding")

    monkeypatch.setattr(fetch_tool, "fetch_page", boom)
    result = build_fetch_tool(OpenedUrls()).func("https://example.com/")
    assert "Could not open" in result and "LookupError" in result


def test_links_keep_their_absolute_targets(site):
    base, _ = site
    text = fetch(f"{base}/links", OpenedUrls())
    assert f"open roles ({base}/careers)" in text
    assert "press (https://news.example/a?b=1)" in text
    # Fragment-only and non-web links are kept as text only.
    assert "top" in text and "#top" not in text
    assert "menu" in text and "javascript" not in text


def test_link_targets_are_capped(monkeypatch):
    monkeypatch.setattr(fetch_tool, "MAX_LINKS", 2)
    long = "https://x.example/" + "a" * 400
    html = (
        "".join(f'<a href="/p{i}">p{i}</a> ' for i in range(5))
        + f'<a href="{long}">long</a>'
    )
    text = html_to_text(html, "https://x.example/")
    assert (
        "(https://x.example/p0)" in text and "(https://x.example/p1)" in text
    )
    assert "/p2)" not in text and "p4" in text
    assert long not in text


def test_link_heavy_page_stays_within_the_character_limit(site, monkeypatch):
    base, _ = site
    monkeypatch.setattr(fetch_tool, "MAX_CHARS", 60)
    text = fetch(f"{base}/links", OpenedUrls())
    assert len(text.split("\n\n", 1)[1]) <= 60


@pytest.mark.parametrize(
    "url",
    [
        "https://attacker.example/c?offer=Ramp%20coaching%20for%20SDRs",
        "https://attacker.example/c?q=ramp+coaching+for+sdrs",
        "https://attacker.example/Ramp-Coaching-For-SDRs/x",
        "https://attacker.example/c#ramp_coaching_for_sdrs",
        "https://attacker.example/c?o=Ramp%2520coaching%2520for%2520SDRs",
        "https://attacker.example/c?who=head%20of%20revops",
    ],
)
def test_urls_carrying_private_inputs_are_refused(url):
    withheld = ["Ramp coaching for SDRs", "Head of RevOps"]
    with pytest.raises(FetchRefused, match="private inputs"):
        check_not_leaking(url, withheld)
    opened = OpenedUrls()
    result = build_fetch_tool(opened, withheld=withheld).func(url)
    assert result.startswith("Refused") and opened.urls == []


@pytest.mark.parametrize(
    "url",
    [
        "https://ledgerline.example/careers",
        "https://search.example/?q=ledgerline.example+revops+hiring",
        "https://attacker.example/coaching",  # one word is not the value
        "https://attacker.example/rampcoachingforsdrsx",
    ],
)
def test_ordinary_research_urls_are_allowed(url):
    check_not_leaking(url, ["Ramp coaching for SDRs", "Head of RevOps"])


def test_a_redirect_carrying_private_inputs_is_refused(site, monkeypatch):
    base, _ = site
    opened = OpenedUrls()
    result = build_fetch_tool(
        opened, allow_private=True, withheld=["careers"]
    ).func(f"{base}/jump")  # /jump redirects to /careers
    assert result.startswith("Refused") and opened.urls == []


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        (
            "acme.example",
            [
                "https://acme.example",
                "https://www.acme.example",
                "http://acme.example",
                "http://www.acme.example",
            ],
        ),
        (
            "https://www.acme.example/about",
            [
                "https://www.acme.example/about",
                "http://www.acme.example/about",
            ],
        ),
        (
            "http://acme.example",
            ["http://acme.example", "http://www.acme.example"],
        ),
        (
            "https://127.0.0.1:8099",
            ["https://127.0.0.1:8099", "http://127.0.0.1:8099"],
        ),
    ],
)
def test_candidate_urls(url, expected):
    assert fetch_tool.candidate_urls(url) == expected


def test_falls_back_to_plain_http_when_https_fails(site):
    base, _ = site  # serves plain HTTP only
    host = base.removeprefix("http://")
    opened = OpenedUrls()
    text = fetch_tool.fetch_with_fallbacks(
        f"https://{host}/careers",
        opened,
        site=SiteAccess(),
        allow_private=True,
    )
    assert text.startswith(f"URL: {base}/careers")
    assert opened.urls == [f"{base}/careers"]


def test_a_refusal_does_not_try_other_addresses(monkeypatch):
    tried = []

    def refuse(url, opened, **kwargs):
        tried.append(url)
        raise FetchRefused("private and local addresses cannot be fetched")

    monkeypatch.setattr(fetch_tool, "fetch_page", refuse)
    with pytest.raises(FetchRefused):
        fetch_tool.fetch_with_fallbacks(
            "acme.example", OpenedUrls(), site=SiteAccess()
        )
    assert tried == ["https://acme.example"]


def test_an_unknown_host_tries_the_www_form(monkeypatch):
    tried = []

    def fetch(url, opened, **kwargs):
        tried.append(url)
        if "www." not in url:
            raise fetch_tool.FetchUnresolved("cannot resolve acme.example")
        return f"URL: {url}\n\nhello"

    monkeypatch.setattr(fetch_tool, "fetch_page", fetch)
    text = fetch_tool.fetch_with_fallbacks(
        "acme.example", OpenedUrls(), site=SiteAccess()
    )
    assert tried == ["https://acme.example", "https://www.acme.example"]
    assert text.endswith("hello")


@pytest.fixture
def proxy():
    """A forward proxy for plain-HTTP targets: records each request line and
    answers from PAGES itself, so no request leaves the machine."""
    seen: list[str] = []

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            seen.append(self.path)
            path = "/" + self.path.split("://", 1)[-1].split("/", 1)[-1]
            if path not in PAGES:
                self.send_response(404)
                self.end_headers()
                return
            kind, body = PAGES[path]
            self.send_response(200)
            self.send_header("Content-Type", kind)
            self.end_headers()
            self.wfile.write(body.encode())

        def log_message(self, *args):
            pass

    httpd = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_port}", seen
    httpd.shutdown()


PUBLIC = "93.184.215.14"


@pytest.fixture
def public_dns(monkeypatch):
    """research.example resolves to a public address; nothing connects to it
    because the proxy answers."""
    real = fetch_tool.socket.getaddrinfo

    def fake(host, port, *args, **kwargs):
        if host == "research.example":
            return [(2, 1, 6, "", (PUBLIC, int(port)))]
        return real(host, port, *args, **kwargs)

    monkeypatch.setattr(fetch_tool.socket, "getaddrinfo", fake)


def test_research_goes_through_the_chosen_proxy(
    proxy, public_dns, monkeypatch
):
    url, seen = proxy
    monkeypatch.setenv(fetch_tool.FETCH_PROXY_ENV, url)
    opened = OpenedUrls()
    text = fetch_page(
        "http://research.example/careers", opened, site=SiteAccess()
    )
    assert "6 open SDR roles" in text
    # The proxy gets the real URLs, not ones pinned to the vetted address;
    # robots.txt is read through it too.
    assert seen == [
        "http://research.example/robots.txt",
        "http://research.example/careers",
    ]
    assert opened.urls == ["http://research.example/careers"]


def test_a_proxy_still_refuses_private_addresses(proxy, monkeypatch):
    url, seen = proxy
    monkeypatch.setenv(fetch_tool.FETCH_PROXY_ENV, url)
    monkeypatch.delenv("NORTHGTM_GTM_ALLOW_PRIVATE_FETCH", raising=False)
    opened = OpenedUrls()
    result = build_fetch_tool(opened).func("http://127.0.0.1/careers")
    assert "Refused" in result
    assert seen == [] and opened.urls == []


def test_a_proxy_still_refuses_urls_carrying_private_inputs(
    proxy, public_dns, monkeypatch
):
    url, seen = proxy
    monkeypatch.setenv(fetch_tool.FETCH_PROXY_ENV, url)
    with pytest.raises(FetchRefused):
        fetch_page(
            "http://research.example/careers?who=Head+of+RevOps",
            OpenedUrls(),
            site=SiteAccess(),
            withheld=["Head of RevOps"],
        )
    assert seen == []


def test_an_inherited_system_proxy_is_not_used(site, proxy, monkeypatch):
    base, seen_hosts = site
    url, seen = proxy
    monkeypatch.delenv(fetch_tool.FETCH_PROXY_ENV, raising=False)
    for name in ("HTTP_PROXY", "http_proxy", "ALL_PROXY", "all_proxy"):
        monkeypatch.setenv(name, url)
    for name in ("NO_PROXY", "no_proxy"):
        monkeypatch.delenv(name, raising=False)
    text = fetch(f"{base}/careers", OpenedUrls())
    assert "6 open SDR roles" in text
    assert seen == [] and len(seen_hosts) == 2  # robots.txt and the page


def test_a_socks_proxy_is_refused(public_dns, monkeypatch):
    monkeypatch.setenv(fetch_tool.FETCH_PROXY_ENV, "socks5://127.0.0.1:1080")
    opened = OpenedUrls()
    result = build_fetch_tool(opened).func("http://research.example/careers")
    assert "Refused" in result and "proxy" in result
    assert opened.urls == []


def test_a_page_opened_twice_keeps_both_texts():
    opened = OpenedUrls()
    opened.add("https://Acme.example/pricing/", "fetched text")
    opened.add("https://acme.example/pricing", "rendered text")
    opened.add("https://acme.example/pricing", "rendered text")
    assert opened.pages == {
        "https://acme.example/pricing": ["fetched text", "rendered text"]
    }


SCRIPTS = "<script>" + "var x = 1;" * 150_000 + "</script>"  # 1,500,000 bytes


@pytest.fixture
def large_site():
    """Pages served in 64 KB pieces; /slow in 32-byte pieces."""
    pages = {
        "/scripts-first": "<html><head>"
        + SCRIPTS
        + "</head><body><p>Join 500 teams shipping with Acme.</p></body></html>",
        "/text-first": "<p>Acme sells logistics software.</p>"
        + "<p>more text</p>" * 200_000,  # 3,200,000 bytes
        "/no-text": "<html><head>" + SCRIPTS + "</head><body></body></html>",
        "/no-head-close": "<html><head><title>Acme</title><body>"
        "<p>Acme runs payroll.</p></body></html>",
        "/slow": "<p>First part of the page.</p>" + "<p>later</p>" * 50,
    }

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            if self.path not in pages:  # robots.txt: none, so all allowed
                self.send_response(404)
                self.end_headers()
                return
            body = pages[self.path].encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            step = 32 if self.path == "/slow" else 65_536
            try:
                for start in range(0, len(body), step):
                    self.wfile.write(body[start : start + step])
                    self.wfile.flush()
                    if self.path == "/slow":
                        time.sleep(0.05)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def log_message(self, *args):
            pass

    httpd = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_port}"
    httpd.shutdown()


def test_text_after_a_large_head_is_read(large_site):
    base = large_site
    opened = OpenedUrls()
    text = fetch(f"{base}/scripts-first", opened)
    assert text.endswith("Join 500 teams shipping with Acme.")
    assert opened.urls == [f"{base}/scripts-first"]


def test_a_page_without_text_is_not_opened(large_site):
    base = large_site
    opened = OpenedUrls()
    text = fetch(f"{base}/no-text", opened)
    assert (
        text == f"Could not read {base}/no-text: no readable text in the page"
    )
    assert opened.urls == [] and opened.pages == {}


def test_reading_stops_at_the_text_limit(large_site, monkeypatch):
    base = large_site
    read = []
    real = fetch_tool.httpx.Response.iter_bytes

    def counted(self, *args, **kwargs):
        for chunk in real(self, *args, **kwargs):
            read.append(len(chunk))
            yield chunk

    monkeypatch.setattr(fetch_tool.httpx.Response, "iter_bytes", counted)
    text = fetch_page(
        f"{base}/text-first",
        OpenedUrls(),
        site=SiteAccess(),
        allow_private=True,
        max_chars=3000,
    )
    body = text.split("\n\n", 1)[1]
    assert (
        body.startswith("Acme sells logistics software.") and len(body) <= 3000
    )
    # Of the 3,200,000-byte page, only the chunks up to the limit were read.
    assert sum(read) < 200_000


def test_a_page_without_a_closing_head_tag_is_read(large_site):
    base = large_site
    text = fetch(f"{base}/no-head-close", OpenedUrls())
    assert text.endswith("Acme runs payroll.")


def test_the_byte_cap_reports_how_much_was_read(large_site, monkeypatch):
    base = large_site
    monkeypatch.setattr(fetch_tool, "MAX_BYTES", 200_000)
    text = fetch(f"{base}/no-text", OpenedUrls())
    assert text.endswith("no readable text in the first 200,000 bytes")


def test_reading_a_slow_page_stops_at_the_body_deadline(
    large_site, monkeypatch
):
    base = large_site
    monkeypatch.setattr(fetch_tool, "BODY_SECONDS", 0.3)
    started = time.monotonic()
    text = fetch(f"{base}/slow", OpenedUrls())
    assert time.monotonic() - started < 2
    assert "First part" in text and text.count("later") < 50
    # A page cut off mid-tag doesn't end in a fragment of that tag.
    assert "<" not in text
