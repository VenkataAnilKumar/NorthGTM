// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { useEffect, useRef, type RefObject } from 'react';

/**
 * Moves focus when an open dialog changes step. Each step swaps the footer
 * buttons, so the button that had focus is gone and focus would fall to the
 * page body. `targets` names what takes focus as each step appears; a step
 * with no target leaves focus alone. The first step of an opening is left to
 * the dialog's own open focus.
 */
export function useStepFocus<Step extends string>(
  open: boolean,
  step: Step,
  targets: Partial<Record<Step, RefObject<HTMLElement | null>>>
) {
  const shown = useRef<Step | null>(null);
  useEffect(() => {
    if (!open) {
      shown.current = null;
      return;
    }
    const previous = shown.current;
    shown.current = step;
    if (previous !== null && previous !== step) targets[step]?.current?.focus();
  });
}
