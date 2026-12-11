# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""The ``search_web`` research tool, and the test search Settings runs.

One provider per run: a SearXNG instance the user runs (``GET
{address}/search?q=...&format=json``) or Google Programmable Search with the
user's key and engine ID. The SearXNG address is one the user typed, so it
may be private or loopback; it is the only address research may reach that
is. It is reached directly; Google goes through the research proxy when one
is set.

A search result is not a source: the brief can cite a page only after
``fetch_url`` or the browser opened it. A query that carries one of the
run's private inputs is refused, with the same word matching as
``fetch_url`` uses for URLs.
"""

from __future__ import annotations

from collections.abc import Iterable
from typing import Annotated, Literal
from urllib.parse import urlsplit

import httpx
from camel.toolkits import FunctionTool
from pydantic import BaseModel, Field

from app.gtm.fetch_tool import (
    RunBudget,
    carries_withheld,
    fetch_proxy,
    research_client,
)

GOOGLE_URL = "https://www.googleapis.com/customsearch/v1"
SEARCH_TIMEOUT_SECONDS = 10
TEST_QUERY = "example"
MAX_TITLE_CHARS = 200
MAX_SNIPPET_CHARS = 300
_AGENT = {"User-Agent": "NorthGTM-research"}


class SearxngSearch(BaseModel):
    provider: Literal["searxng"]
    url: str = Field(min_length=1)


class GoogleSearch(BaseModel):
    provider: Literal["google"]
    api_key: str = Field(min_length=1, repr=False)
    engine_id: str = Field(min_length=1)


SearchSettings = Annotated[
    SearxngSearch | GoogleSearch, Field(discriminator="provider")
]


class SearchResult(BaseModel):
    title: str
    url: str
    snippet: str


class SearchFailed(Exception):
    """``code`` is ``bad_address``, ``unreachable``, ``json_disabled`` or
    ``other``."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def _result(
    title: object, url: object, snippet: object
) -> SearchResult | None:
    if not isinstance(url, str) or not url.startswith(("http://", "https://")):
        return None
    return SearchResult(
        title=str(title or "")[:MAX_TITLE_CHARS],
        url=url,
        snippet=str(snippet or "")[:MAX_SNIPPET_CHARS],
    )


def _searxng(address: str, query: str) -> list[SearchResult]:
    parts = urlsplit(address.strip())
    if parts.scheme not in {"http", "https"} or not parts.hostname:
        raise SearchFailed(
            "bad_address", "the address must start with http:// or https://"
        )
    try:
        with httpx.Client(
            timeout=SEARCH_TIMEOUT_SECONDS, trust_env=False
        ) as client:
            response = client.get(
                f"{address.strip().rstrip('/')}/search",
                params={"q": query, "format": "json"},
                headers=_AGENT,
            )
    except httpx.HTTPError as error:
        raise SearchFailed(
            "unreachable", f"{address} didn't answer: {error}"
        ) from error
    if response.status_code == 403:
        raise SearchFailed(
            "json_disabled", "the instance doesn't allow JSON results"
        )
    if response.status_code != 200:
        raise SearchFailed("other", f"HTTP {response.status_code}")
    try:
        results = response.json()["results"]
        if not isinstance(results, list):
            raise TypeError
    except (ValueError, KeyError, TypeError) as error:
        raise SearchFailed(
            "other", "the answer isn't a list of search results"
        ) from error
    found = (
        _result(item.get("title"), item.get("url"), item.get("content"))
        for item in results
        if isinstance(item, dict)
    )
    return [item for item in found if item is not None]


def _google(
    settings: GoogleSearch, query: str, count: int
) -> list[SearchResult]:
    # Error text never includes the request URL: it carries the key.
    try:
        with research_client(fetch_proxy(), SEARCH_TIMEOUT_SECONDS) as client:
            response = client.get(
                GOOGLE_URL,
                params={
                    "key": settings.api_key,
                    "cx": settings.engine_id,
                    "q": query,
                    "num": count,
                },
                headers=_AGENT,
            )
    except httpx.TimeoutException as error:
        raise SearchFailed("unreachable", "Google didn't answer") from error
    except httpx.HTTPError as error:
        raise SearchFailed(
            "unreachable",
            f"Google couldn't be reached ({type(error).__name__})",
        ) from error
    try:
        body = response.json()
    except ValueError:
        body = {}
    if response.status_code != 200:
        message = (
            (body.get("error") or {}).get("message")
            if isinstance(body, dict)
            else None
        )
        raise SearchFailed(
            "other", str(message or f"HTTP {response.status_code}")
        )
    items = body.get("items") if isinstance(body, dict) else None
    found = (
        _result(item.get("title"), item.get("link"), item.get("snippet"))
        for item in (items if isinstance(items, list) else [])
        if isinstance(item, dict)
    )
    return [item for item in found if item is not None]


def search(
    settings: SearxngSearch | GoogleSearch, query: str, *, max_results: int
) -> list[SearchResult]:
    """At most ``max_results`` results for ``query``. Raises SearchFailed."""
    if isinstance(settings, SearxngSearch):
        results = _searxng(settings.url, query)
    else:
        results = _google(settings, query, max_results)
    return results[:max_results]


def check_searxng(address: str) -> dict:
    """Run the test query against a SearXNG address: ``{"ok": true}``, or
    ``{"ok": false, "code": ..., "message": ...}``."""
    try:
        _searxng(address, TEST_QUERY)
    except SearchFailed as error:
        return {"ok": False, "code": error.code, "message": error.message}
    return {"ok": True}


def format_results(query: str, results: list[SearchResult]) -> str:
    if not results:
        return f'No results for "{query}".'
    lines = [
        f'Results for "{query}". These are not sources: open a page with '
        "a tool before you cite it."
    ]
    for number, item in enumerate(results, start=1):
        lines.append(
            f"{number}. {item.title}\n   {item.url}\n   {item.snippet}"
        )
    return "\n".join(lines)


def build_search_tool(
    settings: SearxngSearch | GoogleSearch,
    *,
    budget: RunBudget,
    withheld: Iterable[str] = (),
    max_results: int,
) -> FunctionTool:
    """A ``search_web`` tool that takes each search from the run's budget
    and refuses queries carrying a private input."""

    private = tuple(value for value in withheld if value.strip())

    def search_web(query: str) -> str:
        """Search the web and return result titles, URLs and snippets. A
        result is not a source: open the page before you cite it.

        Args:
            query (str): What to search for, for example the company's name.
        """
        query = query.strip()
        if not query:
            return "Give a search query."
        if carries_withheld(query, private):
            return (
                "Refused to search: the query contains one of this run's "
                "private inputs."
            )
        if not budget.take_search():
            return (
                f"Not searched: this run has used all {budget.searches} of "
                "its searches. Open pages you already found, or write the "
                "brief."
            )
        try:
            results = search(settings, query, max_results=max_results)
        except SearchFailed as error:
            return f"Search failed: {error.message}"
        except Exception as error:  # a tool must never raise into the agent
            return f"Search failed: {type(error).__name__}"
        return format_results(query, results)

    return FunctionTool(search_web)
