# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors
"""Pytest configuration and shared fixtures for NorthGTM backend tests."""

import os
import sys
from pathlib import Path

import pytest

# Add server directory to Python path so imports work correctly
server_dir = Path(__file__).parent.parent
sys.path.insert(0, str(server_dir))

# The app reads these when it's imported. Set here, they also win over
# server/.env, so tests never point at a developer's database. Nothing listens
# on port 1: a test that connects fails instead of passing on one machine.
os.environ["database_url"] = "postgresql://test:test@127.0.0.1:1/test"
os.environ["redis_url"] = "redis://127.0.0.1:1/0"
os.environ["celery_broker_url"] = "redis://127.0.0.1:1/0"
os.environ["celery_result_url"] = "redis://127.0.0.1:1/0"
os.environ["secret_key"] = "test-secret-key-of-32-characters!"


@pytest.fixture(scope="session")
def server_root() -> Path:
    """Return the path to the server root directory."""
    return server_dir
