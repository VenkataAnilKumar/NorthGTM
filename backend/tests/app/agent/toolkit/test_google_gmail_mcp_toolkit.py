# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

import inspect
import re
from unittest.mock import patch

from app.agent.toolkit import google_gmail_mcp_toolkit
from app.agent.toolkit.google_gmail_mcp_toolkit import (
    GMAIL_MCP_PACKAGE,
    GoogleGmailMCPToolkit,
)
from app.permission_policy import account_session

_PACKAGE = "@gongrzhe/server-gmail-autoauth-mcp"


def _launch_args() -> list[str]:
    with patch.object(google_gmail_mcp_toolkit, "MCPToolkit") as mcp_toolkit:
        GoogleGmailMCPToolkit("task-1", credentials_path="/tmp/creds.json")
    config = mcp_toolkit.call_args.kwargs["config_dict"]
    return config["mcpServers"]["gmail"]["args"]


def test_launch_args_pin_an_exact_version():
    args = _launch_args()
    assert GMAIL_MCP_PACKAGE in args
    assert _PACKAGE not in args
    assert re.fullmatch(
        re.escape(_PACKAGE) + r"@\d+\.\d+\.\d+", GMAIL_MCP_PACKAGE
    )


def test_send_gate_was_checked_against_the_pinned_version():
    # SEND_CAPABLE_TOOL_NAMES lists Gmail's send tools by exact name, checked
    # against one version of the server; the pin must be that version.
    version = GMAIL_MCP_PACKAGE.rsplit("@", 1)[1]
    assert f"{_PACKAGE} {version}" in inspect.getsource(account_session)
