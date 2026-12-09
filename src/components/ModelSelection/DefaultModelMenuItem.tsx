// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { DsIcon } from '@/components/ui/ds-icon';
import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

interface DefaultModelMenuItemProps extends Omit<
  ComponentProps<typeof DropdownMenuItem>,
  'children'
> {
  configured: boolean;
  selected: boolean;
  statusLabel: string;
  children: ReactNode;
}

export function DefaultModelMenuItem({
  configured,
  selected,
  statusLabel,
  children,
  className,
  ...props
}: DefaultModelMenuItemProps) {
  return (
    <DropdownMenuItem
      role="menuitemradio"
      aria-checked={selected}
      className={cn(
        'h-ds-control-md min-h-ds-control-md gap-2 py-0',
        className
      )}
      {...props}
    >
      <span className="flex size-ds-icon-lg shrink-0 items-center justify-center">
        <span
          role="img"
          aria-label={statusLabel}
          className={cn(
            'size-2 rounded-full',
            configured
              ? 'bg-ds-text-success-default-default'
              : 'bg-ds-text-neutral-subtle-default opacity-10'
          )}
        />
      </span>
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-ds-text-base',
          configured
            ? 'text-ds-ink-default-default'
            : 'text-ds-ink-subtle-default'
        )}
      >
        {children}
      </span>
      <span className="ml-auto flex size-ds-icon-md shrink-0 items-center justify-center">
        {selected ? (
          <DsIcon
            icon={Check}
            className="text-ds-ink-default-default"
            aria-hidden
          />
        ) : null}
      </span>
    </DropdownMenuItem>
  );
}
