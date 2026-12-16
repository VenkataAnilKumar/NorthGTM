// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import ConfirmModal from '@/components/ui/alertDialog';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Asks before an imported account with no runs is removed. It closes on
 * Remove; the caller removes the account and moves focus on.
 */
export default function RemoveAccountConfirm({
  domain,
  onClose,
  onConfirm,
  contactCount = 0,
  campaignCount = 0,
}: {
  /** The account to remove; the dialog is open while this is set. */
  domain: string | null;
  onClose: () => void;
  onConfirm: () => void;
  /** Its stored HubSpot contacts, which are deleted with it. */
  contactCount?: number;
  /** Campaigns that hold it; it leaves them too (C-3). */
  campaignCount?: number;
}) {
  const { t } = useTranslation();
  // The title keeps its domain while the dialog animates out.
  const [shown, setShown] = useState(domain);
  if (domain !== null && domain !== shown) setShown(domain);
  return (
    <ConfirmModal
      isOpen={domain !== null}
      onClose={onClose}
      onConfirm={onConfirm}
      title={t('layout.gtm-remove-title', { domain: shown ?? '' })}
      message={[
        contactCount > 0
          ? t('layout.gtm-remove-body-contacts', { count: contactCount })
          : t('layout.gtm-remove-body'),
        ...(campaignCount > 0
          ? [t('layout.gtm-remove-body-campaigns', { count: campaignCount })]
          : []),
      ].join(' ')}
      confirmText={t('layout.gtm-remove')}
      cancelText={t('layout.cancel')}
      confirmVariant="primary"
      confirmTone="error"
    />
  );
}
