# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""OAuth domain models - re-exports v1 schemas."""

from app.domains.oauth.schema.schemas import (
    OAuthAuthorizeReq,
    OAuthTokenReq,
    OAuthResult,
)

__all__ = [
    "OAuthAuthorizeReq",
    "OAuthTokenReq",
    "OAuthResult",
]
