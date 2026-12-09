// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useId } from 'react';

const PATTERN_STEP = 20;

/** Dot grid overlay derived from theme background tokens, for use inside a `relative` container. */
export default function DotPatternBackground() {
  const patternId = `${useId().replace(/:/g, '')}-dot`;

  return (
    <svg
      className="inset-0 pointer-events-none absolute z-0 h-full w-full"
      aria-hidden
    >
      <defs>
        <pattern
          id={patternId}
          width={PATTERN_STEP}
          height={PATTERN_STEP}
          patternUnits="userSpaceOnUse"
        >
          <circle
            className="fill-ds-bg-neutral-muted-default"
            cx={PATTERN_STEP / 2}
            cy={PATTERN_STEP / 2}
            r={1.25}
            opacity={0.6}
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
