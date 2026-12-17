# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Read companies and their contacts from HubSpot's CRM API.

Read-only: the client can make only the requests in ``ALLOWED`` (two of
them HubSpot's batch reads, sent as POST); anything else raises before it is
sent. Deals and deal pipelines are read for a pipeline digest (ADR 0010). One limiter for the whole Brain keeps every HubSpot request, across
imports and tests, to 10 a second (ADR 0008).
"""

from __future__ import annotations

import threading
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, timedelta, timezone, tzinfo
from enum import StrEnum
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import httpx

from app.gtm.fetch_tool import fetch_proxy

BASE_URL = "https://api.hubapi.com"
COMPANIES = "/crm/v3/objects/companies"
CONTACTS = "/crm/v3/objects/contacts"
COMPANY_CONTACTS = "/crm/v4/associations/companies/contacts/batch/read"
CONTACTS_BATCH = "/crm/v3/objects/contacts/batch/read"
DEALS = "/crm/v3/objects/deals"
DEAL_PIPELINES = "/crm/v3/pipelines/deals"
ACCOUNT_INFO = "/account-info/v3/details"

ALLOWED = frozenset(
    {
        ("GET", COMPANIES),
        ("GET", CONTACTS),
        ("POST", COMPANY_CONTACTS),
        ("POST", CONTACTS_BATCH),
        ("GET", DEALS),
        ("GET", DEAL_PIPELINES),
        ("GET", ACCOUNT_INFO),
    }
)

COMPANIES_SCOPE = "crm.objects.companies.read"
CONTACTS_SCOPE = "crm.objects.contacts.read"
# HubSpot's guides don't say which scope the pipelines read needs; a 403 there
# names the deals scope, and the owner's run with a real account checks it.
DEALS_SCOPE = "crm.objects.deals.read"
SCOPES = {
    COMPANIES: COMPANIES_SCOPE,
    CONTACTS: CONTACTS_SCOPE,
    COMPANY_CONTACTS: CONTACTS_SCOPE,
    CONTACTS_BATCH: CONTACTS_SCOPE,
    DEALS: DEALS_SCOPE,
    DEAL_PIPELINES: DEALS_SCOPE,
}

PAGE_SIZE = 100
ASSOCIATION_BATCH = 1000
CONTACT_BATCH = 100
TIMEOUT_SECONDS = 20.0
REQUESTS_PER_SECOND = 10
MAX_RETRY_AFTER_SECONDS = 60.0
MAX_RATE_LIMITED = 3
SERVER_ERROR_RETRIES = 2
SERVER_ERROR_WAIT_SECONDS = 2.0


class HubSpotErrorCode(StrEnum):
    BAD_KEY = "bad_key"
    MISSING_SCOPE = "missing_scope"
    RATE_LIMITED = "rate_limited"
    FAILED = "failed"


class HubSpotError(RuntimeError):
    """HubSpot refused or didn't answer. ``scope`` is set for
    ``missing_scope``; ``detail`` never holds the key."""

    def __init__(
        self, code: HubSpotErrorCode, detail: str, scope: str | None = None
    ) -> None:
        super().__init__(detail)
        self.code = code
        self.detail = detail
        self.scope = scope


class ImportCancelled(RuntimeError):
    """The import was asked to stop before its next request."""


class RateLimiter:
    """At most ``per_second`` requests in any 1-second window, across
    threads."""

    def __init__(
        self,
        per_second: int = REQUESTS_PER_SECOND,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self._per_second = per_second
        self._clock = clock
        self._sleep = sleep
        self._sent: deque[float] = deque()
        self._lock = threading.Lock()

    def wait(self) -> None:
        while True:
            with self._lock:
                now = self._clock()
                while self._sent and now - self._sent[0] >= 1.0:
                    self._sent.popleft()
                if len(self._sent) < self._per_second:
                    self._sent.append(now)
                    return
                delay = 1.0 - (now - self._sent[0])
            self._sleep(delay)


LIMITER = RateLimiter()


@dataclass(frozen=True)
class HubSpotCompany:
    id: str
    name: str
    domain: str


@dataclass(frozen=True)
class HubSpotContact:
    id: str
    first_name: str
    last_name: str
    title: str
    email: str


@dataclass(frozen=True)
class CompanyContacts:
    """A company's associated contact ids, as HubSpot's first page of
    results gives them; ``more`` when HubSpot has another page."""

    contact_ids: tuple[str, ...]
    more: bool


@dataclass(frozen=True)
class HubSpotStage:
    label: str
    won: bool
    lost: bool


@dataclass(frozen=True)
class HubSpotPipeline:
    label: str
    stages: dict[str, HubSpotStage]


@dataclass(frozen=True)
class HubSpotDeal:
    """A deal's properties as HubSpot gives them; ids, not labels."""

    id: str
    name: str
    pipeline: str
    stage: str
    amount: str
    close_date: str
    currency: str


DEAL_PROPERTIES = (
    "dealname,dealstage,pipeline,amount,closedate,deal_currency_code"
)


def _text(value: object) -> str:
    return value.strip() if isinstance(value, str) else ""


class HubSpotClient:
    def __init__(
        self,
        key: str,
        *,
        transport: httpx.BaseTransport | None = None,
        limiter: RateLimiter = LIMITER,
        sleep: Callable[[float], None] = time.sleep,
        cancelled: Callable[[], bool] = lambda: False,
    ) -> None:
        proxy = fetch_proxy()
        self._client = httpx.Client(
            base_url=BASE_URL,
            headers={"Authorization": f"Bearer {key}"},
            timeout=TIMEOUT_SECONDS,
            follow_redirects=False,
            proxy=proxy,
            trust_env=bool(proxy),
            transport=transport,
        )
        self._limiter = limiter
        self._sleep = sleep
        self._cancelled = cancelled

    def close(self) -> None:
        self._client.close()

    def __enter__(self) -> HubSpotClient:
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def _request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, str | int] | None = None,
        body: dict | None = None,
    ) -> dict:
        if (method, path) not in ALLOWED:
            raise ValueError(f"not a HubSpot read request: {method} {path}")
        rate_limited = server_errors = 0
        while True:
            if self._cancelled():
                raise ImportCancelled
            self._limiter.wait()
            try:
                response = self._client.request(
                    method, path, params=params, json=body
                )
            except httpx.HTTPError as error:
                problem = f"no answer from HubSpot ({type(error).__name__})"
            else:
                status = response.status_code
                if status in (200, 207):
                    return response.json()
                if status == 401:
                    raise HubSpotError(
                        HubSpotErrorCode.BAD_KEY,
                        "HubSpot refused the key (401)",
                    )
                if status == 403:
                    raise HubSpotError(
                        HubSpotErrorCode.MISSING_SCOPE,
                        "HubSpot refused the request (403)",
                        scope=SCOPES.get(path),
                    )
                if status == 429:
                    rate_limited += 1
                    if rate_limited >= MAX_RATE_LIMITED:
                        raise HubSpotError(
                            HubSpotErrorCode.RATE_LIMITED,
                            "HubSpot kept refusing requests (429)",
                        )
                    self._sleep(_retry_after(response))
                    continue
                if status < 500:
                    raise HubSpotError(
                        HubSpotErrorCode.FAILED, f"HubSpot answered {status}"
                    )
                problem = f"HubSpot answered {status}"
            server_errors += 1
            if server_errors > SERVER_ERROR_RETRIES:
                raise HubSpotError(HubSpotErrorCode.FAILED, problem)
            self._sleep(SERVER_ERROR_WAIT_SECONDS)

    # -- reads -----------------------------------------------------------
    def deal_pipelines(self) -> dict[str, HubSpotPipeline]:
        """Deal pipelines by id. A stage's ``probability`` of 1.0 is won and
        0.0 is lost, as HubSpot's guides define them."""
        data = self._request("GET", DEAL_PIPELINES)
        pipelines: dict[str, HubSpotPipeline] = {}
        for pipeline in data.get("results") or []:
            stages = {}
            for stage in pipeline.get("stages") or []:
                probability = _probability(stage)
                stages[str(stage.get("id", ""))] = HubSpotStage(
                    label=_text(stage.get("label")),
                    won=probability == 1.0,
                    lost=probability == 0.0,
                )
            pipelines[str(pipeline.get("id", ""))] = HubSpotPipeline(
                label=_text(pipeline.get("label")), stages=stages
            )
        return pipelines

    def time_zone(self) -> tzinfo:
        """The account's time zone, to read close dates in. A zone this
        computer doesn't know falls back to the account's UTC offset; a
        refused read (HubSpot's guides don't name its scope) to UTC."""
        try:
            data = self._request("GET", ACCOUNT_INFO)
        except HubSpotError as error:
            if error.code != HubSpotErrorCode.MISSING_SCOPE:
                raise
            return UTC
        name = data.get("timeZone")
        if isinstance(name, str) and name:
            try:
                return ZoneInfo(name)
            except (ZoneInfoNotFoundError, ValueError):
                pass
        offset = data.get("utcOffsetMilliseconds")
        if isinstance(offset, int) and abs(offset) < 86_400_000:
            return timezone(timedelta(milliseconds=offset))
        return UTC

    def deals(
        self, after: str | None = None
    ) -> tuple[list[HubSpotDeal], str | None]:
        """One page of deals and the cursor of the next, if any."""
        params: dict[str, str | int] = {
            "limit": PAGE_SIZE,
            "properties": DEAL_PROPERTIES,
        }
        if after:
            params["after"] = after
        data = self._request("GET", DEALS, params=params)
        deals = []
        for result in data.get("results") or []:
            properties = result.get("properties") or {}
            deals.append(
                HubSpotDeal(
                    id=str(result.get("id", "")),
                    name=_text(properties.get("dealname")),
                    pipeline=_text(properties.get("pipeline")),
                    stage=_text(properties.get("dealstage")),
                    amount=_text(properties.get("amount")),
                    close_date=_text(properties.get("closedate")),
                    currency=_text(properties.get("deal_currency_code")),
                )
            )
        following = ((data.get("paging") or {}).get("next") or {}).get("after")
        return deals, (str(following) if following else None)

    def test(self) -> None:
        """One read of companies and one of contacts, so a missing scope is
        found before an import. Raises HubSpotError."""
        self._request("GET", COMPANIES, params={"limit": 1})
        self._request("GET", CONTACTS, params={"limit": 1})

    def companies(
        self, after: str | None = None
    ) -> tuple[list[HubSpotCompany], str | None]:
        """One page of companies and the cursor of the next, if any."""
        params: dict[str, str | int] = {
            "limit": PAGE_SIZE,
            "properties": "name,domain",
        }
        if after:
            params["after"] = after
        data = self._request("GET", COMPANIES, params=params)
        companies = [
            HubSpotCompany(
                id=str(result.get("id", "")),
                name=_text((result.get("properties") or {}).get("name")),
                domain=_text((result.get("properties") or {}).get("domain")),
            )
            for result in data.get("results") or []
        ]
        following = ((data.get("paging") or {}).get("next") or {}).get("after")
        return companies, (str(following) if following else None)

    def company_contacts(
        self, company_ids: list[str]
    ) -> dict[str, CompanyContacts]:
        """Each company's associated contact ids, up to 1,000 companies a
        call. A company with no contacts is absent."""
        found: dict[str, CompanyContacts] = {}
        for start in range(0, len(company_ids), ASSOCIATION_BATCH):
            batch = company_ids[start : start + ASSOCIATION_BATCH]
            data = self._request(
                "POST",
                COMPANY_CONTACTS,
                body={"inputs": [{"id": company_id} for company_id in batch]},
            )
            for result in data.get("results") or []:
                company_id = str((result.get("from") or {}).get("id", ""))
                ids = tuple(
                    str(to["toObjectId"])
                    for to in result.get("to") or []
                    if "toObjectId" in to
                )
                more = bool((result.get("paging") or {}).get("next"))
                found[company_id] = CompanyContacts(ids, more)
        return found

    def contacts(self, contact_ids: list[str]) -> list[HubSpotContact]:
        """The contacts with these ids, up to 100 a call."""
        found: list[HubSpotContact] = []
        for start in range(0, len(contact_ids), CONTACT_BATCH):
            batch = contact_ids[start : start + CONTACT_BATCH]
            data = self._request(
                "POST",
                CONTACTS_BATCH,
                body={
                    "properties": [
                        "firstname",
                        "lastname",
                        "jobtitle",
                        "email",
                    ],
                    "inputs": [{"id": contact_id} for contact_id in batch],
                },
            )
            for result in data.get("results") or []:
                properties = result.get("properties") or {}
                found.append(
                    HubSpotContact(
                        id=str(result.get("id", "")),
                        first_name=_text(properties.get("firstname")),
                        last_name=_text(properties.get("lastname")),
                        title=_text(properties.get("jobtitle")),
                        email=_text(properties.get("email")),
                    )
                )
        return found


def _probability(stage: dict) -> float | None:
    value = (stage.get("metadata") or {}).get("probability")
    try:
        return float(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def _retry_after(response: httpx.Response) -> float:
    try:
        seconds = float(response.headers.get("Retry-After", "10"))
    except ValueError:
        seconds = 10.0
    return min(max(seconds, 0.0), MAX_RETRY_AFTER_SECONDS)


__all__ = [
    "ALLOWED",
    "CompanyContacts",
    "HubSpotClient",
    "HubSpotCompany",
    "HubSpotContact",
    "HubSpotDeal",
    "HubSpotPipeline",
    "HubSpotStage",
    "HubSpotError",
    "HubSpotErrorCode",
    "ImportCancelled",
    "RateLimiter",
]
