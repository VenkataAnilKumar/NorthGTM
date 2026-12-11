# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""The ``open_in_browser`` research tool: a page opened in a headless browser.

The desktop app runs the browser and passes its address and token to the
Brain in ``NORTHGTM_GTM_BROWSER_URL`` and ``NORTHGTM_GTM_BROWSER_TOKEN``.
Without them, runs have no ``browser`` capability. The browser blocks every
request a page makes to a private address and stops a load after 20 seconds.
It doesn't follow a main-frame redirect: it answers ``redirected_to``, and
the Brain checks that address like any ``fetch_url`` hop (private address,
private inputs, robots.txt, request spacing) before asking again.

A page that loads is recorded as opened, by the address asked for and the
address the browser ended on, exactly like ``fetch_url``.
"""

from __future__ import annotations

import os
from collections.abc import Iterable
from urllib.parse import urljoin

import httpx
from camel.toolkits import FunctionTool

from app.gtm.fetch_tool import (
    MAX_CHARS,
    MAX_LINK_URL_CHARS,
    MAX_LINKS,
    MAX_REDIRECTS,
    FetchRefused,
    OpenedUrls,
    RunBudget,
    SiteBlocked,
    allow_private_hosts,
    check_not_leaking,
    fetch_proxy,
    resolve_and_vet,
)
from app.gtm.site_rules import SiteAccess

BROWSER_URL_ENV = "NORTHGTM_GTM_BROWSER_URL"
BROWSER_TOKEN_ENV = "NORTHGTM_GTM_BROWSER_TOKEN"
# The browser stops a load at 20 seconds; this leaves it time to answer.
REQUEST_TIMEOUT_SECONDS = 30

_ERRORS = {
    "blocked_address": "the page's address is private or local",
    "timeout": "the page didn't load in 20 seconds",
    "load_failed": "the page didn't load",
    "bad_request": "the browser refused the request",
    "unauthorized": "the browser refused the Brain's token",
}


class BrowserEndpoint:
    """Where the desktop app's browser listens, and its bearer token."""

    def __init__(self, url: str, token: str) -> None:
        self.url = url.rstrip("/")
        self._token = token

    @property
    def headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self._token}"}


def browser_endpoint() -> BrowserEndpoint | None:
    """The endpoint the desktop app passed, or None outside the app."""
    url = os.environ.get(BROWSER_URL_ENV, "").strip()
    token = os.environ.get(BROWSER_TOKEN_ENV, "").strip()
    return BrowserEndpoint(url, token) if url and token else None


class BrowserError(RuntimeError):
    pass


def _open_once(endpoint: BrowserEndpoint, url: str, max_chars: int) -> dict:
    try:
        with httpx.Client(
            timeout=REQUEST_TIMEOUT_SECONDS, trust_env=False
        ) as client:
            response = client.post(
                f"{endpoint.url}/open",
                headers=endpoint.headers,
                json={"url": url, "max_chars": max_chars},
            )
    except httpx.HTTPError as error:
        raise BrowserError(f"the browser didn't answer: {error}") from error
    try:
        body = response.json()
    except ValueError:
        body = {}
    if response.status_code != 200:
        code = body.get("error") if isinstance(body, dict) else None
        raise BrowserError(
            _ERRORS.get(
                code, f"the browser answered HTTP {response.status_code}"
            )
        )
    if not isinstance(body, dict):
        raise BrowserError("the browser's answer isn't readable")
    return body


def _page_text(page: dict, final_url: str, max_chars: int) -> str:
    links = [
        link
        for link in page.get("links") or []
        if isinstance(link, str)
        and link.startswith(("http://", "https://"))
        and len(link) <= MAX_LINK_URL_CHARS
    ][:MAX_LINKS]
    title = str(page.get("title") or "").strip()
    text = str(page.get("text") or "").strip()
    body = f"Title: {title}\n\n{text}" if title else text
    if links:
        body += "\n\nLinks:\n" + "\n".join(links)
    return f"URL: {final_url}\n\n{body[:max_chars]}"


def browse(
    url: str,
    opened: OpenedUrls,
    *,
    endpoint: BrowserEndpoint,
    site: SiteAccess,
    allow_private: bool | None = None,
    withheld: Iterable[str] = (),
    max_chars: int | None = None,
) -> str:
    """Open ``url`` in the browser and return its text and links. Each
    address, and each one the page redirects to (at most 4), is checked
    first. Raises FetchRefused, SiteBlocked or BrowserError."""
    if allow_private is None:
        allow_private = allow_private_hosts()
    proxy = fetch_proxy()
    limit = max_chars or MAX_CHARS
    withheld = tuple(withheld)
    requested = url.strip()
    current = requested
    for _ in range(MAX_REDIRECTS + 1):
        check_not_leaking(current, withheld)
        resolve_and_vet(current, allow_private=allow_private)
        site.before_page(current, allow_private=allow_private, proxy=proxy)
        page = _open_once(endpoint, current, limit)
        redirect = page.get("redirected_to")
        if redirect:
            current = urljoin(current, str(redirect))
            continue
        final_url = str(page.get("final_url") or current)
        result = _page_text(page, final_url, limit)
        opened.add(requested, result)
        opened.add(final_url, result)
        return result
    return f"Could not open {url}: too many redirects"


def build_browser_tool(
    opened: OpenedUrls,
    *,
    endpoint: BrowserEndpoint,
    site: SiteAccess,
    budget: RunBudget,
    allow_private: bool | None = None,
    withheld: Iterable[str] = (),
    max_chars: int | None = None,
) -> FunctionTool:
    """A read-only ``open_in_browser`` tool that records every page it opens
    and takes each call from the run's page ``budget``."""

    private = tuple(value for value in withheld if value.strip())

    def open_in_browser(url: str) -> str:
        """Open a public web page in a browser that runs its scripts, and
        return its text and links. Use it for pages that show little text
        with fetch_url.

        Args:
            url (str): The full page URL, for example https://example.com/about.
        """
        if not budget.take_page():
            return budget.no_pages_left()
        try:
            return browse(
                url,
                opened,
                endpoint=endpoint,
                site=site,
                allow_private=allow_private,
                withheld=private,
                max_chars=max_chars,
            )
        except FetchRefused as error:
            return f"Refused to open {url}: {error}"
        except (SiteBlocked, BrowserError) as error:
            return f"Could not open {url}: {error}"
        except Exception as error:  # a tool must never raise into the agent
            return f"Could not open {url}: {type(error).__name__}: {error}"

    return FunctionTool(open_in_browser)
