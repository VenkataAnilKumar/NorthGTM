// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/** Shared leading icon background for Space and Skills overview metrics. */
export default function OverviewIconFrame({
  children,
  emphasis = 'default',
}: {
  children: ReactNode;
  emphasis?: 'subtle' | 'default';
}) {
  return (
    <div
      aria-hidden
      className={cn(
        'flex size-ds-48 shrink-0 items-center justify-center rounded-ds-field border border-x border-y border-solid border-ds-hairline-subtle-default text-ds-ink-default-default',
        emphasis === 'subtle'
          ? 'bg-ds-neutral-subtle-default'
          : 'bg-ds-neutral-default-default'
      )}
    >
      {children}
    </div>
  );
}
