// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import {
  SettingsRow,
  SettingsRowGroup,
} from '@/components/Settings/SettingsRowGroup';
import SettingsSectionPage from '@/components/Settings/SettingsSectionPage';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DsText } from '@/components/ui/ds-text';
import { Skeleton } from '@/components/ui/skeleton';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useSpaceUsages, type SpaceUsage } from '../usage';
import { useGtmSpaces } from './GtmSpaceSwitcher';

interface Figure {
  key: string;
  label: string;
  value: number;
}

function Figures({ figures }: { figures: Figure[] }) {
  return (
    <dl className="m-0 flex flex-wrap gap-x-ds-24 gap-y-ds-8">
      {figures.map((figure) => (
        <div key={figure.key} className="flex min-w-0 flex-col">
          <DsText as="dt" role="meta" className="text-ds-ink-muted-default">
            {figure.label}
          </DsText>
          <DsText
            as="dd"
            role="body-large"
            weight="semibold"
            className="m-0 tabular-nums"
          >
            {figure.value}
          </DsText>
        </div>
      ))}
    </dl>
  );
}

function SpaceUsageRows({
  usage,
  accountsDescription,
}: {
  usage: SpaceUsage;
  accountsDescription: string;
}) {
  const { t } = useTranslation();
  return (
    <SettingsRowGroup>
      <SettingsRow
        title={t('layout.gtm-usage-accounts')}
        description={accountsDescription}
        action={
          <DsText role="body-large" weight="semibold" className="tabular-nums">
            {usage.accounts}
          </DsText>
        }
      />
      <SettingsRow
        title={t('layout.gtm-usage-runs')}
        description={t('layout.gtm-usage-runs-total', {
          count: usage.runs.total,
        })}
      >
        <Figures
          figures={[
            {
              key: 'completed',
              label: t('layout.gtm-usage-run-completed'),
              value: usage.runs.completed,
            },
            {
              key: 'running',
              label: t('layout.gtm-usage-run-running'),
              value: usage.runs.running,
            },
            {
              key: 'failed',
              label: t('layout.gtm-usage-run-failed'),
              value: usage.runs.failed,
            },
            {
              key: 'cancelled',
              label: t('layout.gtm-usage-run-cancelled'),
              value: usage.runs.cancelled,
            },
          ]}
        />
      </SettingsRow>
      <SettingsRow
        title={t('layout.gtm-usage-drafts')}
        description={t('layout.gtm-usage-drafts-total', {
          count: usage.drafts.total,
        })}
      >
        <Figures
          figures={[
            {
              key: 'pending',
              label: t('layout.gtm-usage-draft-pending'),
              value: usage.drafts.pending,
            },
            {
              key: 'approved',
              label: t('layout.gtm-usage-draft-approved'),
              value: usage.drafts.approved,
            },
            {
              key: 'rejected',
              label: t('layout.gtm-usage-draft-rejected'),
              value: usage.drafts.rejected,
            },
          ]}
        />
      </SettingsRow>
    </SettingsRowGroup>
  );
}

interface UsageSectionProps {
  headingId: string;
  name: string;
  data: SpaceUsage | undefined;
  error: string | undefined;
  loading: boolean;
  accountsDescription: string;
  onRetry: () => void;
}

function UsageSection({
  headingId,
  name,
  data,
  error,
  loading,
  accountsDescription,
  onRetry,
}: UsageSectionProps) {
  const { t } = useTranslation();
  return (
    <section
      aria-labelledby={headingId}
      aria-busy={loading && !data}
      className="flex flex-col gap-ds-stack-related"
    >
      <DsText
        as="h2"
        id={headingId}
        role="title"
        weight="semibold"
        className="m-0 truncate"
        title={name}
      >
        {name}
      </DsText>
      {data ? (
        <SpaceUsageRows
          usage={data}
          accountsDescription={accountsDescription}
        />
      ) : error ? (
        <Alert tone="error">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-ds-12">
            <span>{t('layout.gtm-usage-load-error', { message: error })}</span>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              {t('layout.gtm-retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div role="status" aria-label={t('layout.gtm-usage-loading')}>
          <Skeleton className="h-ds-control-xl w-full" />
        </div>
      )}
    </section>
  );
}

/**
 * Settings > Usage: what each Space has used, counted on this device from
 * the Brain's GTM store, then No Space when it has any runs. The local
 * version of the hosted credits card.
 */
export default function GtmUsage() {
  const { t } = useTranslation();
  const ids = useId();
  const spaces = useGtmSpaces();
  const usage = useSpaceUsages(spaces.map((space) => space.id));
  const retry = () => void usage.reload();
  const noSpace = usage.noSpace;

  return (
    <SettingsSectionPage className="gap-ds-24 py-ds-24">
      <DsText as="p" role="base" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-usage-description')}
      </DsText>
      {spaces.length === 0 ? (
        <DsText as="p" role="base" className="m-0">
          {t('layout.gtm-usage-no-spaces')}
        </DsText>
      ) : (
        spaces.map((space, index) => (
          <UsageSection
            key={space.id}
            headingId={`${ids}-space-${index}`}
            name={space.name.trim() || t('layout.spaces-untitled')}
            data={usage.bySpace[space.id]}
            error={usage.errors[space.id]}
            loading={usage.loading}
            accountsDescription={t('layout.gtm-usage-accounts-description')}
            onRetry={retry}
          />
        ))
      )}
      {(noSpace && noSpace.runs.total > 0) || usage.noSpaceError ? (
        <UsageSection
          headingId={`${ids}-no-space`}
          name={t('layout.gtm-no-space-title')}
          data={noSpace ?? undefined}
          error={usage.noSpaceError ?? undefined}
          loading={usage.loading}
          accountsDescription={t(
            'layout.gtm-usage-no-space-accounts-description'
          )}
          onRetry={retry}
        />
      ) : null}
    </SettingsSectionPage>
  );
}
