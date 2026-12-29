// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DsIcon } from '@/components/ui/ds-icon';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from './dropdown-menu';

export interface SplitButtonProps {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  menuLabel: string;
  children: ReactNode;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  disabled?: boolean;
  actionDisabled?: boolean;
  menuDisabled?: boolean;
}

/** Two independent controls with one connected outline. The shared Button
 * recipes own height, padding, icons and focus; only the joined corners differ. */
export function SplitButton({
  label,
  icon,
  onClick,
  menuLabel,
  children,
  size = 'sm',
  disabled,
  actionDisabled,
  menuDisabled,
}: SplitButtonProps) {
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="split-button"
      className="inline-flex shrink-0 items-center rounded-ds-primary-action"
    >
      <Button
        type="button"
        variant="secondary"
        size={size}
        disabled={disabled || actionDisabled}
        onClick={onClick}
        className="!rounded-e-none focus-visible:z-10 active:scale-100"
      >
        {icon}
        {label}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="secondary"
            size={size}
            buttonContent="icon-only"
            aria-label={menuLabel}
            disabled={disabled || menuDisabled}
            className="!rounded-s-none !border-s-ds-hairline-default-default focus-visible:z-10 active:scale-100"
          >
            <DsIcon icon={ChevronDown} aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">{children}</DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
