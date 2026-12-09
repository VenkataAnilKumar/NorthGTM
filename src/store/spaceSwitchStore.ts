// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { create } from 'zustand';

/**
 * The Space switch in progress, shared because many surfaces can start one.
 * Only the latest move counts: `sequence` tells an older, slower switch to stop.
 */
export const useSpaceSwitchStore = create<{
  sequence: number;
  switchingSpaceId: string | null;
}>(() => ({ sequence: 0, switchingSpaceId: null }));

export function beginSpaceSwitch(spaceId: string | null): number {
  const sequence = useSpaceSwitchStore.getState().sequence + 1;
  useSpaceSwitchStore.setState({ sequence, switchingSpaceId: spaceId });
  return sequence;
}

/**
 * Stop a switch still on its way, because the person moved somewhere that
 * needs no switch of its own, such as a Session in the active Space.
 */
export function cancelPendingSpaceSwitch(): void {
  if (useSpaceSwitchStore.getState().switchingSpaceId !== null) {
    beginSpaceSwitch(null);
  }
}
