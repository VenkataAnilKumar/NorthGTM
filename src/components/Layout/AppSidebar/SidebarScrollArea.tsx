// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

export interface SidebarScrollAreaProps {
  children: ReactNode;
  className?: string;
  /** Pass `navigation` when the region is a menu. */
  role?: 'navigation';
  ariaLabel?: string;
}

/**
 * Scrolling region for app-sidebar content. It extends into the rail's right
 * padding, which is as wide as the scrollbar track, and always reserves that
 * track there. Rows keep the same inset on both sides whether or not the
 * content overflows, and never shift when the scrollbar appears.
 */
export function SidebarScrollArea({
  children,
  className,
  role,
  ariaLabel,
}: SidebarScrollAreaProps) {
  return (
    <div
      role={role}
      aria-label={ariaLabel}
      data-sidebar-scroll-area
      className={cn(
        'scrollbar-always-visible -mr-ds-8 flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto',
        className
      )}
    >
      {children}
    </div>
  );
}
