# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""
Ownership check utility for IDOR protection.

All resource-access endpoints should verify the authenticated user owns the resource.
"""

from app.shared.exception import NoPermissionException


def require_owner(resource, user_id: int, field: str = "user_id") -> None:
    """
    Raise NoPermissionException if resource does not belong to user.

    :param resource: Model instance with ownership field (e.g. user_id)
    :param user_id: Authenticated user's ID
    :param field: Name of the ownership field (default: user_id)
    :raises NoPermissionException: If resource is None or ownership mismatch
    """
    if resource is None:
        raise NoPermissionException("Resource not found")
    owner_id = getattr(resource, field, None)
    if owner_id is None or owner_id != user_id:
        raise NoPermissionException("Resource not found")
