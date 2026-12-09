# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from unittest.mock import MagicMock, patch

import pytest

from app.agent.factory import task_summary_agent
from app.model.chat import Chat

pytestmark = pytest.mark.unit


def test_task_summary_agent_creation(sample_chat_data):
    """Test task_summary_agent creates specialized agent."""
    options = Chat(**sample_chat_data)

    # Setup task lock in the registry before calling agent function
    from app.run_runtime.task_lock import task_locks

    mock_task_lock = MagicMock()
    task_locks[options.task_id] = mock_task_lock

    _mod = "app.agent.factory.task_summary"
    with (
        patch(f"{_mod}.agent_model") as mock_agent_model,
        patch("asyncio.create_task"),
    ):
        mock_agent = MagicMock()
        mock_agent_model.return_value = mock_agent

        result = task_summary_agent(options)

        assert result is mock_agent
        mock_agent_model.assert_called_once()

        # Check that it was called with task summary prompt
        call_args = mock_agent_model.call_args
        assert "task_summary_agent" in call_args[0][0]  # agent_name
        assert "task assistant" in call_args[0][1].lower()  # system_prompt
