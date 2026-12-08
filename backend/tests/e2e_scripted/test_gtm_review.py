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

"""GTM playbook runs and the review queue, through the real Brain.

The model is scripted; the research page is a local HTTP server, so the fetch
tool really opens it. Nothing needs the network or an API key.
"""

from __future__ import annotations

import json
import threading
import time
from collections.abc import Iterator
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from .brain import Brain
from .fake_openai import FakeOpenAI, call, has_tool, no_tools, say

NOW = datetime(2026, 12, 4, tzinfo=UTC).isoformat()


@pytest.fixture(scope="module")
def page() -> Iterator[str]:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            if self.path == "/jobs":  # an old link that now redirects
                self.send_response(301)
                self.send_header("Location", "/careers")
                self.end_headers()
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(b"<h1>Careers</h1><p>6 open SDR roles</p>")

        def log_message(self, *args):
            pass

    httpd = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_port}/careers"
    httpd.shutdown()


def brief(url: str) -> str:
    return json.dumps(
        {
            "account_id": "ledgerline",
            "sources": [
                {
                    "id": "s1",
                    "title": "Careers",
                    "origin": "web",
                    "url": url,
                    "retrieved_at": NOW,
                }
            ],
            "claims": [
                {"id": "c1", "text": "6 SDR roles", "source_ids": ["s1"]}
            ],
            "unknowns": [],
            "produced_by": {
                "agent": "x",
                "agent_version": "0",
                "created_at": NOW,
            },
        }
    )


DRAFT = json.dumps(
    {
        "id": "x",
        "account_id": "ledgerline",
        "contact_id": "ct1",
        "channel": "email",
        "subject": "Hiring SDRs",
        "body": "Saw you are hiring six SDRs.",
        "claim_ids": ["c1"],
    }
)


def start_run(
    brain: Brain,
    fake: FakeOpenAI,
    inputs: dict[str, str] | None = None,
    space_id: str | None = None,
) -> str:
    response = brain.client.post(
        "/gtm/playbook-runs",
        json={
            **({"space_id": space_id} if space_id else {}),
            "playbook_id": "account-outreach",
            "inputs": inputs
            or {
                "company_domain": "ledgerline.example",
                "persona": "RevOps",
            },
            "contact": {
                "id": "ct1",
                "account_id": "ledgerline",
                "name": "Sam",
                "seniority": "manager",
            },
            "model": {
                "model_platform": "openai-compatible-model",
                "model_type": "scripted-model",
                "api_key": "sk-scripted",
                "api_url": fake.base_url,
            },
        },
    )
    assert response.status_code == 202, response.text
    return response.json()["id"]


def wait_done(brain: Brain, run_id: str, timeout: float = 90) -> dict:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        run = brain.client.get(f"/gtm/playbook-runs/{run_id}").json()
        if run["state"] != "running":
            return run
        time.sleep(0.3)
    raise AssertionError(f"run {run_id} still running after {timeout}s")


def script(fake: FakeOpenAI, cited_url: str, *, open_page: str | None) -> None:
    research = (
        [call("fetch_url", url=open_page), say(brief(cited_url))]
        if open_page
        else [say(brief(cited_url))]
    )
    fake.when(has_tool("fetch_url"), research)
    fake.when(no_tools, [say(DRAFT)])


def is_validation_error(response) -> bool:
    """The Brain reports request validation errors as HTTP 200 with code 100
    (an existing app-wide convention), not as 422."""
    body = response.json()
    return response.status_code in (200, 422) and (
        "detail" in body or body.get("code") == 100
    )


