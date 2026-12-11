# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""robots.txt and request spacing for every page a GTM run opens.

Before ``fetch_url``, the homepage prefetch or the browser opens a page, and
before each redirect hop, the run asks ``SiteAccess.before_page``. It reads
the site's robots.txt (RFC 9309, with NorthGTM's own parser) and obeys the
group for the ``NorthGTM`` product token, or ``*`` when none matches. Then it
waits for the host's next request slot: requests to one host start at least
2 seconds apart across every run in the Brain, or the host's Crawl-delay if
longer, up to 30 seconds. robots.txt requests take slots too.

A robots.txt that answers 4xx (except 429) allows everything. One that
answers 429 or 5xx, or can't be reached in 10 seconds, blocks that site for
the run that saw it and isn't cached. Answers are cached per site for 1 hour,
at most 500 sites, least recently used first out, and lost on restart.
"""

from __future__ import annotations

import math
import re
import threading
import time
from collections import OrderedDict
from collections.abc import Callable
from dataclasses import dataclass
from urllib.parse import quote, urljoin, urlsplit

import httpx

from app.gtm import fetch_tool
from app.gtm.fetch_tool import (
    MAX_REDIRECTS,
    FetchRefused,
    SiteBlocked,
    request_target,
    research_client,
)

PRODUCT_TOKEN = "NorthGTM"
MAX_ROBOTS_BYTES = 500 * 1024
ROBOTS_TIMEOUT_SECONDS = 10
CACHE_SECONDS = 3600
MAX_CACHED_SITES = 500
MIN_INTERVAL_SECONDS = 2.0
MAX_CRAWL_DELAY_SECONDS = 30.0


class RobotsDisallowed(FetchRefused):
    """The site's robots.txt doesn't allow NorthGTM to open the page."""


# -- robots.txt parsing ------------------------------------------------


def _encode(text: str) -> str:
    """Percent-encode what isn't printable ASCII, and upper-case existing
    escapes, so a path and a rule compare octet by octet (RFC 9309 2.2.2)."""
    encoded = quote(text, safe="!#$%&'()*+,/:;=?@[]~")
    return re.sub(r"%[0-9a-fA-F]{2}", lambda m: m.group().upper(), encoded)


def _pattern(rule: str) -> re.Pattern[str]:
    """``*`` matches any characters; a final ``$`` anchors the end."""
    anchored = rule.endswith("$")
    body = rule[:-1] if anchored else rule
    regex = ".*".join(re.escape(part) for part in body.split("*"))
    return re.compile(regex + (r"\Z" if anchored else ""))


@dataclass(frozen=True)
class _Rule:
    allow: bool
    text: str
    pattern: re.Pattern[str]


@dataclass(frozen=True)
class RobotsRules:
    """The rules of the group that applies to NorthGTM."""

    rules: tuple[_Rule, ...] = ()
    crawl_delay: float | None = None

    def allows(self, path: str) -> bool:
        """The longest matching rule decides; Allow wins a tie. No match
        allows."""
        target = _encode(path or "/")
        best: tuple[int, bool] | None = None
        for rule in self.rules:
            if rule.pattern.match(target):
                key = (len(rule.text), rule.allow)
                if best is None or key > best:
                    best = key
        return best is None or best[1]


ALLOW_ALL = RobotsRules()

_TOKEN = re.compile(r"[a-z_-]+")


def _agent_token(value: str) -> str:
    value = value.strip().lower()
    if value == "*":
        return value
    match = _TOKEN.match(value)
    return match.group() if match else ""


def parse_robots(text: str, token: str = PRODUCT_TOKEN) -> RobotsRules:
    """The rules for ``token`` in a robots.txt file.

    Consecutive ``user-agent`` lines start a group; the rules after them
    belong to it. Every group that names the token (ignoring case) applies,
    merged; without one, every ``*`` group applies; without either,
    everything is allowed. Rules before the first user-agent line, empty
    rules and unknown lines are ignored."""
    groups: list[tuple[list[str], list[_Rule], list[float]]] = []
    in_agents = False
    for raw in text.removeprefix("﻿").splitlines():
        line = raw.split("#", 1)[0].strip()
        key, colon, value = line.partition(":")
        if not colon:
            continue
        key, value = key.strip().lower(), value.strip()
        if key == "user-agent":
            if not in_agents:
                groups.append(([], [], []))
                in_agents = True
            groups[-1][0].append(_agent_token(value))
        elif key in ("allow", "disallow"):
            in_agents = False
            if groups and value:
                encoded = _encode(value)
                groups[-1][1].append(
                    _Rule(key == "allow", encoded, _pattern(encoded))
                )
        elif key == "crawl-delay":
            in_agents = False
            try:
                delay = float(value)
            except ValueError:
                continue
            if groups and math.isfinite(delay) and delay >= 0:
                groups[-1][2].append(delay)
    wanted = token.lower()
    chosen = [g for g in groups if wanted in g[0]] or [
        g for g in groups if "*" in g[0]
    ]
    delays = [delay for g in chosen for delay in g[2]]
    return RobotsRules(
        rules=tuple(rule for g in chosen for rule in g[1]),
        crawl_delay=delays[0] if delays else None,
    )


# -- shared state for the Brain process --------------------------------


class _Unreadable(Exception):
    """robots.txt answered 429 or 5xx, timed out or couldn't be reached."""


