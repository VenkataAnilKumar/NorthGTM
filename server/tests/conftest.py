# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors
"""Pytest configuration and shared fixtures for NorthGTM backend tests."""

import sys
from pathlib import Path

import pytest

# Add server directory to Python path so imports work correctly
server_dir = Path(__file__).parent.parent
sys.path.insert(0, str(server_dir))


@pytest.fixture(scope="session")
def server_root() -> Path:
    """Return the path to the server root directory."""
    return server_dir
