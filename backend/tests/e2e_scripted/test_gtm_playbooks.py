# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""The Phase 4 playbooks through the real Brain: an outbound sequence, a
competitive battlecard and a launch kit, each from start to an approved
review item, with the battlecard and launch kit downloaded as files.

The model is scripted; the research page is a local HTTP server."""

from __future__ import annotations

import io
import json
import threading
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlsplit

import pytest
from pptx import Presentation

from .brain import Brain
from .fake_openai import FakeOpenAI, call, has_tool, no_tools, say
from .test_gtm_review import brief, is_validation_error, pending, wait_done


@pytest.fixture(scope="module")
def page() -> Iterator[str]:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(
                b"<h1>Careers</h1><p>We have 6 open SDR roles</p>"
            )

        def log_message(self, *args):
            pass

    httpd = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_port}/careers"
    httpd.shutdown()


MODEL = {
    "model_platform": "openai-compatible-model",
    "model_type": "scripted-model",
    "api_key": "sk-scripted",
}


def start(
    brain: Brain, fake: FakeOpenAI, playbook: str, inputs: dict, **extra
):
    return brain.client.post(
        "/gtm/playbook-runs",
        json={
            "playbook_id": playbook,
            "inputs": inputs,
            "model": {**MODEL, "api_url": fake.base_url},
            **extra,
        },
    )


def brief_for(url: str, account_id: str) -> str:
    data = json.loads(brief(url))
    data["account_id"] = account_id
    return json.dumps(data)


def approve(brain: Brain, run_id: str) -> dict:
    [view] = [v for v in pending(brain) if v["run_id"] == run_id]
    response = brain.client.post(
        f"/gtm/review-items/{view['item']['id']}/approve",
        json={"revision": 0, "reviewer": "Ana Reviewer"},
    )
    assert response.status_code == 200, response.text
    return view


CONTACT = {
    "id": "ct1",
    "account_id": "ledgerline",
    "name": "Sam",
    "seniority": "manager",
}


def test_a_sequence_run_queues_one_item_with_three_emails(
    brain: Brain, fake_model: FakeOpenAI, page: str
):
    fake_model.when(
        has_tool("fetch_url"),
        [call("fetch_url", url=page), say(brief_for(page, "ledgerline"))],
    )
    email = {
        "subject": "Hi",
        "body": "Saw 6 SDR roles open.",
        "claim_ids": ["c1"],
    }
    fake_model.when(no_tools, [say(json.dumps({"emails": [email] * 3}))])
    response = start(
        brain,
        fake_model,
        "outbound-sequence",
        {"company_domain": "ledgerline.example", "persona": "RevOps"},
        contact=CONTACT,
    )
    assert response.status_code == 202, response.text
    run = wait_done(brain, response.json()["id"])
    assert run["state"] == "completed", run
    [view] = [v for v in pending(brain) if v["run_id"] == run["id"]]
    assert [e["day"] for e in view["sequence"]["emails"]] == [1, 4, 8]
    # Emails 2 and 3 repeat the only claim, so they add none.
    failed = [
        (c["name"], c["part"])
        for c in view["item"]["checks"]
        if not c["passed"]
    ]
    assert failed == [("adds_a_claim", "day_4"), ("adds_a_claim", "day_8")]
    # Sequences go to Accounts like drafts; the run filter finds them.
    runs = brain.client.get(
        "/gtm/playbook-runs", params={"playbook_id": "outbound-sequence"}
    ).json()
    assert [r["id"] for r in runs] == [run["id"]]


def test_a_sequence_needs_a_contact(brain: Brain, fake_model: FakeOpenAI):
    response = start(
        brain,
        fake_model,
        "outbound-sequence",
        {"company_domain": "ledgerline.example", "persona": "RevOps"},
    )
    assert is_validation_error(response) or response.status_code == 422, (
        response.text
    )
    assert "needs a contact" in response.text


BATTLECARD = {
    "overview": ["c1"],
    "products_and_pricing": [],
    "who_they_sell_to": [],
    "positioning": [
        {
            "text": "They are hiring SDRs; we ramp them in two weeks.",
            "claim_ids": ["c1"],
            "offer_quote": "ramp coaching for new SDR hires",
        }
    ],
    "objections": [],
}


def test_a_battlecard_uses_the_space_offer_and_downloads_as_markdown(
    brain: Brain, fake_model: FakeOpenAI, page: str
):
    saved = brain.client.put(
        "/gtm/spaces/space_e2e_bc/settings",
        json={"offer": "Ramp coaching for new SDR hires."},
    )
    assert saved.status_code == 200, saved.text
    fake_model.when(
        has_tool("fetch_url"),
        [call("fetch_url", url=page), say(brief_for(page, "ledgerline"))],
    )
    fake_model.when(no_tools, [say(json.dumps(BATTLECARD))])
    response = start(
        brain,
        fake_model,
        "competitive-battlecard",
        {"competitor_domain": "ledgerline"},
        space_id="space_e2e_bc",
    )
    assert response.status_code == 202, response.text
    run = wait_done(brain, response.json()["id"])
    assert run["state"] == "completed", run
    assert (
        run["result"]["battlecard"]["offer"]
        == "Ramp coaching for new SDR hires."
    )
    # A battlecard is not an account.
    accounts = brain.client.get(
        "/gtm/accounts", params={"space_id": "space_e2e_bc"}
    )
    assert all(a["domain"] != "ledgerline" for a in accounts.json())

    view = approve(brain, run["id"])
    assert view["item"]["action"] == "use_content"
    assert all(c["passed"] for c in view["item"]["checks"])
    item_id = view["item"]["id"]
    download = brain.client.get(
        f"/gtm/review-items/{item_id}/export", params={"format": "md"}
    )
    assert download.status_code == 200, download.text
    assert download.headers["content-disposition"].startswith(
        'attachment; filename="battlecard-ledgerline-'
    )
    text = download.text
    assert text.startswith("# Battlecard: ledgerline")
    assert "Approved by Ana Reviewer" in text
    assert "> ramp coaching for new SDR hires" in text
    assert f"(<{page}>)" in text
    # No deck for a battlecard.
    wrong = brain.client.get(
        f"/gtm/review-items/{item_id}/export", params={"format": "pptx"}
    )
    assert wrong.status_code == 409


def test_a_launch_kit_opens_the_launch_page_first_and_downloads_slides(
    brain: Brain, fake_model: FakeOpenAI, page: str
):
    host = urlsplit(page).hostname
    fake_model.when(
        has_tool("fetch_url"),
        [call("fetch_url", url=page), say(brief_for(page, host))],
    )
    bullet = {"text": "6 open SDR roles", "claim_ids": ["c1"]}
    fake_model.when(
        no_tools,
        [
            say(
                json.dumps(
                    {
                        "subject": "Launch",
                        "body": "6 SDR roles.",
                        "claim_ids": ["c1"],
                    }
                )
            ),
            say(json.dumps({"title": "Launch", "paragraphs": [bullet]})),
            say(
                json.dumps(
                    {
                        "slides": [
                            {"title": f"Slide {n}", "bullets": [bullet]}
                            for n in range(5)
                        ]
                    }
                )
            ),
        ],
    )
    response = start(brain, fake_model, "launch-kit", {"launch_url": page})
    assert response.status_code == 202, response.text
    run = wait_done(brain, response.json()["id"])
    assert run["state"] == "completed", run
    assert any(
        "The launch page, already opened for you" in json.dumps(body)
        for body in fake_model.requests
    )

    view = [v for v in pending(brain) if v["run_id"] == run["id"]][0]
    pending_download = brain.client.get(
        f"/gtm/review-items/{view['item']['id']}/export",
        params={"format": "pptx"},
    )
    assert pending_download.status_code == 409
    approve(brain, run["id"])
    download = brain.client.get(
        f"/gtm/review-items/{view['item']['id']}/export",
        params={"format": "pptx"},
    )
    assert download.status_code == 200, download.text
    deck = Presentation(io.BytesIO(download.content))
    titles = [slide.shapes.title.text for slide in deck.slides]
    assert titles == [f"Slide {n}" for n in range(5)] + ["Sources"]
    assert page in deck.slides[-1].placeholders[1].text_frame.text


DEALS_HEADER = "Record ID,Deal Name,Deal Stage,Amount,Close Date,Pipeline"
DEALS_MAPPING = {
    "deal_id": "Record ID",
    "name": "Deal Name",
    "stage": "Deal Stage",
    "amount": "Amount",
    "close_date": "Close Date",
    "pipeline": "Pipeline",
}


def load_deals(brain: Brain, space: str, rows: list[str], name: str) -> dict:
    response = brain.client.post(
        f"/gtm/spaces/{space}/deal-exports/csv",
        json={
            "text": "\n".join([DEALS_HEADER, *rows]),
            "file_name": name,
            "loaded_by": "Ana",
            "mapping": DEALS_MAPPING,
        },
    )
    assert response.status_code == 200, response.text
    return response.json()["export"]


def test_a_pipeline_digest_is_written_by_the_analyst_and_downloads(
    brain: Brain, fake_model: FakeOpenAI
):
    space = "space_e2e_digest"
    load_deals(
        brain,
        space,
        ["1,Acme,Proposal,1000,2027-02-01,Sales", "2,Beta,Proposal,500,,"],
        "week-1.csv",
    )
    export = load_deals(
        brain,
        space,
        ["1,Acme,Won,1000,2027-02-01,Sales", "2,Beta,Proposal,500,,"],
        "week-2.csv",
    )
    stages = brain.client.get(f"/gtm/spaces/{space}/deal-stages").json()
    marked = brain.client.put(
        f"/gtm/spaces/{space}/deal-stages",
        json={
            "revision": stages["revision"],
            "stages": [{"pipeline": "Sales", "stage": "Won", "mark": "won"}],
        },
    )
    assert marked.status_code == 200, marked.text
    summary = "Acme was won for 1000; Beta, worth 500, is still open."
    fake_model.when(no_tools, [say(json.dumps({"summary": summary}))])
    response = start(
        brain,
        fake_model,
        "pipeline-digest",
        {"export": export["id"]},
        space_id=space,
    )
    assert response.status_code == 202, response.text
    run = wait_done(brain, response.json()["id"])
    assert run["state"] == "completed", run
    assert run["result"]["digest"]["summary"] == summary
    view = approve(brain, run["id"])
    assert view["item"]["action"] == "use_content"
    assert all(c["passed"] for c in view["item"]["checks"])
    download = brain.client.get(
        f"/gtm/review-items/{view['item']['id']}/export",
        params={"format": "md"},
    )
    assert download.status_code == 200, download.text
    assert summary in download.text
    assert "Acme" in download.text
