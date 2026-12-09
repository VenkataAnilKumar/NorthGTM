// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { LocaleEnum, resolveLocale } from '@/i18n/locale';
import { describe, expect, it } from 'vitest';

describe('resolveLocale', () => {
  it.each(['en', 'en-US', 'EN-gb', 'en_AU'])(
    'maps %s to canonical English',
    (language) => {
      expect(resolveLocale(language)).toBe(LocaleEnum.English);
    }
  );

  it.each(['zh-Hans', 'ZH_hans', 'zh-CN', 'zh-SG'])(
    'maps %s to Simplified Chinese',
    (language) => {
      expect(resolveLocale(language)).toBe(LocaleEnum.SimplifiedChinese);
    }
  );

  it.each(['zh-Hant', 'ZH_hant', 'zh-TW', 'zh-HK', 'zh-MO'])(
    'maps %s to Traditional Chinese',
    (language) => {
      expect(resolveLocale(language)).toBe(LocaleEnum.TraditionalChinese);
    }
  );

  it.each([
    ['de-DE', LocaleEnum.German],
    ['es-MX', LocaleEnum.Spanish],
    ['fr-CA', LocaleEnum.French],
    ['it-IT', LocaleEnum.Italian],
    ['ja-JP', LocaleEnum.Japanese],
    ['ko-KR', LocaleEnum.Korean],
    ['ru-RU', LocaleEnum.Russian],
    ['ar-SA', LocaleEnum.Arabic],
  ])(
    'maps supported regional tag %s by base language',
    (language, expected) => {
      expect(resolveLocale(language)).toBe(expected);
    }
  );

  it('uses the supplied fallback for empty and unsupported tags', () => {
    expect(resolveLocale(undefined, LocaleEnum.German)).toBe(LocaleEnum.German);
    expect(resolveLocale('pt-BR', LocaleEnum.French)).toBe(LocaleEnum.French);
    expect(resolveLocale('zh', LocaleEnum.TraditionalChinese)).toBe(
      LocaleEnum.TraditionalChinese
    );
  });
});
