// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Load i18n first, as main.tsx does: authStore -> ... -> i18n is a cycle
// that only resolves when i18n starts it.
import '@/i18n';
import { useAuthStore } from '@/store/authStore';

import { ThemeProvider } from '@/components/Layout/ThemeProvider';

describe('ThemeProvider', () => {
  let mediaQuery: {
    matches: boolean;
    media: string;
    onchange: null;
    addListener: ReturnType<typeof vi.fn>;
    removeListener: ReturnType<typeof vi.fn>;
    dispatchEvent: ReturnType<typeof vi.fn>;
    addEventListener?: undefined;
    removeEventListener?: undefined;
  };
  let changeListener: (() => void) | null;

  beforeEach(() => {
    changeListener = null;

    mediaQuery = {
      matches: true,
      media: '(prefers-color-scheme: dark)',
      onchange: null,
      addListener: vi.fn((listener: () => void) => {
        changeListener = listener;
      }),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
      addEventListener: undefined,
      removeEventListener: undefined,
    };

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) =>
        query === mediaQuery.media
          ? mediaQuery
          : {
              matches: false,
              media: query,
              addEventListener: vi.fn(),
              removeEventListener: vi.fn(),
            }
      ),
    });

    useAuthStore.setState({
      appearance: 'light',
      appearanceMode: 'system',
      lightColorThemeId: 'northgtm',
      darkColorThemeId: 'northgtm',
      customThemeCatalog: { light: {}, dark: {} },
      themeContrast: 43,
    });
  });

  afterEach(() => {
    cleanup();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-theme-mode');
    document.documentElement.removeAttribute('data-color-theme');
    document.documentElement.style.removeProperty('color-scheme');
    document.documentElement.style.removeProperty('--ds-theme-contrast');
  });

  it('uses addListener fallback and follows system preference changes', async () => {
    const { unmount } = render(
      <ThemeProvider>
        <div data-testid="child" />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });
    expect(mediaQuery.addListener).toHaveBeenCalledTimes(1);
    expect(changeListener).toBeTruthy();

    mediaQuery.matches = false;
    act(() => {
      changeListener?.();
    });

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    });
    expect(useAuthStore.getState().appearance).toBe('light');

    unmount();
    expect(mediaQuery.removeListener).toHaveBeenCalledTimes(1);
  });
});
