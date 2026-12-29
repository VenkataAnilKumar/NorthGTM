// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/** Compact trailing count shared by resource tabs in the app sidebar. */
export function SidebarCountBadge({ count }: { count: number }) {
  return (
    <div className="flex shrink-0 flex-col items-center rounded-ds-circle bg-ds-neutral-muted-default px-1.5">
      <span className="!text-ds-text-meta font-medium text-ds-ink-muted-default tabular-nums">
        {count}
      </span>
    </div>
  );
}
