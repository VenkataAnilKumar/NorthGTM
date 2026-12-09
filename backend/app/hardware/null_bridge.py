# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from typing import Any

from app.hardware.interface import IHardwareBridge


class NullHardwareBridge(IHardwareBridge):
    """Null implementation when no hardware. All methods return empty or no-op"""

    def get_cdp_browsers(self) -> list[dict]:
        return []

    def add_cdp_browser(self, browser_id: str, **kwargs: Any) -> dict:
        raise NotImplementedError("CDP not available in this environment")

    def remove_cdp_browser(self, browser_id: str) -> bool:
        return False

    def create_webview(self, id: str, url: str) -> None:
        raise NotImplementedError("WebView not available in this environment")

    def hide_webview(self, id: str) -> None:
        pass

    def show_webview(self, id: str) -> None:
        pass

    def set_webview_size(self, id: str, size: dict) -> None:
        pass
