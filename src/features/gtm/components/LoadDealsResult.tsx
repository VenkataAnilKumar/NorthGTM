// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { DsText } from '@/components/ui/ds-text';
import { useAuthStore } from '@/store/authStore';
import { useTranslation } from 'react-i18next';
import { skippedDealReason } from '../deals';
import type { DealExport, SkippedDeal } from '../types';
import { MissingDataLines } from './DigestView';

/** Who loads an export: the signed-in person, as for a HubSpot import. */
export function loadedBy(): string {
  const { username, email } = useAuthStore.getState();
  return username?.trim() || email || 'local-user';
}

/**
 * What a deals load stored: deals and pipelines, skipped rows, missing
 * amounts and close dates, and (CSV only) stages not marked yet. The
 * sentences are a polite live region.
 */
export function LoadResult({
  exportRecord,
  skipped,
  newStages = 0,
}: {
  exportRecord: DealExport;
  skipped: SkippedDeal[];
  newStages?: number;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-ds-12">
      <div role="status" className="flex flex-col gap-ds-4">
        <DsText as="p" role="base" className="m-0">
          {t('layout.gtm-deals-loaded', {
            count: exportRecord.deal_count,
            pipelines: t('layout.gtm-deals-pipeline-count', {
              count: exportRecord.pipeline_count,
            }),
          })}
        </DsText>
        {skipped.length > 0 ? (
          <DsText as="p" role="base" className="m-0">
            {t('layout.gtm-import-skipped', { count: skipped.length })}
          </DsText>
        ) : null}
        <MissingDataLines
          missingAmount={exportRecord.missing_amount}
          missingCloseDate={exportRecord.missing_close_date}
        />
        {newStages > 0 ? (
          <DsText as="p" role="base" className="m-0">
            {t('layout.gtm-deals-new-stages', { count: newStages })}
          </DsText>
        ) : null}
      </div>
      {skipped.length > 0 ? (
        <section
          aria-labelledby="gtm-deals-skipped-title"
          className="flex flex-col gap-ds-8"
        >
          <DsText
            as="h3"
            id="gtm-deals-skipped-title"
            role="base"
            weight="semibold"
            className="m-0"
          >
            {t('layout.gtm-import-skipped-title')}
          </DsText>
          <ul className="m-0 flex list-none flex-col gap-ds-4 p-0">
            {skipped.map((row) => (
              <li key={row.row}>
                <DsText role="base" className="m-0 break-all">
                  {t('layout.gtm-import-skipped-row', {
                    row: row.row,
                    reason: skippedDealReason(row, t),
                  })}
                </DsText>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
