// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

export type ConnectorSourceTagKind = 'open' | 'builtin' | 'local' | 'remote';

const sourceTagClasses: Record<ConnectorSourceTagKind, string> = {
  open: 'bg-ds-category-blue-background-default text-ds-category-blue-text-strong',
  builtin:
    'bg-ds-category-purple-background-default text-ds-category-purple-text-strong',
  local:
    'bg-ds-category-teal-background-default text-ds-category-teal-text-strong',
  remote:
    'bg-ds-category-indigo-background-default text-ds-category-indigo-text-strong',
};

export default function ConnectorSourceTag({
  kind,
  children,
  className,
}: {
  kind: ConnectorSourceTagKind;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        'w-max shrink-0 whitespace-nowrap',
        sourceTagClasses[kind],
        className
      )}
    >
      {children}
    </Badge>
  );
}
