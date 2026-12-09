# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

import pytest

from app.agent.toolkit.note_taking_toolkit import NoteTakingToolkit


@pytest.mark.unit
def test_working_directory_required():
    """Test that working_directory is required and raises
    ValueError if not provided.
    """
    with pytest.raises(ValueError) as exc_info:
        NoteTakingToolkit(api_task_id="test_task_123")

    assert "working_directory is required" in str(exc_info.value)
