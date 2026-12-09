# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""v1 OAuth request/response schemas."""

from pydantic import BaseModel


class OAuthAuthorizeReq(BaseModel):
    provider: str
    redirect_uri: str | None = None
    state: str | None = None


class OAuthTokenReq(BaseModel):
    provider: str
    code: str
    redirect_uri: str | None = None


class OAuthResult(BaseModel):
    success: bool
    authorize_url: str | None = None
    token_data: dict | None = None
    error_code: str | None = None
