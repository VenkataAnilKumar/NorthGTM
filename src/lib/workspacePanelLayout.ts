// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export type SidebarPanelConstraints = {
  min: number;
  max: number;
  rail: number;
};

/**
 * Return a valid two-panel default layout for react-resizable-panels.
 *
 * The sidebar constraints are derived from fixed pixel widths and therefore
 * change with the window width. A static 24/76 default becomes invalid on
 * wide or narrow windows, so clamp the expanded default to the current
 * constraints and derive the complementary main-panel size.
 */
export function workspacePanelDefaultLayout(
  constraints: SidebarPanelConstraints,
  folded: boolean,
  preferredSidebarSize = 24
): readonly [number, number] {
  const sidebar = folded
    ? constraints.rail
    : Math.min(
        constraints.max,
        Math.max(constraints.min, preferredSidebarSize)
      );
  return [sidebar, 100 - sidebar] as const;
}
