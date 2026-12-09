// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { Transition } from 'framer-motion';

/** Shared spring for app-sidebar fold and page-layout motion. */
export const SIDEBAR_FOLD_SPRING: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 38,
  mass: 0.85,
};

/** Radix tooltip content: cap width so long labels (e.g. session titles) wrap. */
export const SIDEBAR_TOOLTIP_CONTENT_CLASS =
  'max-w-[400px] break-words whitespace-normal';
