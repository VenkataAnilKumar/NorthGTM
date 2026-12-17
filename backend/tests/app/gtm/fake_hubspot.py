# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""A fake of the HubSpot CRM requests the import and the deals load make,
as an ``httpx.MockTransport``, shaped as HubSpot documents them."""

from __future__ import annotations

import json
import threading
from dataclasses import dataclass, field

import httpx

KEY = "hubspot-service-key-1"
ALL_SCOPES = frozenset(
    {
        "crm.objects.companies.read",
        "crm.objects.contacts.read",
        "crm.objects.deals.read",
    }
)


@dataclass
class FakeHubSpot:
    companies: list[dict] = field(default_factory=list)
    contacts: dict[str, dict] = field(default_factory=dict)
    links: dict[str, list[str]] = field(default_factory=dict)
    more_links: set[str] = field(default_factory=set)
    deals: list[dict] = field(default_factory=list)
    pipelines: list[dict] = field(default_factory=list)
    scopes: frozenset[str] = ALL_SCOPES
    key: str = KEY
    # The account details' time zone; None answers 403.
    time_zone: str | None = "UTC"
    utc_offset_ms: int = 0
    # Statuses to answer, in order, before answering normally.
    failures: list[tuple[int, dict[str, str]]] = field(default_factory=list)
    requests: list[tuple[str, str]] = field(default_factory=list)
    # Set to hold the next companies request until released.
    hold: threading.Event | None = None
    held: threading.Event = field(default_factory=threading.Event)

    def transport(self) -> httpx.MockTransport:
        return httpx.MockTransport(self.handle)

    def company(
        self, index: int, domain: str, name: str | None = None
    ) -> dict:
        record = {
            "id": str(index),
            "properties": {
                "name": name or f"Company {index}",
                "domain": domain,
            },
        }
        self.companies.append(record)
        return record

    def contact(self, contact_id: str, company_id: str, **properties) -> None:
        self.contacts[contact_id] = {
            "id": contact_id,
            "properties": properties,
        }
        self.links.setdefault(company_id, []).append(contact_id)

    def deal(self, deal_id: str, **properties) -> None:
        self.deals.append({"id": deal_id, "properties": properties})

    def pipeline(self, pipeline_id: str, label: str, *stages) -> None:
        """``stages`` are ``(id, label, probability)``."""
        self.pipelines.append(
            {
                "id": pipeline_id,
                "label": label,
                "stages": [
                    {
                        "id": stage_id,
                        "label": stage_label,
                        "metadata": {"probability": str(probability)},
                    }
                    for stage_id, stage_label, probability in stages
                ],
            }
        )

    def handle(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        self.requests.append((request.method, path))
        if request.headers.get("Authorization") != f"Bearer {self.key}":
            return httpx.Response(
                401, json={"category": "INVALID_AUTHENTICATION"}
            )
        if self.failures:
            status, headers = self.failures.pop(0)
            return httpx.Response(status, headers=headers, json={})
        if path == "/account-info/v3/details":
            if self.time_zone is None:
                return httpx.Response(403, json={"category": "MISSING_SCOPES"})
            return httpx.Response(
                200,
                json={
                    "portalId": 1,
                    "timeZone": self.time_zone,
                    "utcOffsetMilliseconds": self.utc_offset_ms,
                },
            )
        needs = (
            "crm.objects.companies.read"
            if path == "/crm/v3/objects/companies"
            else "crm.objects.deals.read"
            if path in ("/crm/v3/objects/deals", "/crm/v3/pipelines/deals")
            else "crm.objects.contacts.read"
        )
        if needs not in self.scopes:
            return httpx.Response(403, json={"category": "MISSING_SCOPES"})
        if request.method == "GET" and path == "/crm/v3/objects/companies":
            if self.hold is not None:
                self.held.set()
                self.hold.wait(5)
                self.hold = None
            limit = int(request.url.params["limit"])
            start = int(request.url.params.get("after", "0"))
            page = self.companies[start : start + limit]
            body: dict = {"results": page}
            if start + limit < len(self.companies):
                body["paging"] = {"next": {"after": str(start + limit)}}
            return httpx.Response(200, json=body)
        if request.method == "GET" and path == "/crm/v3/pipelines/deals":
            return httpx.Response(200, json={"results": self.pipelines})
        if request.method == "GET" and path == "/crm/v3/objects/deals":
            if self.hold is not None:
                self.held.set()
                self.hold.wait(5)
                self.hold = None
            assert request.url.params["properties"] == (
                "dealname,dealstage,pipeline,amount,closedate,"
                "deal_currency_code"
            )
            limit = int(request.url.params["limit"])
            start = int(request.url.params.get("after", "0"))
            body = {"results": self.deals[start : start + limit]}
            if start + limit < len(self.deals):
                body["paging"] = {"next": {"after": str(start + limit)}}
            return httpx.Response(200, json=body)
        if request.method == "GET" and path == "/crm/v3/objects/contacts":
            return httpx.Response(200, json={"results": []})
        payload = json.loads(request.content)
        if path == "/crm/v4/associations/companies/contacts/batch/read":
            assert len(payload["inputs"]) <= 1000
            results = []
            for item in payload["inputs"]:
                ids = self.links.get(item["id"])
                if not ids:
                    continue
                result = {
                    "from": {"id": item["id"]},
                    "to": [{"toObjectId": int(i)} for i in ids],
                }
                if item["id"] in self.more_links:
                    result["paging"] = {"next": {"after": "x"}}
                results.append(result)
            return httpx.Response(200, json={"results": results})
        if path == "/crm/v3/objects/contacts/batch/read":
            assert len(payload["inputs"]) <= 100
            assert payload["properties"] == [
                "firstname",
                "lastname",
                "jobtitle",
                "email",
            ]
            found = [
                self.contacts[item["id"]]
                for item in payload["inputs"]
                if item["id"] in self.contacts
            ]
            return httpx.Response(200, json={"results": found})
        return httpx.Response(404, json={})