def _origin(url: str) -> tuple[str, str, str]:
    """``scheme://host[:port]``, the host, and the path with its query."""
    parts = urlsplit(url)
    host = (parts.hostname or "").lower()
    netloc = f"[{host}]" if ":" in host else host
    if parts.port is not None:
        netloc += f":{parts.port}"
    path = parts.path or "/"
    if parts.query:
        path += f"?{parts.query}"
    return f"{parts.scheme.lower()}://{netloc}", host, path


class SiteRules:
    """robots.txt answers and the next request slot per host, shared by
    every run in the Brain process."""

    def __init__(
        self,
        *,
        min_interval: float = MIN_INTERVAL_SECONDS,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self._min_interval = min_interval
        self._clock = clock
        self._sleep = sleep
        self._lock = threading.Lock()
        self._robots: OrderedDict[str, tuple[float, RobotsRules]] = (
            OrderedDict()
        )
        self._next_slot: dict[str, float] = {}

    def wait_turn(self, host: str, crawl_delay: float | None = None) -> None:
        """Wait until ``host`` may get the next request, and book the slot
        after it."""
        interval = max(
            self._min_interval, min(crawl_delay or 0, MAX_CRAWL_DELAY_SECONDS)
        )
        with self._lock:
            now = self._clock()
            slot = max(now, self._next_slot.get(host, now))
            self._next_slot[host] = slot + interval
            if len(self._next_slot) > MAX_CACHED_SITES:
                self._next_slot = {
                    h: t for h, t in self._next_slot.items() if t > now
                }
        if slot > now:
            self._sleep(slot - now)

    def robots(
        self, origin: str, host: str, *, allow_private: bool, proxy: str | None
    ) -> RobotsRules:
        """The cached rules for ``origin``, read again after an hour. Raises
        _Unreadable (and caches nothing) when robots.txt can't be read."""
        with self._lock:
            cached = self._robots.get(origin)
            if (
                cached is not None
                and self._clock() - cached[0] < CACHE_SECONDS
            ):
                self._robots.move_to_end(origin)
                return cached[1]
        rules = self._read(
            origin, host, allow_private=allow_private, proxy=proxy
        )
        with self._lock:
            self._robots[origin] = (self._clock(), rules)
            self._robots.move_to_end(origin)
            while len(self._robots) > MAX_CACHED_SITES:
                self._robots.popitem(last=False)
        return rules

    def _read(
        self, origin: str, host: str, *, allow_private: bool, proxy: str | None
    ) -> RobotsRules:
        url = f"{origin}/robots.txt"
        try:
            with research_client(proxy, ROBOTS_TIMEOUT_SECONDS) as client:
                for _ in range(MAX_REDIRECTS + 1):
                    # The same vetting as a page request.
                    address = fetch_tool.resolve_and_vet(
                        url, allow_private=allow_private
                    )
                    self.wait_turn((urlsplit(url).hostname or "").lower())
                    target, headers, extensions = request_target(
                        url, address, proxy
                    )
                    with client.stream(
                        "GET", target, headers=headers, extensions=extensions
                    ) as response:
                        status = response.status_code
                        if response.is_redirect and response.headers.get(
                            "location"
                        ):
                            url = urljoin(url, response.headers["location"])
                            continue
                        if status == 429 or status >= 500:
                            raise _Unreadable(f"HTTP {status}")
                        if status >= 400:
                            return ALLOW_ALL
                        if status >= 300:
                            return ALLOW_ALL
                        raw = bytearray()
                        for chunk in response.iter_bytes():
                            raw.extend(chunk)
                            if len(raw) >= MAX_ROBOTS_BYTES:
                                break
                    return parse_robots(
                        bytes(raw[:MAX_ROBOTS_BYTES]).decode(
                            "utf-8", errors="replace"
                        )
                    )
        except httpx.TimeoutException as error:
            raise _Unreadable("no answer in 10 seconds") from error
        except (httpx.HTTPError, OSError, FetchRefused) as error:
            raise _Unreadable(f"it couldn't be reached: {error}") from error
        # More redirects than a page may follow: treated as no robots.txt.
        return ALLOW_ALL


_shared = SiteRules()


def shared_site_rules() -> SiteRules:
    return _shared


class SiteAccess:
    """One run's use of the shared site rules, with the sites whose
    robots.txt couldn't be read during the run."""

    def __init__(self, rules: SiteRules | None = None) -> None:
        self._rules = rules or shared_site_rules()
        self._blocked: dict[str, str] = {}
        self._lock = threading.Lock()

    def before_page(
        self, url: str, *, allow_private: bool, proxy: str | None
    ) -> None:
        """Return when ``url`` may be requested. Raises RobotsDisallowed when
        robots.txt forbids it, and SiteBlocked when the site's robots.txt
        couldn't be read in this run."""
        origin, host, path = _origin(url)
        with self._lock:
            reason = self._blocked.get(origin)
        if reason is None:
            try:
                rules = self._rules.robots(
                    origin, host, allow_private=allow_private, proxy=proxy
                )
            except _Unreadable as error:
                reason = str(error)
                with self._lock:
                    self._blocked[origin] = reason
        if reason is not None:
            raise SiteBlocked(
                f"{origin}/robots.txt couldn't be read ({reason}), so this "
                "run opens no page on that site"
            )
        if not rules.allows(path):
            raise RobotsDisallowed(
                f"{origin}/robots.txt doesn't allow {PRODUCT_TOKEN} to open "
                f"{path}"
            )
        self._rules.wait_turn(host, rules.crawl_delay)
