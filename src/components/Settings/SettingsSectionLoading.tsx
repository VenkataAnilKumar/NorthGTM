// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';

interface SettingsSectionLoadingProps {
  label: string;
  rows?: number;
  className?: string;
}

export default function SettingsSectionLoading({
  label,
  rows = 3,
  className,
}: SettingsSectionLoadingProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex w-full flex-col gap-4 py-4', className)}
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          aria-hidden
          className="h-24 w-full animate-pulse rounded-ds-card bg-ds-neutral-subtle-default motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}
