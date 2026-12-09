# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from abc import ABC, abstractmethod
from typing import Any


class IAuthProvider(ABC):
    """
    Auth provider interface.

    This round only provides a no-op local implementation (NoneAuth).
    Future modes (API key / JWT / tenant-aware auth) can implement this
    interface without changing router/middleware call sites.
    """

    @abstractmethod
    async def authenticate(self, scope: dict[str, Any]) -> dict[str, str]:
        """
        Authenticate request context.

        Returns:
            {"user_id": "<id>", "tenant_id": "<id>"}
        """
        ...


class NoneAuth(IAuthProvider):
    """
    Local deployment default auth provider.
    Trusts inbound requests and emits a fixed local identity.
    """

    async def authenticate(self, scope: dict[str, Any]) -> dict[str, str]:
        _ = scope
        return {"user_id": "local", "tenant_id": "default"}
