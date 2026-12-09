// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useTranslation } from 'react-i18next';

export default function NotFound() {
  const { t } = useTranslation();
  console.log(window.location.href);
  return <div>{t('layout.not-found')}</div>;
}
