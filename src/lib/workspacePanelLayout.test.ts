// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { describe, expect, it } from 'vitest';
import { workspacePanelDefaultLayout } from './workspacePanelLayout';

describe('workspacePanelDefaultLayout', () => {
  it('clamps the sidebar default below a wide-window maximum', () => {
    const layout = workspacePanelDefaultLayout(
      { min: 12, max: 18, rail: 2 },
      false
    );

    expect(layout).toEqual([18, 82]);
  });

  it('clamps the sidebar default above a narrow-window minimum', () => {
    const layout = workspacePanelDefaultLayout(
      { min: 30, max: 40, rail: 5 },
      false
    );

    expect(layout).toEqual([30, 70]);
  });

  it('uses the rail and complementary main size when folded', () => {
    const layout = workspacePanelDefaultLayout(
      { min: 18, max: 35, rail: 4 },
      true
    );

    expect(layout).toEqual([4, 96]);
  });
});
