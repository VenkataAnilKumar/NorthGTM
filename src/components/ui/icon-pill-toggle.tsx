// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { DsIcon } from './ds-icon';

export interface IconPillToggleOption<T extends string = string> {
  value: T;
  label: string;
  icon: LucideIcon;
}

export interface IconPillToggleProps<T extends string = string> {
  value: T;
  options: readonly IconPillToggleOption<T>[];
  onValueChange: (value: T) => void;
  /** Unique id for the sliding thumb when multiple pills mount. */
  layoutId?: string;
  className?: string;
  /** Accessible name for the radiogroup. */
  'aria-label'?: string;
}

/**
 * Compact icon segmented control with a sliding pill thumb.
 * Pass `className="w-full"` for a full-width track; options share space evenly.
 */
export function IconPillToggle<T extends string>({
  value,
  options,
  onValueChange,
  layoutId = 'icon-pill-toggle',
  className,
  'aria-label': ariaLabel,
}: IconPillToggleProps<T>) {
  const fullWidth =
    typeof className === 'string' && /\bw-full\b/.test(className);

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex shrink-0 items-center rounded-ds-field border-0 border-x-0 border-y-0 bg-ds-neutral-strong-default p-0.5 shadow-none ring-0',
        fullWidth && 'flex w-full',
        className
      )}
    >
      {options.map((option) => {
        const selected = value === option.value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.label}
            title={option.label}
            onClick={() => onValueChange(option.value)}
            className={cn(
              'relative z-0 flex h-7 items-center justify-center rounded-ds-primary-action transition-colors outline-none',
              fullWidth ? 'min-w-0 flex-1' : 'w-7',
              'focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ds-hairline-subtle-default',
              selected
                ? 'text-ds-ink-default-default'
                : 'text-ds-ink-muted-default hover:text-ds-ink-default-default'
            )}
          >
            {selected ? (
              <motion.span
                layoutId={`${layoutId}-thumb`}
                className="absolute inset-0 rounded-ds-primary-action bg-ds-neutral-subtle-default shadow-sm"
                transition={{
                  type: 'spring',
                  stiffness: 420,
                  damping: 32,
                  mass: 0.4,
                }}
                aria-hidden
              />
            ) : null}
            <DsIcon
              icon={Icon}
              recipe="main-compact"
              className="relative z-10"
            />
          </button>
        );
      })}
    </div>
  );
}
