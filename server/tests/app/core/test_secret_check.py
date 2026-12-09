# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors
import pytest

from app.core.secret_check import MIN_SECRET_LENGTH, weak_secret_reason


@pytest.mark.parametrize("value", [None, "", "   "])
def test_empty_secret_is_weak(value):
    assert weak_secret_reason(value) == "secret_key is empty"


@pytest.mark.parametrize("value", ["postgres", "Change-Me", "put-your-secret-key-here"])
def test_example_values_are_weak(value):
    assert weak_secret_reason(value) == "secret_key is a value from an example file"


def test_short_secret_is_weak():
    reason = weak_secret_reason("a" * (MIN_SECRET_LENGTH - 1))
    assert reason == f"secret_key is shorter than {MIN_SECRET_LENGTH} characters"


def test_generated_secret_is_accepted():
    assert weak_secret_reason("0123456789abcdef" * 4) is None
