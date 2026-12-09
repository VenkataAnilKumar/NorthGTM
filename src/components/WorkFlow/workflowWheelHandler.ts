// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { Viewport } from '@xyflow/react';

export interface WorkflowWheelHandlerOptions {
  isEditMode: boolean;
  getViewport: () => Viewport;
  setViewport: (viewport: Viewport, opts?: { duration: number }) => void;
  clampViewportX: (x: number) => number;
}

/**
 * Creates a wheel event handler for the Workflow (Agent Canvas) that:
 * - Handles horizontal scroll (deltaX) from Mac trackpad two-finger swipe
 * - Handles vertical scroll (deltaY) mapped to horizontal pan (carousel style)
 * - Prevents pinch-to-zoom (ctrlKey) from triggering browser zoom when zoom is disabled
 */
export function createWorkflowWheelHandler(
  options: WorkflowWheelHandlerOptions
): (e: WheelEvent) => void {
  const { isEditMode, getViewport, setViewport, clampViewportX } = options;

  return (e: WheelEvent) => {
    if (isEditMode) return;

    // Block zoom gestures (Mac pinch, Windows Ctrl+wheel). Trade-off: disables Ctrl+wheel zoom over canvas.
    if (e.ctrlKey) {
      e.preventDefault();
      return;
    }

    // Horizontal scroll (deltaX) = trackpad two-finger horizontal swipe
    // Vertical scroll (deltaY) = mouse wheel or trackpad vertical swipe (carousel-style pan)
    const hasScroll = e.deltaX !== 0 || e.deltaY !== 0;
    if (!hasScroll) return;

    e.preventDefault();

    const { x, y, zoom } = getViewport();
    const panDelta = e.deltaX !== 0 ? e.deltaX : e.deltaY;
    const nextX = clampViewportX(x - panDelta);
    setViewport({ x: nextX, y, zoom }, { duration: 0 });
  };
}
