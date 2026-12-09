// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useId } from 'react';

const LINE_SPACING = 28;
/** Tile width so dash pattern repeats seamlessly when tiled. */
const DASH_TILE = 32;

/** Horizontal dotted guide lines, for use inside a `relative` container. */
export default function DottedLinesBackground() {
  const patternId = `${useId().replace(/:/g, '')}-dotted-ruled`;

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
            strokeDasharray="2 6"
            strokeLinecap="round"
            opacity={0.4}
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
