// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { getAuthStore } from '@/store/authStore';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { LocaleEnum, resolveLocale } from './locale';
import { resources } from './locales';

export { LocaleEnum, resolveLocale } from './locale';

const { language } = getAuthStore();

const systemLanguage = resolveLocale(navigator.language);
const initialLanguage =
  language && language !== 'system'
    ? resolveLocale(language, systemLanguage)
    : systemLanguage;

// Screen readers choose their voice by it.
i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language;
});

i18n.use(initReactI18next).init({
  resources,
  fallbackLng: LocaleEnum.English,
  lng: initialLanguage,
  interpolation: {
    escapeValue: false,
  },
});

export const switchLanguage = (lang: LocaleEnum) => {
  console.log('switchLanguage', lang);
  i18n.changeLanguage(lang);
  getAuthStore().setLanguage(lang);
};

export default i18n;
