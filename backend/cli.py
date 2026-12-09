# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from app.command import cli
from app.component.environment import auto_import

auto_import("app.command")

if __name__ == "__main__":
    cli()
