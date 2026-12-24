# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from pathlib import Path

from app.hands.interface import IHands
from app.utils.data_home import default_workspace_root


class SandboxHands(IHands):
    """Limited capabilities: workspace only, MCP allowed, no browser"""

    def __init__(
        self,
        workspace_root: str = default_workspace_root(),
        allowed_mcps: frozenset[str] | None = None,
    ) -> None:
        self.workspace_root = Path(workspace_root).expanduser()
        # None = allow all MCP (default for debug override); frozenset() = allow none
        self.allowed_mcps = allowed_mcps

    @property
    def mode(self) -> str:
        return "sandbox"

    def can_execute_terminal(self) -> bool:
        return (
            True  # Enabled; toolkit layer validates against command allowlist
        )

    def can_access_filesystem(self, path: str) -> bool:
        try:
            resolved = Path(path).expanduser().resolve()
            workspace = self.workspace_root.resolve()
            resolved.relative_to(workspace)
            return True
        except ValueError:
            return False
        except (OSError, RuntimeError):
            return False

    def can_use_mcp(self, mcp_name: str) -> bool:
        if self.allowed_mcps is None:
            return True  # MCP available in all cases
        if not self.allowed_mcps:
            return False
        return mcp_name in self.allowed_mcps

    def can_use_browser(self) -> bool:
        return False  # No browser hand in limited mode

    def get_working_directory(
        self, session_id: str, tenant_id: str = "default"
    ) -> str:
        return str(self.workspace_root / session_id)

    def get_capability_manifest(self) -> dict[str, str | bool | list[str]]:
        return {
            "mode": self.mode,
            "terminal": self.can_execute_terminal(),
            "browser": False,
            "filesystem": "workspace_only",
            "mcp": "all" if self.allowed_mcps is None else "allowlist",
            "mcp_allowlist": []
            if self.allowed_mcps is None
            else list(self.allowed_mcps),
            "deployment": "override_sandbox",
            "workspace_root": str(self.workspace_root),
        }

    def acquire_resource(
        self, resource_type: str, session_id: str, **kwargs
    ) -> str:
        raise ValueError(
            f"Resource type {resource_type!r} is not available in sandbox mode"
        )

    def release_resource(self, resource_type: str, session_id: str) -> None:
        return None
