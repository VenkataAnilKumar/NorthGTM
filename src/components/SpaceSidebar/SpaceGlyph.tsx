// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DsText } from '@/components/ui/ds-text';
import { cn } from '@/lib/utils';

/** The letter a Space shows until it has an emoji of its own. */
export function spaceInitial(name: string): string {
  const first = Array.from(name.trim())[0];
  return first ? first.toLocaleUpperCase() : '?';
}

const EMOJI_SIZE_CLASS = {
  sm: '!text-ds-text-meta',
  md: '!text-ds-text-base',
  lg: '!text-ds-text-title',
} as const;

/**
 * What a Space tile shows: its chosen emoji, or the first letter of its name.
 * The tile itself belongs to each surface.
 */
export function SpaceGlyph({
  name,
  emoji,
  size = 'md',
}: {
  name: string;
  emoji: string | null;
  size?: keyof typeof EMOJI_SIZE_CLASS;
}) {
  if (emoji) {
    return (
      <span
        data-space-emoji
        className={cn('leading-none', EMOJI_SIZE_CLASS[size])}
      >
        {emoji}
      </span>
    );
  }
  return (
    <DsText as="span" role="meta" weight="semibold">
      {spaceInitial(name)}
    </DsText>
  );
}
