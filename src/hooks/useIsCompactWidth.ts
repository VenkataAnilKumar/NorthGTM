// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useEffect, useRef, useState } from 'react';

/**
 * Tracks whether an element's own width has dropped below `threshold` px, using
 * a ResizeObserver so it reacts to container (not viewport) resizes — e.g. side
 * panels opening beside the chat composer. Returns a ref to attach and the
 * current compact flag; state only flips when it crosses the threshold, so it
 * won't re-render on every resize tick.
 */
export function useIsCompactWidth<T extends HTMLElement>(threshold: number) {
  const ref = useRef<T>(null);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const update = (width: number) => setCompact(width < threshold);
    update(el.getBoundingClientRect().width);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) update(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, compact] as const;
}
