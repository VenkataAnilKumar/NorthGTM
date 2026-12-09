# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest

from app.agent.toolkit.screenshot_toolkit import ScreenshotToolkit


def test_image_review_preserves_unbounded_parent_step_timeout():
    toolkit = object.__new__(ScreenshotToolkit)
    toolkit._agent = SimpleNamespace(
        model_backend=MagicMock(),
        step_timeout=None,
    )
    response = SimpleNamespace(
        msg=SimpleNamespace(content="image reviewed"),
        msgs=[],
    )

    with (
        patch(
            "app.agent.toolkit.screenshot_toolkit.os.path.exists",
            return_value=True,
        ),
        patch("app.agent.toolkit.screenshot_toolkit.Image.open"),
        patch(
            "app.agent.toolkit.screenshot_toolkit.BaseMessage.make_user_message"
        ),
        patch("app.agent.toolkit.screenshot_toolkit.ChatAgent") as chat_agent,
    ):
        chat_agent.return_value.step.return_value = response
        assert toolkit.read_image("/tmp/preview.png") == "image reviewed"

    assert chat_agent.call_args.kwargs["step_timeout"] is None


def test_missing_image_is_not_reported_as_a_screenshot(tmp_path):
    toolkit = object.__new__(ScreenshotToolkit)
    toolkit._agent = SimpleNamespace(model_backend=MagicMock())

    with pytest.raises(RuntimeError) as error:
        toolkit.read_image(str(tmp_path / "pasted.png"))

    assert str(error.value).startswith("Error reading image: Image file")
    assert "screenshot" not in str(error.value).lower()
