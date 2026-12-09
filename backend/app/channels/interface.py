# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from abc import ABC, abstractmethod


class IChannelAdapter(ABC):
    """
    Channel Adapter interface.

    This round defines the extension contract only.
    Concrete adapters (Slack/WhatsApp/etc.) are out of scope.
    """

    @abstractmethod
    async def start(self) -> None:
        """Start channel listener."""
        ...

    @abstractmethod
    async def stop(self) -> None:
        """Stop channel listener."""
        ...

    @abstractmethod
    async def send_message(self, session_id: str, content: str) -> None:
        """Push outbound message to a channel session."""
        ...

    @abstractmethod
    def get_channel_type(self) -> str:
        """Channel identifier (e.g. 'slack', 'telegram')."""
        ...
