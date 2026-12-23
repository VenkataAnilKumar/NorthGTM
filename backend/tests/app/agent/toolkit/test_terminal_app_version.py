# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

import json
from pathlib import Path

from app.agent.toolkit.terminal_toolkit import APP_VERSION


def test_version_matches_the_desktop_app():
    package = Path(__file__).parents[5] / "package.json"
    assert APP_VERSION == json.loads(package.read_text())["version"]
