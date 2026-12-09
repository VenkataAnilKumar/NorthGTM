// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

const EMOJI_PATTERN = /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u;
const MAX_EMOJI_LENGTH = 32;

/** A Space's chosen emoji, ignoring anything that isn't one. */
export function spaceEmoji(
  space: { metadata?: { emoji?: unknown } | null } | null | undefined
): string | null {
  const emoji = space?.metadata?.emoji;
  return typeof emoji === 'string' &&
    emoji.length <= MAX_EMOJI_LENGTH &&
    EMOJI_PATTERN.test(emoji)
    ? emoji
    : null;
}
