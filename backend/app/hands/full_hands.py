# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from pathlib import Path

from app.hands.interface import IHands
from app.utils.data_home import default_workspace_root


class FullHands(IHands):
    """Full capabilities: terminal, filesystem, browser, MCP all available"""

    def __init__(self, workspace_root: str = default_workspace_root()) -> None:
        self.workspace_root = Path(workspace_root).expanduser()

    @property
    def mode(self) -> str:
        return "full"

    def can_execute_terminal(self) -> bool:
        return True

    def can_access_filesystem(self, path: str) -> bool:
        # Allow ~/ and workspace
        try:
            resolved = Path(path).expanduser().resolve()
            home = Path.home()
            workspace = self.workspace_root.resolve()
            try:
                resolved.relative_to(home)
                return True
            except ValueError:
                pass
            try:
                resolved.relative_to(workspace)
                return True
            except ValueError:
                return False
        except (OSError, RuntimeError):
            return False

    def can_use_mcp(self, mcp_name: str) -> bool:
        return True

    def can_use_browser(self) -> bool:
        return True

    def get_working_directory(
        self, session_id: str, tenant_id: str = "default"
    ) -> str:
        return str(self.workspace_root / session_id)

    def get_capability_manifest(self) -> dict[str, str | bool | list[str]]:
        return {
            "mode": self.mode,
            "terminal": True,
            "browser": True,
            "filesystem": "full",
            "mcp": "all",
            "mcp_allowlist": [],
            "deployment": "override_full",
            "workspace_root": str(self.workspace_root),
        }

    def acquire_resource(
        self, resource_type: str, session_id: str, **kwargs
    ) -> str:
        if resource_type == "browser":
            port = kwargs.get("port", 9222)
            return f"http://localhost:{port}"
        raise ValueError(f"Unknown resource type: {resource_type}")

    def release_resource(self, resource_type: str, session_id: str) -> None:
        return None
