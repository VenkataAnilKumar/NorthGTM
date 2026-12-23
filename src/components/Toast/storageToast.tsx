// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { SITE_URL } from '@/lib';
import i18n from 'i18next';
import { toast } from 'sonner';

export function showStorageToast() {
  toast(
    <div>
      {i18n.t(
        'chat.your-cloud-storage-has-reached-the-limit-of-your-current-plan'
      )}{' '}
      {i18n.t('chat.please', { defaultValue: 'Please' })}{' '}
      <a
        className="cursor-pointer underline"
        onClick={() => (window.location.href = `${SITE_URL}/pricing`)}
      >
        {i18n.t('chat.upgrade')}
      </a>{' '}
      {i18n.t(
        'chat.your-account-or-switch-to-a-self-hosted-model-and-api-in'
      )}{' '}
    </div>,
    {
      id: 'northgtm-storage',
      duration: Infinity,
      closeButton: true,
    }
  );
}
