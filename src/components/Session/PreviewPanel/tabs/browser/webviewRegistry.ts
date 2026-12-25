// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Minimal surface of Electron's `<webview>` tag that the preview uses. Typed
 * locally (instead of importing electron types) so the renderer stays
 * host-agnostic: on the web the element never mounts and none of this runs.
 * All methods are optional — they only exist once the guest is attached.
 */
export interface PreviewWebviewElement extends HTMLElement {
  src?: string;
  loadURL?: (url: string) => Promise<void>;
  getURL?: () => string;
  getTitle?: () => string;
  isLoading?: () => boolean;
  canGoBack?: () => boolean;
  canGoForward?: () => boolean;
  goBack?: () => void;
  goForward?: () => void;
  reload?: () => void;
  stop?: () => void;
  /** Throws until the guest is attached. */
  getWebContentsId?: () => number;
}

/**
 * Live `<webview>` elements keyed by the store's webviewId. The browser layer
 * registers elements as they mount; the preview panel's toolbar and address
 * bar drive navigation through this without owning the elements (which must
 * outlive the panel so guests keep their history).
 */
const registry = new Map<string, PreviewWebviewElement>();

export function registerPreviewWebview(
  webviewId: string,
  element: PreviewWebviewElement
): void {
  registry.set(webviewId, element);
}

export function unregisterPreviewWebview(webviewId: string): void {
  registry.delete(webviewId);
}

export function getPreviewWebview(
  webviewId: string
): PreviewWebviewElement | undefined {
  return registry.get(webviewId);
}
