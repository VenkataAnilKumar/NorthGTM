// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Scene } from '@/components/Scene';
import '@/i18n';
import { useAuthStore } from '@/store/authStore';
import { useScene } from '@/store/sceneStore';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

function Page(props: Parameters<typeof useScene>[0]) {
  useScene(props);
  return null;
}

const scene = () => document.querySelector('.scene');
const windows = () => document.querySelector('.scene-windows');

let visibility: DocumentVisibilityState = 'visible';
Object.defineProperty(document, 'visibilityState', {
  configurable: true,
  get: () => visibility,
});

const matchMedia = window.matchMedia;

function setVisibility(value: DocumentVisibilityState) {
  visibility = value;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

afterEach(() => {
  cleanup();
  window.matchMedia = matchMedia;
  useAuthStore.setState({ sceneEnabled: true });
});

describe('Scene', () => {
  it('is the dark frame until a page asks for more', () => {
    render(<Scene />);
    expect(scene()).toHaveAttribute('data-placement', 'frame');
    expect(windows()).toBeNull();
  });

  it('follows the page in front and goes back when it leaves', () => {
    const { rerender } = render(
      <>
        <Scene />
        <Page placement="full" lit />
      </>
    );
    expect(scene()).toHaveAttribute('data-placement', 'full');
    expect(windows()).toHaveAttribute('data-glow');

    rerender(<Scene />);
    expect(scene()).toHaveAttribute('data-placement', 'frame');
    expect(windows()).toBeNull();
  });

  it('stops the glow, not the light, when the cabin is covered', () => {
    render(
      <>
        <Scene />
        <Page lit covered />
      </>
    );
    expect(windows()).toBeInTheDocument();
    expect(windows()).not.toHaveAttribute('data-glow');
  });

  it('stops the glow while the window is hidden', () => {
    render(
      <>
        <Scene />
        <Page lit />
      </>
    );
    setVisibility('hidden');
    expect(windows()).not.toHaveAttribute('data-glow');
    setVisibility('visible');
    expect(windows()).toHaveAttribute('data-glow');
  });

  it('is not drawn when the person turned it off', () => {
    useAuthStore.setState({ sceneEnabled: false });
    render(<Scene />);
    expect(scene()).toBeNull();
  });

  it.each(['(forced-colors: active)', '(prefers-contrast: more)'])(
    'gives way to %s and keeps the switch',
    (active) => {
      window.matchMedia = (query) =>
        ({
          matches: query === active,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList;
      render(<Scene />);
      expect(scene()).toBeNull();
      expect(useAuthStore.getState().sceneEnabled).toBe(true);
    }
  );
});
