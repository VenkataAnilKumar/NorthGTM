// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useLayoutEffect, type MutableRefObject, type RefObject } from 'react';
import {
  getPanelGroupElement,
  type ImperativePanelHandle,
} from 'react-resizable-panels';

export const WORKFORCE_FOLDED_MIN_PX = 300;
export const WORKFORCE_FOLDED_MAX_PX = 420;
const WORKFORCE_FOLDED_TARGET_PX = 360;

/**
 * Sizes the workforce (main) panel to ~360px as a percentage of the panel
 * group when the chat is visible alongside the workforce tab.
 */
export function useInitialWorkforceFoldedLayout(
  panelGroupId: string,
  workforcePanelRef: RefObject<ImperativePanelHandle | null>,
  enabled: boolean,
  /** When false, callers should ignore transient wide layouts before init resize runs. */
  autoExpandGateRef: MutableRefObject<boolean>,
  resetKey?: string | number | boolean
): void {
  useLayoutEffect(() => {
    if (!enabled) {
      autoExpandGateRef.current = false;
      return;
    }
    autoExpandGateRef.current = false;
    const groupEl = getPanelGroupElement(panelGroupId);
    if (!groupEl) return;
    const w = groupEl.getBoundingClientRect().width;
    if (w <= 0) return;
    const minPct = (WORKFORCE_FOLDED_MIN_PX / w) * 100;
    const maxPct = (WORKFORCE_FOLDED_MAX_PX / w) * 100;
    const targetPct = (WORKFORCE_FOLDED_TARGET_PX / w) * 100;
    const pct = Math.min(maxPct, Math.max(minPct, targetPct));
    workforcePanelRef.current?.resize(pct);
    queueMicrotask(() => {
      autoExpandGateRef.current = true;
    });
  }, [panelGroupId, enabled, resetKey, workforcePanelRef, autoExpandGateRef]);
}
