// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DsIcon } from '@/components/ui/ds-icon';
import { DS_FOCUS_RING } from '@/components/ui/semanticProps';
import { ShortcutKeycap } from '@/components/ui/shortcut-keycap';
import { useDesktopShortcutPlatform } from '@/hooks/useDesktopShortcutPlatform';
import { cn } from '@/lib/utils';
import {
  formatKeyboardShortcutKeys,
  getKeyboardShortcutById,
} from '@/shared/keyboardShortcuts';
import type { PreviewTabKind } from '@/store/pageTabStore';
import { useTranslation } from 'react-i18next';
import { PREVIEW_TAB_KINDS } from '../tabKinds';

export interface ChooserTabProps {
  /** Open the given content kind (replaces this chooser tab in place). */
  onChoose: (kind: PreviewTabKind) => void;
  /** Kinds to offer; defaults to all. */
  kinds?: PreviewTabKind[];
}

/** The four default view types. Session processes are listed in Summary. */
export function ChooserTab({ onChoose, kinds }: ChooserTabProps) {
  const { t } = useTranslation();
  const shortcutPlatform = useDesktopShortcutPlatform();
  return (
    <div className="flex h-full min-h-0 w-full flex-col items-center justify-center overflow-y-auto p-4">
      <div className="w-full max-w-[420px]">
        <div className="flex flex-col gap-1.5">
          {PREVIEW_TAB_KINDS.filter(
            ({ kind }) => !kinds || kinds.includes(kind)
          ).map(
            ({
              kind,
              icon: Icon,
              labelKey,
              defaultLabel,
              descriptionKey,
              defaultDescription,
            }) => {
              const label = t(labelKey, { defaultValue: defaultLabel });
              const shortcutId =
                kind === 'browser'
                  ? 'open-preview-browser'
                  : kind === 'terminal'
                    ? 'open-preview-terminal'
                    : undefined;
              const shortcut = shortcutId
                ? getKeyboardShortcutById(shortcutPlatform, shortcutId)
                : undefined;

              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => onChoose(kind)}
                  className={cn(
                    'group flex w-full items-center gap-3 rounded-ds-card border border-x border-y border-solid border-transparent bg-ds-neutral-default-default px-3 py-2.5 text-left transition-colors',
                    'hover:border-ds-hairline-default-hover hover:bg-ds-neutral-default-hover',
                    DS_FOCUS_RING
                  )}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-compact-control bg-ds-neutral-subtle-default text-ds-ink-default-default">
                    <DsIcon icon={Icon} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-medium text-ds-ink-default-default">
                      {label}
                    </span>
                    <span className="truncate text-xs text-ds-ink-muted-default">
                      {t(descriptionKey, {
                        defaultValue: defaultDescription,
                      })}
                    </span>
                  </span>
                  {shortcut ? (
                    <ShortcutKeycap aria-hidden>
                      {formatKeyboardShortcutKeys(shortcut.keys)}
                    </ShortcutKeycap>
                  ) : null}
                </button>
              );
            }
          )}
        </div>
      </div>
    </div>
  );
}

export default ChooserTab;
