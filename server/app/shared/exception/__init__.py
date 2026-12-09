# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""v1 exception classes and handler registration."""


class UserException(Exception):
    def __init__(self, code: int, description: str):
        self.code = code
        self.description = description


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


from app.shared.exception.handlers import register_exception_handlers

__all__ = [
    "UserException",
    "TokenException",
    "NoPermissionException",
    "ProgramException",
    "register_exception_handlers",
]
