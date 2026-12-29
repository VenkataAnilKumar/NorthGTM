// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { createDefaultThemeContractV2 } from './catalog';
import { buildThemeV2 } from './engine';

/** Text and icons on the scene: 5.2:1 or more over the dark layer on white. */
const QUIET_INK = '#d9d2cc';
const INK = '#faf7f6';
/** Text on the frame's primary button and the Review count. */
const ACCENT_INK = '#1d1d1d';
const ON_ACCENT = [
  '--ds-accent-on-default',
  '--ds-accent-on-strong',
  '--ds-ink-inverse',
  '--ds-icon-inverse',
];

/** The primary button takes the Review count's color, not a deeper one. */
const PRIMARY = ['default', 'hover'].map((state) => [
  `--ds-accent-strong-${state}`,
  `--ds-accent-default-${state}`,
]);

/** `--ds-ink-*`, and the text and icon variables it is built from. */
function inkVariables(emphasis: string): string[] {
  return ['--ds-ink', '--ds-text-neutral', '--ds-icon-neutral'].map(
    (prefix) => `${prefix}-${emphasis}-default`
  );
}

/**
 * The colors of text and controls on the scene, for `[data-frame]`: the
 * NorthGTM dark theme as shipped, whatever theme or contrast the person chose.
 */
export function frameVariables(): Record<string, string> {
  const variables = {
    ...buildThemeV2(createDefaultThemeContractV2('dark', { contrast: 50 }))
      .cssVariables,
  };
  for (const emphasis of ['subtle', 'muted']) {
    for (const name of inkVariables(emphasis)) variables[name] = QUIET_INK;
  }
  for (const name of inkVariables('default')) variables[name] = INK;
  for (const name of ON_ACCENT) variables[name] = ACCENT_INK;
  for (const [button, count] of PRIMARY) variables[button] = variables[count];
  return variables;
}

const STYLE_ID = 'northgtm-frame-colors';

/** Turns the scene's colors on or off. The rule is built on the first use. */
export function applyScene(on: boolean): void {
  if (on && !document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    const declarations = Object.entries(frameVariables())
      .map(([name, value]) => `${name}:${value}`)
      .join(';');
    style.textContent = `[data-scene='on'] [data-frame]{color-scheme:dark;color:${INK};${declarations}}`;
    document.head.append(style);
  }
  document.documentElement.setAttribute('data-scene', on ? 'on' : 'off');
}
