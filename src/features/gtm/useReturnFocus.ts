// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { useRef } from 'react';

/**
 * Focus handlers for a Radix dialog that opens from state rather than a
 * `DialogTrigger`. Radix gives focus back only to its trigger, so without
 * one focus falls to the page body on close. These remember what had focus
 * when the dialog opened and focus it again on close, if it's still there.
 */
export function useReturnFocus() {
  const openerRef = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      const active = document.activeElement;
      openerRef.current =
        active instanceof HTMLElement && active !== document.body
          ? active
          : null;
    },
    onCloseAutoFocus: (event: Event) => {
      const opener = openerRef.current;
      openerRef.current = null;
      if (opener?.isConnected) {
        event.preventDefault();
        opener.focus();
      }
    },
  };
}

/**
 * Focus `target` once no confirm dialog is left on screen: a closing
 * confirm dialog gives focus back to where it opened from as it finishes.
 * A function is asked for the element only then, after the page updated.
 */
export function focusAfterDialogs(
  target: HTMLElement | null | (() => HTMLElement | null),
  frames = 60
) {
  if (document.querySelector('[role="alertdialog"]') && frames > 0) {
    requestAnimationFrame(() => focusAfterDialogs(target, frames - 1));
    return;
  }
  (typeof target === 'function' ? target() : target)?.focus();
}
