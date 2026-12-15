// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import type { LucideIcon } from 'lucide-react';
import type { Ref } from 'react';

/**
 * An empty collection: illustration, title, an optional description and up
 * to three actions. With `headingLevel`, the title is a heading that can take
 * focus (for example when the last item in a list is removed). A third
 * action sits after the second, styled like it.
 */
export default function HomeHubEmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionVariant = 'secondary',
  secondaryActionLabel,
  onSecondaryAction,
  tertiaryActionLabel,
  onTertiaryAction,
  headingLevel,
  headingRef,
  announce = true,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** `primary` when this is the view's main action. */
  actionVariant?: 'primary' | 'secondary';
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  tertiaryActionLabel?: string;
  onTertiaryAction?: () => void;
  headingLevel?: 'h2' | 'h3';
  headingRef?: Ref<HTMLHeadingElement>;
  /** Read the state out when it appears (`role="status"`). */
  announce?: boolean;
}) {
  const Heading = headingLevel;
  const titleText = (
    <DsText role="body-large" weight="semibold">
      {title}
    </DsText>
  );
  const hasPrimary = Boolean(actionLabel && onAction);
  const hasSecondary = Boolean(secondaryActionLabel && onSecondaryAction);
  const hasTertiary = Boolean(tertiaryActionLabel && onTertiaryAction);
  return (
    <div
      role={announce ? 'status' : undefined}
      className="flex flex-col items-center justify-center rounded-ds-card border border-x border-y border-solid border-ds-hairline-subtle-default bg-ds-neutral-subtle-default p-ds-32 text-center"
    >
      {icon ? (
        <DsIcon
          icon={icon}
          recipe="illustration"
          aria-hidden
          className="mb-ds-12 text-ds-ink-muted-default"
        />
      ) : null}
      {Heading ? (
        // DsText does not forward refs, so the focusable heading wraps it.
        <Heading ref={headingRef} tabIndex={-1} className="m-0 outline-none">
          {titleText}
        </Heading>
      ) : (
        titleText
      )}
      {description ? (
        <DsText
          as="p"
          role="base"
          className="m-0 mt-ds-8 text-ds-ink-muted-default"
        >
          {description}
        </DsText>
      ) : null}
      {hasPrimary || hasSecondary || hasTertiary ? (
        <div className="mt-ds-12 flex flex-wrap items-center justify-center gap-ds-control-gap">
          {hasPrimary ? (
            <Button
              type="button"
              variant={actionVariant}
              size="sm"
              className="rounded-full"
              onClick={onAction}
            >
              {actionLabel}
            </Button>
          ) : null}
          {hasSecondary ? (
            <Button
              type="button"
              variant={hasPrimary ? 'outline' : 'secondary'}
              size="sm"
              className="rounded-full"
              onClick={onSecondaryAction}
            >
              {secondaryActionLabel}
            </Button>
          ) : null}
          {hasTertiary ? (
            <Button
              type="button"
              variant={hasPrimary ? 'outline' : 'secondary'}
              size="sm"
              className="rounded-full"
              onClick={onTertiaryAction}
            >
              {tertiaryActionLabel}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
