// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';
import * as React from 'react';

export type DsTextRole =
  'meta' | 'base' | 'body-large' | 'title' | 'section' | 'page' | 'display';

export type DsCodeRole = 'small' | 'base' | 'large';
export type DsTextChannel = 'text' | 'code';

const TEXT_ROLE_CLASS: Record<DsTextRole, string> = {
  meta: '!text-ds-text-meta',
  base: '!text-ds-text-base',
  'body-large': '!text-ds-text-body-large',
  title: '!text-ds-text-title',
  section: '!text-ds-text-section',
  page: '!text-ds-text-page',
  display: '!text-ds-text-display',
};

const CODE_ROLE_CLASS: Record<DsCodeRole, string> = {
  small: '!text-ds-code-small',
  base: '!text-ds-code-base',
  large: '!text-ds-code-large',
};

const DEFAULT_TEXT_ELEMENT: Record<
  DsTextRole,
  keyof React.JSX.IntrinsicElements
> = {
  meta: 'span',
  base: 'p',
  'body-large': 'p',
  title: 'h3',
  section: 'h2',
  page: 'h1',
  display: 'p',
};

export type DsTextProps<T extends React.ElementType = 'p'> = {
  as?: T;
  /** Typography role. This is not the ARIA `role` attribute. */
  role?: DsTextRole | DsCodeRole;
  channel?: DsTextChannel;
  /** The title typeface. It has one weight and starts at the `title` size. */
  serif?: boolean;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  className?: string;
  children?: React.ReactNode;
} & Omit<React.ComponentPropsWithoutRef<T>, 'as' | 'role' | 'children'>;

function resolveCodeRole(role: DsTextRole | DsCodeRole): DsCodeRole {
  return role === 'small' || role === 'large' ? role : 'base';
}

function resolveTextRole(role: DsTextRole | DsCodeRole): DsTextRole {
  return role in TEXT_ROLE_CLASS ? (role as DsTextRole) : 'base';
}

export function DsText<T extends React.ElementType = 'p'>({
  as,
  role = 'base',
  channel = 'text',
  serif = false,
  weight,
  className,
  children,
  ...props
}: DsTextProps<T>) {
  const textRole = resolveTextRole(role);
  const Comp = (as ??
    (channel === 'code'
      ? 'code'
      : DEFAULT_TEXT_ELEMENT[textRole])) as React.ElementType;
  const roleClass =
    channel === 'code'
      ? CODE_ROLE_CLASS[resolveCodeRole(role)]
      : TEXT_ROLE_CLASS[textRole];
  const weightClass =
    serif || weight === 'regular'
      ? 'font-regular'
      : weight === 'medium'
        ? 'font-medium'
        : weight === 'semibold'
          ? 'font-semibold'
          : weight === 'bold'
            ? 'font-bold'
            : null;

  return (
    <Comp
      className={cn(
        'm-0',
        channel === 'code' ? 'font-code' : serif ? 'font-serif' : 'font-text',
        roleClass,
        weightClass,
        className
      )}
      {...props}
    >
      {children}
    </Comp>
  );
}
