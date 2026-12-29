// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Scene } from '@/components/Scene';
import '@/i18n';
import { useAuthStore } from '@/store/authStore';
import { useScene } from '@/store/sceneStore';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function Page(props: Parameters<typeof useScene>[0]) {
  useScene(props);
  return null;
}

const scene = () => document.querySelector('.scene');
const windows = () => document.querySelector<HTMLElement>('.scene-windows');

/** The strengths the light takes over one 5-second glow. */
function glow() {
  const seen = new Set<string>();
  for (let step = 0; step < 20; step += 1) {
    act(() => {
      vi.advanceTimersByTime(250);
    });
    seen.add(windows()!.style.opacity);
  }
  return [...seen];
}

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

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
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
    expect(windows()).toBeInTheDocument();

    rerender(<Scene />);
    expect(scene()).toHaveAttribute('data-placement', 'frame');
    expect(windows()).toBeNull();
  });

  it('glows between 55% and full strength, four steps a second', () => {
    render(
      <>
        <Scene />
        <Page lit />
      </>
    );
    const strengths = glow().map(Number);
    expect(Math.min(...strengths)).toBe(0.55);
    expect(Math.max(...strengths)).toBe(1);
    // A cosine passes each strength twice, so 20 steps give 11.
    expect(strengths).toHaveLength(11);
  });

  it('stops the glow, not the light, when the cabin is covered', () => {
    render(
      <>
        <Scene />
        <Page lit covered />
      </>
    );
    expect(glow()).toEqual(['']);
  });

  it('stops the glow while the window is hidden', () => {
    render(
      <>
        <Scene />
        <Page lit />
      </>
    );
    expect(glow()).toHaveLength(11);
    setVisibility('hidden');
    expect(glow()).toEqual(['']);
    setVisibility('visible');
    expect(glow()).toHaveLength(11);
  });

  it('keeps a steady light with reduced motion, from the moment it is set', () => {
    let reduced = false;
    let change = () => {};
    window.matchMedia = (query) =>
      ({
        matches: reduced && query === '(prefers-reduced-motion: reduce)',
        addEventListener: (_: string, listener: () => void) => {
          if (query === '(prefers-reduced-motion: reduce)') change = listener;
        },
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList;
    render(
      <>
        <Scene />
        <Page lit />
      </>
    );
    expect(glow()).toHaveLength(11);
    reduced = true;
    act(() => change());
    expect(glow()).toEqual(['']);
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
