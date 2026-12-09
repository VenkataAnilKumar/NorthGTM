// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export const NATIVE_MENU_LOCALE_CHANNEL = 'native-menu:set-locale' as const;

export const NATIVE_MENU_LOCALES = [
  'en-US',
  'zh-Hans',
  'zh-Hant',
  'de',
  'ko',
  'ja',
  'fr',
  'ru',
  'it',
  'ar',
  'es',
] as const;

export type NativeMenuLocale = (typeof NATIVE_MENU_LOCALES)[number];

export function isNativeMenuLocale(value: unknown): value is NativeMenuLocale {
  return (
    typeof value === 'string' &&
    (NATIVE_MENU_LOCALES as readonly string[]).includes(value)
  );
}

export function normalizeNativeMenuLocale(
  value: unknown
): NativeMenuLocale | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().replaceAll('_', '-').toLowerCase();
  if (normalized.startsWith('zh')) {
    return /(?:hant|tw|hk|mo)/.test(normalized) ? 'zh-Hant' : 'zh-Hans';
  }
  if (normalized.startsWith('en')) return 'en-US';

  const language = normalized.split('-')[0];
  return isNativeMenuLocale(language) ? language : null;
}
