// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useDesktopShortcutPlatform } from '@/hooks/useDesktopShortcutPlatform';
import {
  formatKeyboardShortcutKeys,
  getKeyboardShortcutById,
} from '@/shared/keyboardShortcuts';
import type { ReactNode } from 'react';
import { ShortcutKeycap } from './shortcut-keycap';

export interface ShortcutTooltipContentProps {
  label: ReactNode;
  /**
   * Second line under the label. Use when the control needs an explanation on
   * top of its shortcut -- notably a disabled control saying why it is
   * disabled, which must stay visible and not only exposed to screen readers.
   */
  description?: ReactNode;
  /** Use for actions in the shared desktop shortcut catalog. */
  shortcutId?: string;
  /** Use for local control shortcuts such as Return or Shift+Return. */
  shortcutLabel?: string;
}

export function ShortcutTooltipContent({
  label,
  description,
  shortcutId,
  shortcutLabel,
}: ShortcutTooltipContentProps) {
  const platform = useDesktopShortcutPlatform();
  const shortcut = shortcutId
    ? getKeyboardShortcutById(platform, shortcutId)
    : undefined;
  const hint =
    shortcutLabel ??
    (shortcut ? formatKeyboardShortcutKeys(shortcut.keys) : undefined);

  const shortcutRow = (
    <span className="flex h-4 min-w-0 items-center justify-between gap-3 text-ds-text-meta">
      <span className="min-w-0">{label}</span>
      {hint ? <ShortcutKeycap size="compact">{hint}</ShortcutKeycap> : null}
    </span>
  );

  if (!description) {
    return <span className="flex flex-col">{shortcutRow}</span>;
  }

  return (
    <span className="flex min-w-0 flex-col gap-1">
      {shortcutRow}
      <span className="max-w-56 min-w-0 text-ds-text-meta text-ds-ink-muted-default">
        {description}
      </span>
    </span>
  );
}
