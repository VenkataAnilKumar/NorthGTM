// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import * as SwitchPrimitives from '@radix-ui/react-switch';
import * as React from 'react';

import { cn } from '@/lib/utils';
import { DS_FOCUS_RING } from './semanticProps';
import { mergeAliasStyles, switchTokenAliases } from './tokenAliases';

export type SwitchSize = 'default' | 'sm';
export type SwitchVariant = 'default' | 'solid' | 'outline';

type SwitchProps = React.ComponentPropsWithoutRef<
  typeof SwitchPrimitives.Root
> & {
  size?: SwitchSize;
  variant?: SwitchVariant;
};

const sizeClasses = {
  default: {
    root: 'h-6 w-11',
    thumb: 'h-5 w-5 data-[state=checked]:translate-x-5',
  },
  sm: {
    root: 'h-4 w-8',
    thumb: 'h-3 w-3 data-[state=checked]:translate-x-4',
  },
};

const variantClasses: Record<SwitchVariant, { root: string; thumb: string }> = {
  default: {
    root: 'border-transparent data-[state=checked]:bg-ds-bg-success-default-default data-[state=unchecked]:bg-ds-neutral-subtle-default',
    thumb:
      'data-[state=checked]:bg-ds-success-indicator-on-default data-[state=unchecked]:bg-ds-neutral-strong-default',
  },
  solid: {
    root: 'border-transparent data-[state=checked]:bg-ds-bg-success-default-default data-[state=unchecked]:bg-ds-neutral-default-default',
    thumb:
      'data-[state=checked]:bg-ds-success-indicator-on-default data-[state=unchecked]:bg-ds-neutral-strong-default',
  },
  outline: {
    root: 'data-[state=checked]:bg-ds-bg-success-default-default data-[state=checked]:border-ds-border-success-default-default data-[state=unchecked]:bg-ds-neutral-default-default data-[state=unchecked]:border-ds-hairline-default-default',
    thumb:
      'data-[state=checked]:bg-ds-success-indicator-on-default data-[state=unchecked]:bg-ds-neutral-strong-default',
  },
};

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  SwitchProps
>(
  (
    { className, size = 'default', variant = 'default', style, ...props },
    ref
  ) => (
    <SwitchPrimitives.Root
      className={cn(
        'peer inline-flex shrink-0 cursor-pointer items-center rounded-ds-circle border-2 border-x-2 border-y-2 transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        DS_FOCUS_RING,
        'focus-visible:ring-offset-ds-neutral-subtle-default',
        sizeClasses[size].root,
        variantClasses[variant].root,
        className
      )}
      style={mergeAliasStyles(switchTokenAliases, style)}
      {...props}
      ref={ref}
    >
      <SwitchPrimitives.Thumb
        className={cn(
          'pointer-events-none block rounded-ds-circle shadow-ds-elevation-control ring-0 transition-transform data-[state=unchecked]:translate-x-0 motion-reduce:transition-none',
          sizeClasses[size].thumb,
          variantClasses[variant].thumb
        )}
      />
    </SwitchPrimitives.Root>
  )
);
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
