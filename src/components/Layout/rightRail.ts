// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/** Shared responsive width for fixed right-side content rails. */
export const RIGHT_RAIL_CONTENT_WIDTH_CLASS =
  'w-[min(360px,40vw)] max-w-[400px]';

/** Full-width stacked content below the desktop split-layout breakpoint. */
export const RIGHT_RAIL_STACKED_CONTENT_WIDTH_CLASS =
  'w-full max-w-none lg:w-[min(360px,40vw)] lg:max-w-[400px]';

/** Expanded outer rail width; matches its content without an extra clip. */
export const RIGHT_RAIL_EXPANDED_OUTER_CLASS = RIGHT_RAIL_CONTENT_WIDTH_CLASS;

/** Folded outer rail width; full-width content can remain mounted and clipped. */
export const RIGHT_RAIL_FOLDED_OUTER_CLASS = 'w-[40px]';
