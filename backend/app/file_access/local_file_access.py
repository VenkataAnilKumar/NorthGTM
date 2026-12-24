# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from pathlib import Path

from app.file_access.interface import IFileAccess
from app.utils.data_home import default_workspace_root


class LocalFileAccess(IFileAccess):
    """Direct local filesystem access (Desktop/CLI)"""

    def __init__(self, workspace_root: str = default_workspace_root()) -> None:
        self.workspace_root = Path(workspace_root).expanduser()

    def read_file(self, path: str) -> str:
        return Path(path).read_text(encoding="utf-8")

    def read_file_binary(self, path: str) -> bytes:
        return Path(path).read_bytes()

    def write_file(self, path: str, content: str | bytes) -> None:
        p = Path(path)
        p.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(content, str):
            p.write_text(content, encoding="utf-8")
        else:
            p.write_bytes(content)

    def exists(self, path: str) -> bool:
        return Path(path).exists()

    def list_dir(self, path: str) -> list[str]:
        return [p.name for p in Path(path).iterdir()]

    def get_working_directory(self, session_id: str) -> str:
        return str(self.workspace_root / session_id)

    def resolve_path(self, path_or_id: str, session_id: str) -> str:
        if path_or_id.startswith("upload://"):
            return self._resolve_upload_id(path_or_id, session_id)
        return path_or_id

    def _resolve_upload_id(self, path_or_id: str, session_id: str) -> str:
        """Resolve upload://xxx to workspace/{session_id}/uploads/xxx"""
        file_id = path_or_id.removeprefix("upload://")
        return str(self.workspace_root / session_id / "uploads" / file_id)
