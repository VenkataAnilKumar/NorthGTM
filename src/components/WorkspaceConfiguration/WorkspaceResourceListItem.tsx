// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { cn } from '@/lib/utils';
import { ChevronRight, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';

interface WorkspaceResourceListItemProps {
  title: ReactNode;
  subtitle?: ReactNode;
  meta?: ReactNode;
  leading?: ReactNode;
  editLabel: string;
  deleteLabel?: string;
  onEdit: () => void;
  onDelete?: () => void;
  className?: string;
}

export function WorkspaceResourceListItem({
  title,
  subtitle,
  meta,
  leading,
  editLabel,
  deleteLabel,
  onEdit,
  onDelete,
  className,
}: WorkspaceResourceListItemProps) {
  return (
    <div
      data-workspace-resource-list-item
      className={cn(
        'flex w-full min-w-0 items-center gap-2 rounded-ds-card bg-ds-neutral-subtle-default px-3 py-2',
        className
      )}
    >
      <button
        type="button"
        aria-label={editLabel}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-ds-compact-control px-1 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ds-ring-focus"
        onClick={onEdit}
      >
        {leading ? (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-compact-control bg-ds-neutral-default-default text-ds-ink-default-default">
            {leading}
          </span>
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-ds-text-base font-bold text-ds-ink-default-default">
            {title}
          </span>
          {subtitle ? (
            <span className="mt-0.5 block truncate text-ds-text-meta text-ds-ink-muted-default">
              {subtitle}
            </span>
          ) : null}
        </span>
        {meta ? (
          <span className="hidden shrink-0 text-ds-text-meta font-medium text-ds-ink-muted-default sm:inline">
            {meta}
          </span>
        ) : null}
        <DsIcon
          icon={ChevronRight}
          className="shrink-0 text-ds-ink-muted-default"
          aria-hidden
        />
      </button>
      {onDelete && deleteLabel ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          buttonContent="icon-only"
          aria-label={deleteLabel}
          onClick={onDelete}
        >
          <DsIcon icon={Trash2} aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}
