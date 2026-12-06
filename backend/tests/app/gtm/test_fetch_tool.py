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

import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from app.gtm import fetch_tool
from app.gtm.fetch_tool import (
    FetchRefused,
    OpenedUrls,
    build_fetch_tool,
    fetch_page,
    resolve_and_vet,
)

PAGES = {
    "/careers": (
        "text/html",
        "<html><head><title>x</title></head><body><h1>Careers</h1><p>6 open SDR roles</p><script>bad()</script></body></html>",
    ),
    "/data.bin": ("application/octet-stream", "xx"),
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
    return fetch_page(url, opened, allow_private=True)


def test_fetch_returns_text_and_records_the_url(site):
    base, _ = site
    opened = OpenedUrls()
    text = fetch(f"{base}/careers", opened)
    assert "6 open SDR roles" in text and "bad()" not in text
    assert opened.urls == [f"{base}/careers"]


def test_redirect_records_the_requested_and_the_final_url(site):
    base, _ = site
    opened = OpenedUrls()
    fetch(f"{base}/jump", opened)
    assert opened.urls == [f"{base}/jump", f"{base}/careers"]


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
