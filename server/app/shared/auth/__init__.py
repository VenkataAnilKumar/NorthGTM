# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""
Unified auth layer for v1.

- auth_must: user token, 1 week expiry, blacklist check, type: user claim
- admin_must: admin token, separate claim, blacklist check
- require_owner: IDOR protection utility
"""

from app.shared.auth.user_auth import auth_must, auth_optional, create_access_token, create_refresh_token
from app.shared.auth.admin_auth import admin_must
from app.shared.auth.ownership import require_owner

__all__ = [
    "auth_must",
    "auth_optional",
    "create_access_token",
    "create_refresh_token",
    "admin_must",
    "require_owner",
]
