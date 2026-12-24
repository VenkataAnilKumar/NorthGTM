// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import i18n, { LocaleEnum, switchLanguage } from '@/i18n';
import { afterEach, describe, expect, it } from 'vitest';

describe("the page's language", () => {
  afterEach(() => switchLanguage(LocaleEnum.English));

  it('is the one the app shows, from the start and after a change', () => {
    expect(document.documentElement.lang).toBe(i18n.language);
    switchLanguage(LocaleEnum.German);
    expect(document.documentElement.lang).toBe('de');
  });
});
