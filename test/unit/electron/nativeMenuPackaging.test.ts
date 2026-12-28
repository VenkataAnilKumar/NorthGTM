// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { describe, expect, it } from 'vitest';
import builderConfig from '../../../config/electron-builder.config.mjs';

describe('native menu packaging locales', () => {
  it('retains every supported Electron locale resource', () => {
    expect(builderConfig.electronLanguages).toEqual([
      'ar',
      'de',
      'en-US',
      'es',
      'fr',
      'it',
      'ja',
      'ko',
      'ru',
      'zh-CN',
      'zh-TW',
    ]);
  });

  it('advertises every supported macOS localization', () => {
    expect(builderConfig.mac.extendInfo.CFBundleLocalizations).toEqual([
      'ar',
      'de',
      'en',
      'es',
      'fr',
      'it',
      'ja',
      'ko',
      'ru',
      'zh-Hans',
      'zh-Hant',
    ]);
  });
});
