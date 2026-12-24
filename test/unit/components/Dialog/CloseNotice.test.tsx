// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import CloseNoticeDialog from '@/components/Dialog/CloseNotice';
import layout from '@/i18n/locales/en-us/layout.json';
import type { CloseExecutionClass, CloseIntent } from '@/shared/windowClose';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

function renderNotice(
  intent: CloseIntent,
  executionClass: CloseExecutionClass
) {
  render(
    <CloseNoticeDialog
      open
      intent={intent}
      executionClass={executionClass}
      onOpenChange={vi.fn()}
      onConfirm={vi.fn()}
    />
  );
}

describe('CloseNoticeDialog', () => {
  it.each([
    ['quit-app', layout['close-durable-quit-message']],
    ['close-window', layout['close-durable-window-message']],
  ] as const)(
    'describes a task from this version by its recorded Run (%s)',
    (intent, message) => {
      renderNotice(intent, 'mixed');

      expect(screen.getByText(message)).toBeInTheDocument();
      expect(screen.queryByText(/older version/)).not.toBeInTheDocument();
    }
  );

  it('keeps the older-version warning for a stream without a Run', () => {
    renderNotice('quit-app', 'legacy-stream');

    expect(
      screen.getByText(layout['close-legacy-quit-message'])
    ).toBeInTheDocument();
  });

  it('names the restart that an update needs', () => {
    renderNotice('restart-to-update', 'mixed');

    expect(
      screen.getByText(layout['close-durable-quit-message'])
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Restart to update' })
    ).toBeInTheDocument();
  });
});
