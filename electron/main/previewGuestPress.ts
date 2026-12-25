// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { WebContents } from 'electron';
import { PREVIEW_GUEST_PRESSED_CHANNEL } from '../../src/shared/previewGuestPress';

/**
 * Tells the window which embedded browser was pressed. The page can't see
 * this itself: a guest's pointer events don't bubble out of its `<webview>`,
 * and Electron often moves focus between two guests without a focus event.
 */
export function reportGuestPresses(
  guest: WebContents,
  window: WebContents
): void {
  guest.on('before-mouse-event', (_event, mouse) => {
    if (mouse.type === 'mouseDown' && !window.isDestroyed())
      window.send(PREVIEW_GUEST_PRESSED_CHANNEL, guest.id);
  });
}
