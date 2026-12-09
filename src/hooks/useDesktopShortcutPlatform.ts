// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useHost } from '@/host';
import {
  resolveDesktopShortcutPlatform,
  type DesktopShortcutPlatform,
} from '@/shared/keyboardShortcuts';

/**
 * The platform every shortcut label is rendered for. Single source of truth so
 * keycaps, tooltips and the shortcut sheet never disagree about ⌘ vs Ctrl or
 * Return vs Enter.
 */
export function useDesktopShortcutPlatform(): DesktopShortcutPlatform {
  const host = useHost();
  return resolveDesktopShortcutPlatform(
    host?.electronAPI?.getPlatform?.() ??
      (typeof navigator === 'undefined' ? undefined : navigator.platform)
  );
}
