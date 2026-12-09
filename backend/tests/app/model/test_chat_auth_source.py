# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

import pytest
from pydantic import ValidationError

from app.model.chat import Chat


def test_chat_defaults_auth_source_to_none(sample_chat_data):
    """Legacy api_key path: no marker, no behavior change."""
    chat = Chat(**sample_chat_data)
    assert chat.auth_source is None


def test_chat_accepts_codex_subscription_marker(sample_chat_data):
    chat = Chat(**{**sample_chat_data, "auth_source": "codex_subscription"})
    assert chat.auth_source == "codex_subscription"


def test_chat_rejects_unknown_auth_source(sample_chat_data):
    with pytest.raises(ValidationError):
        Chat(**{**sample_chat_data, "auth_source": "bogus_source"})