def pending(brain: Brain) -> list[dict]:
    response = brain.client.get(
        "/gtm/review-items", params={"status": "pending"}
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_playbooks_are_listed(brain: Brain):
    ids = [p["id"] for p in brain.client.get("/gtm/playbooks").json()]
    assert "account-outreach" in ids


def test_opened_source_run_is_reviewable_and_decisions_are_final(
    brain: Brain, fake_model: FakeOpenAI, page: str
):
    script(fake_model, page, open_page=page)
    run_id = start_run(brain, fake_model)
    run = wait_done(brain, run_id)

    assert run["state"] == "completed", run
    assert "sk-scripted" not in json.dumps(run)
    [view] = [v for v in pending(brain) if v["run_id"] == run_id]
    assert all(c["passed"] for c in view["item"]["checks"])
    assert view["draft"]["body"].startswith("Saw you")
    # The draft records which agent and playbook version wrote it.
    assert view["draft"]["produced_by"]["agent"] == "outreach"
    assert view["draft"]["produced_by"]["context_versions"] == {
        "playbook": "account-outreach@2",
        "prompt": "3",
    }
    item_id = view["item"]["id"]

    # An approval needs a named reviewer; only spaces is not a name.
    for name in ("", "   "):
        blank = brain.client.post(
            f"/gtm/review-items/{item_id}/approve", json={"reviewer": name}
        )
        assert is_validation_error(blank), blank.text
        assert blank.status_code != 409
        assert blank.json().get("status") != "approved"

    approved = brain.client.post(
        f"/gtm/review-items/{item_id}/approve",
        json={"reviewer": "Ana Reviewer"},
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "approved"
    assert approved.json()["decided_by"] == "Ana Reviewer"

    # Decisions are final.
    again = brain.client.post(
        f"/gtm/review-items/{item_id}/reject",
        json={"reviewer": "Bo", "reason": "changed my mind"},
    )
    assert again.status_code == 409
    assert "already approved" in again.json()["detail"]["message"]


def test_source_that_was_never_opened_cannot_be_approved(
    brain: Brain, fake_model: FakeOpenAI, page: str
):
    # The model cites a page but never calls the fetch tool.
    script(fake_model, page, open_page=None)
    run_id = start_run(brain, fake_model)
    run = wait_done(brain, run_id)

    assert run["state"] == "completed", run
    [view] = [v for v in pending(brain) if v["run_id"] == run_id]
    assert any("not opened" in u["note"] for u in view["brief"]["unknowns"]), (
        view["brief"]
    )
    item_id = view["item"]["id"]

    blocked = brain.client.post(
        f"/gtm/review-items/{item_id}/approve", json={"reviewer": "Ana"}
    )
    assert blocked.status_code == 409
    detail = blocked.json()["detail"]
    assert [c["name"] for c in detail["failed_checks"]] == ["claims_cited"]

    # A rejection needs a reason, then it is final too.
    no_reason = brain.client.post(
        f"/gtm/review-items/{item_id}/reject", json={"reviewer": "Ana"}
    )
    assert is_validation_error(no_reason), no_reason.text
    blank_reason = brain.client.post(
        f"/gtm/review-items/{item_id}/reject",
        json={"reviewer": "Ana", "reason": "   "},
    )
    assert is_validation_error(blank_reason), blank_reason.text
    assert blank_reason.status_code != 409
    rejected = brain.client.post(
        f"/gtm/review-items/{item_id}/reject",
        json={"reviewer": "Ana", "reason": "claim has no source"},
    )
    assert rejected.status_code == 200, rejected.text
    assert rejected.json()["status"] == "rejected"
    still = brain.client.post(
        f"/gtm/review-items/{item_id}/approve", json={"reviewer": "Ana"}
    )
    assert still.status_code == 409


def test_claim_citing_a_url_that_redirected_is_kept(
    brain: Brain, fake_model: FakeOpenAI, page: str
):
    # The model opens an old link that redirects, and cites the link it
    # asked for, not the final page.
    old_link = page.replace("/careers", "/jobs")
    script(fake_model, old_link, open_page=old_link)
    run_id = start_run(brain, fake_model)
    run = wait_done(brain, run_id)

    assert run["state"] == "completed", run
    [view] = [v for v in pending(brain) if v["run_id"] == run_id]
    assert [s["url"] for s in view["brief"]["sources"]] == [old_link]
    assert all(c["passed"] for c in view["item"]["checks"]), view["item"]
    approved = brain.client.post(
        f"/gtm/review-items/{view['item']['id']}/approve",
        json={"reviewer": "Ana"},
    )
    assert approved.status_code == 200, approved.text


def test_unknown_playbook_and_bad_input_are_rejected_up_front(
    brain: Brain, fake_model: FakeOpenAI
):
    body = {
        "playbook_id": "nope",
        "inputs": {},
        "contact": {
            "id": "ct1",
            "account_id": "a",
            "name": "S",
            "seniority": "manager",
        },
        "model": {
            "model_platform": "openai-compatible-model",
            "model_type": "m",
        },
    }
    assert (
        brain.client.post("/gtm/playbook-runs", json=body).status_code == 404
    )
    body["playbook_id"] = "account-outreach"
    assert (
        brain.client.post("/gtm/playbook-runs", json=body).status_code == 422
    )
    body["inputs"] = {"company_domain": "x", "persona": "y"}
    body["model"]["model_platform"] = "not-a-platform"
    assert (
        brain.client.post("/gtm/playbook-runs", json=body).status_code == 422
    )


def test_review_queue_survives_a_brain_restart(
    fresh_brain: Brain, fake_model: FakeOpenAI, page: str
):
    script(fake_model, page, open_page=page)
    run_id = start_run(fresh_brain, fake_model)
    assert wait_done(fresh_brain, run_id)["state"] == "completed"

    fresh_brain.restart()

    [view] = [v for v in pending(fresh_brain) if v["run_id"] == run_id]
    assert view["item"]["status"] == "pending"
    run = fresh_brain.client.get(f"/gtm/playbook-runs/{run_id}").json()
    assert run["state"] == "completed"


def test_the_offer_reaches_the_draft_model_call(
    brain: Brain, fake_model: FakeOpenAI, page: str
):
    script(fake_model, page, open_page=page)
    offer = "Ramp coaching for new SDR hires"
    run_id = start_run(
        brain,
        fake_model,
        {
            "company_domain": "ledgerline.example",
            "persona": "RevOps",
            "angle": offer,
        },
    )
    assert wait_done(brain, run_id)["state"] == "completed"
    draft_requests = [
        json.dumps(body) for body in fake_model.requests if no_tools(body)
    ]
    assert draft_requests
    assert any(
        f"Connect the offer, {offer}, to the cited claims" in text
        for text in draft_requests
    )


def test_space_banned_phrase_blocks_approval_and_spaces_stay_apart(
    brain: Brain, fake_model: FakeOpenAI, page: str
):
    saved = brain.client.put(
        "/gtm/spaces/space_e2e_a/settings",
        json={"send_policy": {"banned_phrases": ["hiring six"]}},
    )
    assert saved.status_code == 200, saved.text

    script(fake_model, page, open_page=page)
    in_a = start_run(brain, fake_model, space_id="space_e2e_a")
    assert wait_done(brain, in_a)["state"] == "completed"
    fake_model.reset()  # the first script's replies are used up
    script(fake_model, page, open_page=page)
    in_b = start_run(brain, fake_model, space_id="space_e2e_b")
    assert wait_done(brain, in_b)["state"] == "completed"

    def items(space_id: str) -> list[dict]:
        response = brain.client.get(
            "/gtm/review-items",
            params={"status": "pending", "space_id": space_id},
        )
        assert response.status_code == 200, response.text
        return response.json()

    [view_a] = items("space_e2e_a")
    [view_b] = items("space_e2e_b")
    assert (view_a["run_id"], view_b["run_id"]) == (in_a, in_b)
    banned = next(
        c for c in view_a["item"]["checks"] if c["name"] == "no_banned_phrases"
    )
    assert not banned["passed"]
    refused = brain.client.post(
        f"/gtm/review-items/{view_a['item']['id']}/approve",
        json={"reviewer": "Ana"},
    )
    assert refused.status_code == 409
    approved = brain.client.post(
        f"/gtm/review-items/{view_b['item']['id']}/approve",
        json={"reviewer": "Ana"},
    )
    assert approved.status_code == 200, approved.text
