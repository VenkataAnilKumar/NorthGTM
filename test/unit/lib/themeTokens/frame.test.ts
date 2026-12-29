// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { applyScene, frameVariables } from '@/lib/themeTokens';
import roles from '@/style/tokens/role.color.json';
import { afterEach, describe, expect, it } from 'vitest';

type Rgb = [number, number, number];

const hex = (value: string) =>
  [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16)) as Rgb;

/** `rgb(r g b / a%)` over an opaque color. */
function over(layer: string, below: Rgb): Rgb {
  const [r, g, b, alpha] = layer.match(/[\d.]+/g)!.map(Number);
  return [r, g, b].map(
    (channel, i) => channel * (alpha / 100) + below[i] * (1 - alpha / 100)
  ) as Rgb;
}

function luminance(color: Rgb) {
  const [r, g, b] = color.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const WHITE: Rgb = [255, 255, 255];
const { roles: role } = roles;
const variables = frameVariables();

describe('frame colors', () => {
  it.each([
    '--ds-ink-subtle-default',
    '--ds-ink-muted-default',
    '--ds-ink-default-default',
    '--ds-icon-neutral-default-default',
  ])('%s reads over a white part of the picture', (name) => {
    for (const layer of [
      role['frame-bar'].scene,
      role['frame-surface'].scene,
    ]) {
      expect(
        contrast(hex(variables[name]), over(layer, WHITE))
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives the primary button the color of the Review count', () => {
    expect(variables['--ds-accent-strong-default']).toBe('#ede1db');
    expect(variables['--ds-accent-default-default']).toBe('#ede1db');
  });

  it('keeps a selected row readable over the picture', () => {
    const row = over(
      role['frame-row-selected'].scene,
      over(role['frame-surface'].scene, [120, 104, 98])
    );
    expect(
      contrast(hex(role['frame-ink-selected'].scene), row)
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe('applyScene', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-scene');
    document.getElementById('northgtm-frame-colors')?.remove();
  });

  it('adds the frame rule once, and only when the scene is first on', () => {
    applyScene(false);
    expect(document.documentElement).toHaveAttribute('data-scene', 'off');
    expect(document.getElementById('northgtm-frame-colors')).toBeNull();

    applyScene(true);
    applyScene(false);
    applyScene(true);
    expect(document.documentElement).toHaveAttribute('data-scene', 'on');
    expect(document.querySelectorAll('#northgtm-frame-colors')).toHaveLength(1);
  });
});
