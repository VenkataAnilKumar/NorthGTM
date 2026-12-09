# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from abc import ABC, abstractmethod
from typing import Any


class IHardwareBridge(ABC):
    """Hardware capability bridge. Only Desktop has implementation, others use NullBridge"""

    @abstractmethod
    def get_cdp_browsers(self) -> list[dict]:
        """Get available CDP browser list"""
        pass

    @abstractmethod
    def add_cdp_browser(self, browser_id: str, **kwargs: Any) -> dict:
        """Add CDP browser"""
        pass

    @abstractmethod
    def remove_cdp_browser(self, browser_id: str) -> bool:
        """Remove CDP browser"""
        pass

    @abstractmethod
    def create_webview(self, id: str, url: str) -> None:
        """Create WebView (Electron)"""
        pass

    @abstractmethod
    def hide_webview(self, id: str) -> None:
        """Hide WebView"""
        pass

    @abstractmethod
    def show_webview(self, id: str) -> None:
        """Show WebView"""
        pass

    @abstractmethod
    def set_webview_size(self, id: str, size: dict) -> None:
        """Set WebView size"""
        pass
