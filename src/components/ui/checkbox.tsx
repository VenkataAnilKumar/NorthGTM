// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DsIcon } from '@/components/ui/ds-icon';
import * as CheckboxPrimitives from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';
import * as React from 'react';

import { cn } from '@/lib/utils';
import { DS_FOCUS_RING } from './semanticProps';
import { checkboxTokenAliases, mergeAliasStyles } from './tokenAliases';

export type CheckboxProps = React.ComponentPropsWithoutRef<
  typeof CheckboxPrimitives.Root
> & {
  iconClassName?: string;
};

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitives.Root>,
  CheckboxProps
>(({ className, style, iconClassName, ...props }, ref) => (
  <CheckboxPrimitives.Root
    ref={ref}
    className={cn(
      'group/checkbox peer size-ds-icon-md shrink-0 rounded-ds-4 border border-x border-y border-solid border-ds-hairline-default-default bg-ds-neutral-default-default transition-colors hover:border-ds-hairline-strong-default disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-ds-border-success-default-default data-[state=checked]:bg-ds-bg-success-default-default',
      DS_FOCUS_RING,
      className
    )}
    style={mergeAliasStyles(checkboxTokenAliases, style)}
    {...props}
  >
    <CheckboxPrimitives.Indicator className="flex items-center justify-center">
      <DsIcon
        icon={Check}
        recipe="main-compact"
        className={cn(
          'shrink-0 group-data-[state=checked]/checkbox:!text-ds-success-indicator-on-default',
          iconClassName
        )}
      />
    </CheckboxPrimitives.Indicator>
  </CheckboxPrimitives.Root>
));
Checkbox.displayName = CheckboxPrimitives.Root.displayName;

export { Checkbox };
