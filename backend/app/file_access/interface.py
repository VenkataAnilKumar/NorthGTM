# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from abc import ABC, abstractmethod


class IFileAccess(ABC):
    """File access abstraction, implementation selected by client type"""

    @abstractmethod
    def read_file(self, path: str) -> str:
        """Read file content, return text"""
        pass

    @abstractmethod
    def read_file_binary(self, path: str) -> bytes:
        """Read file as binary"""
        pass

    @abstractmethod
    def write_file(self, path: str, content: str | bytes) -> None:
        """Write file"""
        pass

    @abstractmethod
    def exists(self, path: str) -> bool:
        """Check if path exists"""
        pass

    @abstractmethod
    def list_dir(self, path: str) -> list[str]:
        """List directory contents"""
        pass

    @abstractmethod
    def get_working_directory(self, session_id: str) -> str:
        """Return session working directory absolute path"""
        pass

    @abstractmethod
    def resolve_path(self, path_or_id: str, session_id: str) -> str:
        """Resolve path or file_id to actual path"""
        pass
