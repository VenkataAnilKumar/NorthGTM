# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""Editing a pending item through the real Brain (Phase 4.5, ADR 0006):
save, the checks run again, stale revisions are refused, discard, a policy
change rechecks the edit, and approval and export use the edited version.

The model is scripted; the research page is a local HTTP server."""

from __future__ import annotations

import json

from .brain import Brain
from .fake_openai import FakeOpenAI, call, has_tool, no_tools, say
from .test_gtm_playbooks import (  # noqa: F401
    BATTLECARD,
    brief_for,
    page,
    start,
)
from .test_gtm_review import pending, script, start_run, wait_done

SPACE = "space_e2e_edit"
OFFER = "Ramp coaching for new SDR hires."


def battlecard_item(brain: Brain, fake: FakeOpenAI, page_url: str) -> dict:
    saved = brain.client.put(
        f"/gtm/spaces/{SPACE}/settings", json={"offer": OFFER}
    )
    assert saved.status_code == 200, saved.text
    fake.when(
        has_tool("fetch_url"),
        [
            call("fetch_url", url=page_url),
            say(brief_for(page_url, "ledgerline")),
        ],
    )
    fake.when(no_tools, [say(json.dumps(BATTLECARD))])
    response = start(
        brain,
        fake,
        "competitive-battlecard",
        {"competitor_domain": "ledgerline"},
        space_id=SPACE,
    )
    assert response.status_code == 202, response.text
    run = wait_done(brain, response.json()["id"])
    assert run["state"] == "completed", run
    [view] = [v for v in pending(brain) if v["run_id"] == run["id"]]
    return view


EDIT = {
    "overview": ["c1"],
    "products_and_pricing": [],
    "who_they_sell_to": [],
    "positioning": [
        {
            "text": "Their new SDRs need ramping; we do it in two weeks.",
            "claim_ids": ["c1"],
            "offer_quote": "Ramp coaching",
        }
    ],
    "objections": [],
}


def edit(brain: Brain, item_id: str, revision: int, card: dict):
    return brain.client.put(
        f"/gtm/review-items/{item_id}/edit",
        json={
            "editor": "Dana",
            "revision": revision,
            "output": {"battlecard": card},
        },
    )


def test_an_edited_battlecard_is_checked_approved_and_exported(
    brain: Brain,
    fake_model: FakeOpenAI,
    page: str,  # noqa: F811
):
    view = battlecard_item(brain, fake_model, page)
    item_id = view["item"]["id"]
    assert view["original"] is None and view["item"]["revision"] == 0

    saved = edit(brain, item_id, 0, EDIT)
    assert saved.status_code == 200, saved.text
    body = saved.json()
    assert body["item"]["revision"] == 1
    assert body["edited_by"] == "Dana"
    assert body["battlecard"]["positioning"][0]["text"].startswith("Their new")
    assert body["original"]["battlecard"]["positioning"][0]["text"].startswith(
        "They are hiring"
    )

    # A second save from the page loaded before the first is refused.
    stale = edit(brain, item_id, 0, EDIT)
    assert stale.status_code == 409, stale.text
    assert "changed after you opened it" in stale.text

    # An empty field names itself.
    empty = {**EDIT, "positioning": [{**EDIT["positioning"][0], "text": "  "}]}
    refused = edit(brain, item_id, 1, empty)
    assert refused.status_code == 422, refused.text
    assert refused.json()["detail"]["field"] == "positioning.0.text"

    # A claim can't be added to a fact section.
    added = edit(brain, item_id, 1, {**EDIT, "who_they_sell_to": ["c1"]})
    assert added.status_code == 422, added.text

    # A policy change rechecks the edit, not the original.
    banned = brain.client.put(
        f"/gtm/spaces/{SPACE}/settings",
        json={
            "offer": OFFER,
            "send_policy": {"banned_phrases": ["two weeks"]},
        },
    )
    assert banned.status_code == 200, banned.text
    [now] = [v for v in pending(brain) if v["item"]["id"] == item_id]
    assert not all(c["passed"] for c in now["item"]["checks"])
    cleared = brain.client.put(
        f"/gtm/spaces/{SPACE}/settings", json={"offer": OFFER}
    )
    assert cleared.status_code == 200, cleared.text

    # Approving against the revision before the edit is refused.
    old = brain.client.post(
        f"/gtm/review-items/{item_id}/approve",
        json={"reviewer": "Ana", "revision": 0},
    )
    assert old.status_code == 409, old.text
    approved = brain.client.post(
        f"/gtm/review-items/{item_id}/approve",
        json={"reviewer": "Ana", "revision": 1},
    )
    assert approved.status_code == 200, approved.text

    # A decided item can't be edited.
    late = edit(brain, item_id, 1, EDIT)
    assert late.status_code == 409, late.text

    text = brain.client.get(
        f"/gtm/review-items/{item_id}/export", params={"format": "md"}
    ).text
    assert "Their new SDRs need ramping" in text
    assert "They are hiring" not in text
    assert "Edited by Dana on" in text


def test_discard_returns_to_the_original(
    brain: Brain,
    fake_model: FakeOpenAI,
    page: str,  # noqa: F811
):
    view = battlecard_item(brain, fake_model, page)
    item_id = view["item"]["id"]
    assert edit(brain, item_id, 0, EDIT).status_code == 200
    discarded = brain.client.post(
        f"/gtm/review-items/{item_id}/edit/discard",
        json={"editor": "Dana", "revision": 1},
    )
    assert discarded.status_code == 200, discarded.text
    body = discarded.json()
    assert body["original"] is None and body["edited_by"] is None
    assert body["item"]["revision"] == 2
    assert body["battlecard"]["positioning"][0]["text"].startswith(
        "They are hiring"
    )
    again = brain.client.post(
        f"/gtm/review-items/{item_id}/edit/discard",
        json={"editor": "Dana", "revision": 2},
    )
    assert again.status_code == 409, again.text


def test_an_edit_must_name_one_kind(
    brain: Brain,
    fake_model: FakeOpenAI,
    page: str,  # noqa: F811
):
    view = battlecard_item(brain, fake_model, page)
    response = brain.client.put(
        f"/gtm/review-items/{view['item']['id']}/edit",
        json={"editor": "Dana", "revision": 0, "output": {}},
    )
    assert response.status_code in (200, 422), response.text
    assert "exactly one" in response.text
    wrong = brain.client.put(
        f"/gtm/review-items/{view['item']['id']}/edit",
        json={
            "editor": "Dana",
            "revision": 0,
            "output": {"draft": {"subject": "S", "body": "B"}},
        },
    )
    assert wrong.status_code == 422, wrong.text
    assert "battlecard" in wrong.text


def test_a_draft_edit_reruns_the_draft_checks(
    brain: Brain,
    fake_model: FakeOpenAI,
    page: str,  # noqa: F811
):
    script(fake_model, page, open_page=page)
    run_id = start_run(brain, fake_model)
    assert wait_done(brain, run_id)["state"] == "completed"
    [view] = [v for v in pending(brain) if v["run_id"] == run_id]
    item_id = view["item"]["id"]
    saved = brain.client.put(
        f"/gtm/review-items/{item_id}/edit",
        json={
            "editor": "Dana",
            "revision": 0,
            "output": {
                "draft": {"subject": "Hi", "body": "A note.", "claim_ids": []}
            },
        },
    )
    assert saved.status_code == 200, saved.text
    failed = [
        c["name"] for c in saved.json()["item"]["checks"] if not c["passed"]
    ]
    assert failed == ["claims_cited"]
    # The run page reads the run with its edit beside the original.
    run = brain.client.get(f"/gtm/playbook-runs/{run_id}").json()
    assert run["result"]["edit"]["draft"]["body"] == "A note."
    assert run["result"]["draft"]["body"].startswith("Saw you")
