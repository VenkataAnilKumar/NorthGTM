# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from uvicorn.protocols.websockets.auto import AutoWebSocketsProtocol


def test_uvicorn_has_a_websocket_library():
    """Without one, uvicorn answers WebSocket upgrades as plain HTTP; TestClient doesn't notice."""
    assert AutoWebSocketsProtocol is not None
