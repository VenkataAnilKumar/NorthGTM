// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export enum LocaleEnum {
  SimplifiedChinese = 'zh-Hans',
  TraditionalChinese = 'zh-Hant',
  English = 'en-US',
  German = 'de',
  Korean = 'ko',
  Japanese = 'ja',
  French = 'fr',
  Russian = 'ru',
  Italian = 'it',
  Arabic = 'ar',
  Spanish = 'es',
}

const BASE_LANGUAGE_LOCALES: Readonly<Record<string, LocaleEnum>> = {
  ar: LocaleEnum.Arabic,
  de: LocaleEnum.German,
  es: LocaleEnum.Spanish,
  fr: LocaleEnum.French,
  it: LocaleEnum.Italian,
  ja: LocaleEnum.Japanese,
  ko: LocaleEnum.Korean,
  ru: LocaleEnum.Russian,
};

/**
 * Resolves persisted and browser language tags to one of NorthGTM's canonical
 * resource codes. Matching is case-insensitive and accepts underscore tags.
 */
export function resolveLocale(
  language: string | null | undefined,
  fallback: LocaleEnum = LocaleEnum.English
): LocaleEnum {
  const normalized = language?.trim().replaceAll('_', '-').toLowerCase();
  if (!normalized) return fallback;

  if (normalized === 'zh-hans' || normalized.startsWith('zh-hans-')) {
    return LocaleEnum.SimplifiedChinese;
  }
  if (normalized === 'zh-hant' || normalized.startsWith('zh-hant-')) {
    return LocaleEnum.TraditionalChinese;
  }

  const [base, region] = normalized.split('-');
  if (base === 'en') return LocaleEnum.English;
  if (base === 'zh') {
    if (region === 'cn' || region === 'sg') {
      return LocaleEnum.SimplifiedChinese;
    }
    if (region === 'tw' || region === 'hk' || region === 'mo') {
      return LocaleEnum.TraditionalChinese;
    }
    return fallback;
  }

  return BASE_LANGUAGE_LOCALES[base] ?? fallback;
}
