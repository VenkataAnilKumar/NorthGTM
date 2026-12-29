// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';
import type { ComponentPropsWithoutRef } from 'react';

export interface ShortcutKeycapProps extends ComponentPropsWithoutRef<'kbd'> {
  appearance?: 'button' | 'keycap';
  size?: 'compact' | 'default';
}

/** Shared shortcut text, optionally presented as a compact filled keycap. */
export function ShortcutKeycap({
  appearance = 'keycap',
  className,
  size = 'default',
  ...props
}: ShortcutKeycapProps) {
  return (
    <kbd
      className={cn(
        'inline-flex shrink-0 items-center justify-center self-center rounded-ds-tag border-0 border-x-0 border-y-0 bg-ds-neutral-strong-default px-1 font-sans font-medium text-ds-ink-muted-default ring-1 ring-ds-hairline-default-default ring-offset-0',
        size === 'compact'
          ? 'h-4 min-w-4 text-ds-text-meta leading-none'
          : 'h-5 min-w-5 text-ds-text-meta leading-none',
        appearance === 'button' &&
          'rounded-ds-tag bg-transparent !text-ds-text-meta !text-inherit ring-ds-hairline-muted-default',
        className
      )}
      {...props}
    />
  );
}
