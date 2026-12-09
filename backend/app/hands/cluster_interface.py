# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from abc import ABC, abstractmethod
from typing import Any


class IHandsCluster(ABC):
    """Remote Hands worker cluster interface placeholder."""

    @abstractmethod
    async def acquire(
        self,
        resource_type: str,
        session_id: str,
        tenant_id: str = "default",
        **kwargs,
    ) -> dict[str, Any]:
        """Acquire a worker resource and return its endpoint metadata."""
        ...

    @abstractmethod
    async def release(self, session_id: str) -> None:
        """Release the worker resource bound to the session."""
        ...

    @abstractmethod
    async def health(self) -> dict[str, Any]:
        """Return cluster health and pool availability."""
        ...
