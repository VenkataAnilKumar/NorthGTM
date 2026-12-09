// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Centered message in place of a Session, with optional actions. */
export function SessionWindowNotice({
  icon,
  title,
  description,
  actions,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div
      role="status"
      className="flex h-full min-h-0 w-full flex-1 flex-col items-center justify-center gap-ds-stack-related p-ds-panel-inset text-center"
    >
      <DsIcon
        icon={icon}
        recipe="illustration"
        illustrationSize={32}
        className="text-ds-ink-muted-default"
        aria-hidden
      />
      <DsText as="p" role="body-large" weight="semibold">
        {title}
      </DsText>
      {description ? (
        <DsText as="p" role="base" className="text-ds-ink-muted-default">
          {description}
        </DsText>
      ) : null}
      {actions ? (
        <div className="flex flex-wrap items-center justify-center gap-ds-control-gap">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
