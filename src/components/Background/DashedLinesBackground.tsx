// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useId } from 'react';

const LINE_SPACING = 28;
/** Tile width: dash period 12px → 48px fits four repeats (between soft dots and full grid). */
const DASH_TILE = 48;

/** Horizontal dashed lines — stronger than dotted guides, no verticals (unlike grid). */
export default function DashedLinesBackground() {
  const patternId = `${useId().replace(/:/g, '')}-dashed-ruled`;

  return (
    <svg
      className="inset-0 pointer-events-none absolute z-0 h-full w-full"
      aria-hidden
    >
      <defs>
        <pattern
          id={patternId}
          width={DASH_TILE}
          height={LINE_SPACING}
          patternUnits="userSpaceOnUse"
        >
          <line
            x1="0"
            y1={LINE_SPACING - 0.5}
            x2={DASH_TILE}
            y2={LINE_SPACING - 0.5}
            className="stroke-ds-border-neutral-default-default"
            strokeWidth={1}
            strokeDasharray="8 4"
            strokeLinecap="butt"
            opacity={0.33}
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
