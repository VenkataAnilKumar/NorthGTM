# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

import os

from app.utils.data_home import data_home


def bun():
    return str(data_home() / ".northgtm" / "bin" / "bun")


def uv():
    return os.path.expanduser("~/.local/bin/uv")
