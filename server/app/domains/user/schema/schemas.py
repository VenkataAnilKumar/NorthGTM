# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""v1 UserAuthService and KeyService request/response schemas."""

from pydantic import BaseModel


# UserAuthService DTOs
class LoginReq(BaseModel):
    email: str
    password: str


class RefreshTokenReq(BaseModel):
    refresh_token: str


class LogoutReq(BaseModel):
    token: str


class AuthResult(BaseModel):
    success: bool
    access_token: str | None = None
    refresh_token: str | None = None
    email: str | None = None
    error_code: str | None = None


# KeyService DTOs
class GetKeyReq(BaseModel):
    user_id: int


class KeyResult(BaseModel):
    success: bool
    key_value: str | None = None
    warning_code: str | None = None
    warning_text: str | None = None
    error_code: str | None = None
