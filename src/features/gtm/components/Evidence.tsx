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

import { Card } from '@/components/ui/card';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Tag } from '@/components/ui/tag';
import { Check, ExternalLink, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  CheckResult,
  Draft,
  ResearchBrief,
  ReviewStatus,
  RunState,
  Source,
} from '../types';

/** "claims_cited" → "Claims cited": check names are backend identifiers. */
export function humanizeCheckName(name: string): string {
  const spaced = name.replace(/[_-]+/g, ' ').trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Translation keys for the checks the Brain runs, by check name. */
const CHECK_LABEL_KEYS: Record<string, string> = {
  claims_cited: 'layout.gtm-check-claims-cited',
  no_banned_phrases: 'layout.gtm-check-no-banned-phrases',
  merge_fields_filled: 'layout.gtm-check-merge-fields-filled',
  recipient_not_human_owned: 'layout.gtm-check-recipient-not-human-owned',
  length: 'layout.gtm-check-length',
};

/**
 * The visible label of a check. Known checks are translated; a check the UI
 * does not know yet falls back to its name in words.
 */
export function useCheckLabel() {
  const { t } = useTranslation();
  return (name: string): string => {
    const key = Object.hasOwn(CHECK_LABEL_KEYS, name)
      ? CHECK_LABEL_KEYS[name]
      : null;
    return key ? t(key) : humanizeCheckName(name);
  };
}

export function useFormatTime() {
  const { i18n } = useTranslation();
  return (iso: string | null | undefined): string => {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat(i18n.language, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  };
}

export function RunStatusTag({ state }: { state: RunState }) {
  const { t } = useTranslation();
  // Same families as the shared run statuses: running is information,
  // cancelled is neutral (`status-cancelled` in tone.assignment.json).
  const tone =
    state === 'completed'
      ? 'success'
      : state === 'failed'
        ? 'error'
        : state === 'cancelled'
          ? 'neutral'
          : 'information';
  return (
    <Tag
      size="xs"
      variant="primary"
      emphasis="default"
      tone={tone}
      text={t(`layout.gtm-run-${state}`)}
    />
  );
}

/** A draft's review status: Pending, Approved or Rejected. */
export function ReviewStatusTag({ status }: { status: ReviewStatus }) {
  const { t } = useTranslation();
  return (
    <Tag
      size="xs"
      variant="primary"
      emphasis="default"
      tone={
        status === 'approved'
          ? 'success'
          : status === 'rejected'
            ? 'error'
            : // Pending is a status, so information (status-pending).
              'information'
      }
      text={t(`layout.gtm-filter-${status}`)}
    />
  );
}

/** One row per check, passed or failed, so a reviewer sees the whole result. */
export function CheckList({ checks }: { checks: CheckResult[] }) {
  const { t } = useTranslation();
  const checkLabel = useCheckLabel();
  return (
    <ul
      aria-label={t('layout.gtm-checks-title')}
      className="m-0 flex list-none flex-col gap-ds-8 p-0"
    >
      {checks.map((check) => (
        <li key={check.name} className="flex items-start gap-ds-8">
          <DsIcon
            icon={check.passed ? Check : X}
            className="mt-0.5"
            aria-hidden
          />
          <div className="flex min-w-0 flex-1 flex-col gap-ds-4">
            <div className="flex flex-wrap items-center gap-ds-8">
              <DsText role="base" weight="medium" className="m-0">
                {checkLabel(check.name)}
              </DsText>
              <Tag
                size="xs"
                variant="primary"
                emphasis="default"
                tone={check.passed ? 'success' : 'error'}
                text={t(
                  check.passed
                    ? 'layout.gtm-check-passed'
                    : 'layout.gtm-check-failed'
                )}
              />
            </div>
            {check.detail ? (
              <DsText role="meta" className="m-0 text-ds-ink-muted-default">
                {check.detail}
              </DsText>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * Source URLs come from retrieved web content, so only http(s) may become a
 * link; anything else (javascript:, data:, malformed) is shown as plain text.
 */
export function isSafeHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

function SourceLink({ source }: { source: Source }) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  return (
    <li className="flex flex-col gap-ds-4">
      <div className="flex flex-wrap items-center gap-ds-8">
        <Tag
          size="xs"
          variant="outline"
          emphasis="default"
          tone="neutral"
          text={t(`layout.gtm-origin-${source.origin}`)}
        />
        <DsText role="base" weight="medium" className="m-0">
          {source.title}
        </DsText>
      </div>
      <div className="flex flex-wrap items-center gap-x-ds-8 text-ds-ink-muted-default">
        {source.url && !isSafeHttpUrl(source.url) ? (
          <span className="min-w-0 text-ds-text-meta break-all">
            {source.url}
          </span>
        ) : source.url ? (
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('layout.gtm-source-open', { title: source.title })}
            className="inline-flex min-w-0 items-center gap-ds-4 text-ds-text-meta break-all text-ds-text-status-splitting-strong-default underline"
          >
            {source.url}
            <DsIcon icon={ExternalLink} recipe="main-compact" aria-hidden />
          </a>
        ) : null}
        <DsText role="meta" className="m-0">
          {t('layout.gtm-source-retrieved', {
            time: formatTime(source.retrieved_at),
          })}
        </DsText>
      </div>
    </li>
  );
}

/**
 * The research brief: every claim with the sources it cites, claims that cite
 * nothing marked as unsupported, and what the agent could not find out.
 */
export function BriefView({ brief }: { brief: ResearchBrief }) {
  const { t } = useTranslation();
  const sourcesById = new Map(brief.sources.map((s) => [s.id, s]));
  return (
    <div className="flex flex-col gap-ds-16">
      <Card className="flex flex-col gap-ds-12 p-ds-card-inset">
        <DsText as="h3" role="title" weight="semibold" className="m-0">
          {t('layout.gtm-claims-title')}
        </DsText>
        {brief.claims.length === 0 ? (
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-claims-empty')}
          </DsText>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-ds-12 p-0">
            {brief.claims.map((claim) => {
              const cited = claim.source_ids
                .map((id) => sourcesById.get(id))
                .filter((s): s is Source => Boolean(s));
              const supported = cited.length > 0;
              return (
                <li
                  key={claim.id}
                  data-supported={supported}
                  className="flex flex-col gap-ds-8"
                >
                  <div className="flex flex-wrap items-start gap-ds-8">
                    <Tag
                      size="xs"
                      variant="primary"
                      emphasis="default"
                      // Information, not warning: a claim without a source
                      // is a fact to weigh, and the claims check blocks it.
                      tone={supported ? 'success' : 'information'}
                      text={t(
                        supported
                          ? 'layout.gtm-claim-supported'
                          : 'layout.gtm-claim-unsupported'
                      )}
                    />
                    <DsText role="base" className="m-0 min-w-0 flex-1">
                      {claim.text}
                    </DsText>
                  </div>
                  {supported ? (
                    <ul className="m-0 flex list-none flex-col gap-ds-8 border-0 border-x-0 border-y-0 border-s border-solid border-ds-hairline-subtle-default p-0 ps-ds-12">
                      {cited.map((source) => (
                        <SourceLink key={source.id} source={source} />
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card className="flex flex-col gap-ds-12 p-ds-card-inset">
        <DsText as="h3" role="title" weight="semibold" className="m-0">
          {t('layout.gtm-unknowns-title')}
        </DsText>
        {brief.unknowns.length === 0 ? (
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-unknowns-empty')}
          </DsText>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-ds-8 p-0">
            {brief.unknowns.map((unknown) => (
              <li key={unknown.topic} className="flex flex-col gap-ds-4">
                <DsText role="base" weight="medium" className="m-0">
                  {unknown.topic}
                </DsText>
                <DsText role="meta" className="m-0 text-ds-ink-muted-default">
                  {unknown.note}
                </DsText>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** The draft as a reviewer reads it: channel, subject, body, claims used. */
export function DraftView({ draft }: { draft: Draft }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-ds-8">
      <div className="flex flex-wrap items-center gap-ds-8">
        <Tag
          size="xs"
          variant="outline"
          emphasis="default"
          tone="neutral"
          text={t(`layout.gtm-channel-${draft.channel}`)}
        />
        <DsText role="meta" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-draft-claims-used', { count: draft.claim_ids.length })}
        </DsText>
      </div>
      {draft.subject ? (
        <DsText role="base" weight="semibold" className="m-0">
          {draft.subject}
        </DsText>
      ) : null}
      <DsText role="base" className="m-0 whitespace-pre-wrap">
        {draft.body}
      </DsText>
    </div>
  );
}
