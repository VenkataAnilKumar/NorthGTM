// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Toaster } from '@/components/ui/sonner';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  authState: { appearance: 'light' as 'light' | 'dark' },
}));

vi.mock('@/store/authStore', () => ({
  useAuthStore: (
    selector: (state: { appearance: 'light' | 'dark' }) => unknown
  ) => selector(mocks.authState),
}));

vi.mock('sonner', () => ({
  Toaster: ({ theme }: { theme?: string }) => (
    <div data-testid="sonner-toaster" data-theme={theme} />
  ),
}));

describe('Toaster theme', () => {
  beforeEach(() => {
    mocks.authState.appearance = 'light';
  });

  it('tracks the resolved application appearance', () => {
    const { rerender } = render(<Toaster />);

    expect(screen.getByTestId('sonner-toaster')).toHaveAttribute(
      'data-theme',
      'light'
    );

    mocks.authState.appearance = 'dark';
    rerender(<Toaster />);

    expect(screen.getByTestId('sonner-toaster')).toHaveAttribute(
      'data-theme',
      'dark'
    );
  });
});
