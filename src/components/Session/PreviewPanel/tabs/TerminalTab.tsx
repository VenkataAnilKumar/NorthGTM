// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useTranslation } from 'react-i18next';

/**
 * Terminal surface. Rendered as a terminal-styled placeholder for now; the
 * container and tab type are in place so a live PTY / agent terminal (the
 * existing xterm `Terminal` component) can be dropped in later.
 */
export function TerminalTab() {
  const { t } = useTranslation();
  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-ds-neutral-strong-default">
      <div className="min-h-0 flex-1 overflow-auto p-3 font-mono text-ds-text-base text-ds-ink-muted-default">
        <div className="text-ds-ink-default-default">NorthGTM:~$</div>
        <div className="mt-1 opacity-70">
          {t('layout.preview-terminal-placeholder', {
            defaultValue: 'Terminal output will appear here.',
          })}
        </div>
      </div>
    </div>
  );
}

export default TerminalTab;
