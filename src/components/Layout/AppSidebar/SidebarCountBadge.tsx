// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';

/** Compact trailing count shared by resource tabs in the app sidebar. */
export function SidebarCountBadge({
  count,
  waiting = false,
}: {
  count: number;
  /** The count is work that waits for the person, not a total. */
  waiting?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex shrink-0 flex-col items-center rounded-ds-circle px-1.5',
        waiting
          ? 'bg-ds-accent-default-default text-ds-accent-on-default'
          : 'bg-ds-neutral-muted-default text-ds-ink-muted-default'
      )}
    >
      <span className="!text-ds-text-meta font-medium tabular-nums">
        {count}
      </span>
    </div>
  );
}
