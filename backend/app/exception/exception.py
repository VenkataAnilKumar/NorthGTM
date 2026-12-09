# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors


class UserException(Exception):
    def __init__(
        self,
        code: int,
        description: str,
        *,
        error_code: str | None = None,
    ):
        self.code = code
        self.description = description
        self.error_code = error_code


class TokenException(Exception):
    def __init__(self, code: int, text: str):
        self.code = code
        self.text = text


class NoPermissionException(Exception):
    def __init__(self, text: str):
        self.text = text


class ProgramException(Exception):
    def __init__(self, text: str):
        self.text = text


class PathEscapesBaseError(ValueError):
    """Raised when a path resolves outside its allowed base directory."""
