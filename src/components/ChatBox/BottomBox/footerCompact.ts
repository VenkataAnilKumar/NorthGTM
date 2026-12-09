// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { createContext, useContext } from 'react';

/**
 * True while the composer footer is narrow. Controls passed into the footer
 * from outside (for example New session's Space chip) read it so they collapse
 * to icon-only together with the built-in mode and approval controls.
 */
export const FooterCompactContext = createContext(false);

export function useFooterCompact(): boolean {
  return useContext(FooterCompactContext);
}

/**
 * Narrow-footer trigger geometry: an even 4px inset around the 16px icon gives
 * a 24 × 24px circular icon button in place of the labelled pill.
 */
export const FOOTER_COMPACT_TRIGGER_CLASS = 'p-1';
