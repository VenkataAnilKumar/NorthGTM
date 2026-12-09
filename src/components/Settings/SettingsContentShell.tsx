// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';
import type { ReactNode, RefObject } from 'react';

interface SettingsContentShellProps {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  scrollRef?: RefObject<HTMLDivElement>;
}

export default function SettingsContentShell({
  children,
  className,
  contentClassName,
  scrollRef,
}: SettingsContentShellProps) {
  return (
    <div
      ref={scrollRef}
      className={cn(
        'scrollbar-always-visible min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-scroll',
        className
      )}
    >
      {/* Sections stay in one centered measure so they don't stretch across a
          wide window. */}
      <div
        className={cn(
          'mx-auto min-h-full w-full max-w-[964px] px-8',
          contentClassName
        )}
      >
        {children}
      </div>
    </div>
  );
}
