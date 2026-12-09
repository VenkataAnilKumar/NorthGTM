// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * The emoji lists the Space emoji picker reads. The build copies them out of
 * the `emojibase-data` package into the app, so the picker works offline.
 * Shared by the build (which copies the files) and the picker (which reads
 * them), so the two cannot drift apart.
 */

/** The package the lists come from. Its version is pinned in package.json. */
export const EMOJI_DATA_PACKAGE = 'emojibase-data';

/** The folder beside index.html that holds one folder per language. */
export const EMOJI_DATA_DIR = 'emojibase';

/** The picker's search languages. An app language without one uses English. */
export const EMOJI_DATA_LOCALES = [
  'en',
  'de',
  'es',
  'fr',
  'it',
  'ja',
  'ko',
  'ru',
  'zh',
  'zh-hant',
] as const;

export type EmojiDataLocale = (typeof EMOJI_DATA_LOCALES)[number];

/** The files the picker reads for each language. */
export const EMOJI_DATA_FILES = ['data.json', 'messages.json'] as const;
