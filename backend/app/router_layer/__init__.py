# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Message Router layer: Channel/Session binding, Hands selection."""

from app.router_layer.hands_resolver import (
    get_environment_hands,
    get_hands_for_channel,
    init_environment_hands,
)
from app.router_layer.interface import (
    InboundMessage,
    IRouter,
    OutboundMessage,
)
from app.router_layer.message_router import DefaultMessageRouter
from app.router_layer.middleware import ChannelSessionMiddleware

__all__ = [
    "ChannelSessionMiddleware",
    "DefaultMessageRouter",
    "get_environment_hands",
    "get_hands_for_channel",
    "InboundMessage",
    "init_environment_hands",
    "IRouter",
    "OutboundMessage",
]
