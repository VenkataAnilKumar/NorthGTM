# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Slack webhook signatures and URL verification."""

import asyncio
import hashlib
import hmac
import json
import time
from types import SimpleNamespace

import pytest

from app.domains.trigger.service.app_handler_service import SlackAppHandler

SECRET = "test-signing-secret"
EVENT = json.dumps({"type": "event_callback", "event": {"text": "héllo"}}).encode()


def _sign(body: bytes, timestamp: str, secret: str = SECRET) -> str:
    digest = hmac.new(secret.encode(), b"v0:" + timestamp.encode() + b":" + body, hashlib.sha256)
    return f"v0={digest.hexdigest()}"


def _headers(body: bytes, timestamp: str | None = None, secret: str = SECRET) -> dict[str, str]:
    timestamp = timestamp or str(int(time.time()))
    return {
        "x-slack-request-timestamp": timestamp,
        "x-slack-signature": _sign(body, timestamp, secret),
    }


@pytest.fixture(autouse=True)
def _no_env_secret(monkeypatch):
    monkeypatch.delenv("SLACK_SIGNING_SECRET", raising=False)


def _authenticate(body: bytes, headers: dict[str, str], secret: str | None = SECRET):
    handler = SlackAppHandler()

    async def credentials(session, user_id):
        return {"SLACK_SIGNING_SECRET": secret} if secret else {}

    handler.get_credentials = credentials
    trigger = SimpleNamespace(id=1, user_id="1")
    return asyncio.run(handler.authenticate(SimpleNamespace(headers=headers), body, trigger, None))


def test_signed_request_is_accepted():
    result = _authenticate(EVENT, _headers(EVENT))
    assert result.success and result.data is None


def test_header_names_ignore_case():
    headers = {name.title(): value for name, value in _headers(EVENT).items()}
    assert _authenticate(EVENT, headers).success


def test_secret_can_come_from_the_environment(monkeypatch):
    monkeypatch.setenv("SLACK_SIGNING_SECRET", SECRET)
    assert _authenticate(EVENT, _headers(EVENT), secret=None).success


@pytest.mark.parametrize(
    ("body", "headers", "secret"),
    [
        pytest.param(EVENT, _headers(EVENT, secret="other"), SECRET, id="wrong secret"),
        pytest.param(EVENT + b" ", _headers(EVENT), SECRET, id="changed body"),
        pytest.param(EVENT, _headers(EVENT, str(int(time.time()) - 3600)), SECRET, id="an hour old"),
        pytest.param(EVENT, _headers(EVENT, "soon"), SECRET, id="timestamp not a number"),
        pytest.param(b"\xff", _headers(b"\xff"), SECRET, id="body not UTF-8"),
        pytest.param(EVENT, {**_headers(EVENT), "x-slack-signature": "v0=é"}, SECRET, id="signature not ASCII"),
        pytest.param(EVENT, {}, SECRET, id="no headers"),
        pytest.param(EVENT, _headers(EVENT), None, id="no secret saved"),
    ],
)
def test_bad_request_is_refused(body, headers, secret):
    result = _authenticate(body, headers, secret)
    assert not result.success
    assert result.reason == "invalid_signature"


def test_url_verification_returns_the_challenge_unsigned():
    body = json.dumps({"type": "url_verification", "challenge": "abc"}).encode()
    result = _authenticate(body, {}, secret=None)
    assert result.success and result.data == {"challenge": "abc"}


@pytest.mark.parametrize("body", [b"[]", b"not json"])
def test_body_that_is_not_an_event_object_still_needs_a_signature(body):
    assert not _authenticate(body, {}).success
