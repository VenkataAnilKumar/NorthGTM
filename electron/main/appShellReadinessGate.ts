// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export interface AppShellReadinessGateOptions {
  announceReadyProbe: () => void;
}

/**
 * Rejects lifecycle messages from a document until Electron confirms that the
 * current navigation finished loading. The probe asks a renderer that may have
 * announced readiness too early to repeat its announcement after that gate
 * opens.
 */
export class AppShellReadinessGate {
  private documentLoaded = false;
  private readonly announceReadyProbe: () => void;

  constructor({ announceReadyProbe }: AppShellReadinessGateOptions) {
    this.announceReadyProbe = announceReadyProbe;
  }

  markDocumentLoading(): void {
    this.documentLoaded = false;
  }

  markDocumentNavigationStarted(
    isMainFrame: boolean,
    isSameDocument: boolean
  ): boolean {
    // Subframe and same-document navigations do not replace the renderer that
    // owns the app-shell IPC listeners. Invalidating readiness for either one
    // strands native app commands until another full document load happens.
    if (!isMainFrame || isSameDocument) return false;
    this.markDocumentLoading();
    return true;
  }

  markDocumentLoaded(): void {
    this.documentLoaded = true;
    this.announceReadyProbe();
  }

  markDocumentLoadFailed(isMainFrame: boolean, errorCode: number): boolean {
    // Electron -3 is ERR_ABORTED/USER_CANCELLED. The current main document is
    // still usable when a provisional navigation is replaced or a subframe
    // fails, so neither event may close the app-shell readiness gate.
    if (!isMainFrame || errorCode === -3) return false;
    this.markDocumentLoading();
    return true;
  }

  canAcceptReady(): boolean {
    return this.documentLoaded;
  }
}
