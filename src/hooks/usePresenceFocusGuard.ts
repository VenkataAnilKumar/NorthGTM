// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useLayoutEffect, useRef, type RefObject } from 'react';

export function focusVisibleElement(element: HTMLElement | null): boolean {
  if (
    !element?.isConnected ||
    element.closest('[inert], [aria-hidden="true"]') ||
    element.matches(':disabled, [aria-disabled="true"]')
  ) {
    return false;
  }
  element.focus({ preventScroll: true });
  return element.ownerDocument.activeElement === element;
}

/** Move focus before hiding an exiting animation subtree from accessibility. */
export function usePresenceFocusGuard(
  elementRef: RefObject<HTMLElement | null>,
  isPresent: boolean,
  focusOnEnter = false
) {
  const entered = useRef(false);
  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const ownerDocument = element.ownerDocument;
    if (!isPresent) {
      const active = ownerDocument.activeElement;
      if (active instanceof HTMLElement && element.contains(active)) {
        active.blur();
      }
      element.setAttribute('inert', '');
      element.setAttribute('aria-hidden', 'true');
      return;
    }
    element.removeAttribute('inert');
    element.removeAttribute('aria-hidden');
    if (!focusOnEnter || entered.current) return;
    entered.current = true;
    // Child autoFocus already chose a field. Never override it or refocus
    // after asynchronous options arrive and the user may have moved on.
    if (element.contains(ownerDocument.activeElement)) return;
    const field = element.querySelector<HTMLElement>(
      'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), [role="combobox"]:not(:disabled):not([aria-disabled="true"])'
    );
    if (!focusVisibleElement(field)) {
      focusVisibleElement(
        element.querySelector<HTMLElement>('[data-resource-editor-close]')
      );
    }
  }, [elementRef, focusOnEnter, isPresent]);
}
