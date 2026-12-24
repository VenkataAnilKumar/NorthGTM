# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

import os
from pathlib import Path

from app.utils.data_home import data_home


def bun():
    installed = os.environ.get("NORTHGTM_TOOLS_BIN")
    folder = installed or data_home() / ".northgtm" / "bin"
    return str(Path(folder) / "bun")


def uv():
    return os.path.expanduser("~/.local/bin/uv")
