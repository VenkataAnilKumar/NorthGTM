// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Card } from '@/components/ui/card';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Tag } from '@/components/ui/tag';
import type { TFunction } from 'i18next';
import { Check, ExternalLink, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { untracedNumbers } from '../deals';
import type {
  CheckResult,
  Claim,
  Draft,
  ResearchBrief,
  ReviewStatus,
  RunState,
  Signal,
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
  recipient_not_suppressed: 'layout.gtm-check-recipient-not-suppressed',
  length: 'layout.gtm-check-length',
  adds_a_claim: 'layout.gtm-check-adds-a-claim',
  figures_traced: 'layout.gtm-check-figures-traced',
};

/** Which piece of a sequence or launch kit a check is about. */
const PART_LABEL_KEYS: Record<string, string> = {
  email: 'layout.gtm-launch-email-title',
  one_pager: 'layout.gtm-one-pager-title',
  slides: 'layout.gtm-slides-title',
};

/**
 * "Day 4", "One-pager": the piece a check belongs to. Sequence parts are
 * `day_<n>`; an unknown part shows as its name in words.
 */
export function usePartLabel() {
  const { t } = useTranslation();
  return (part: string): string => {
    const day = /^day_(\d+)$/.exec(part);
    if (day) return t('layout.gtm-sequence-day', { day: Number(day[1]) });
    const key = Object.hasOwn(PART_LABEL_KEYS, part)
      ? PART_LABEL_KEYS[part]
      : null;
    return key ? t(key) : humanizeCheckName(part);
  };
}

/** A check's label with its piece first, as in "Day 4: Adds a claim". */
export function useQualifiedCheckLabel() {
  const { t } = useTranslation();
  const checkLabel = useCheckLabel();
  const partLabel = usePartLabel();
  return (check: CheckResult): string =>
    check.part
      ? t('layout.gtm-check-in-part', {
          part: partLabel(check.part),
          check: checkLabel(check.name),
        })
      : checkLabel(check.name);
}

/** Whether an item can be approved, naming the checks that block it. */
export function ReadinessTag({ checks }: { checks: CheckResult[] }) {
  const { t } = useTranslation();
  const checkLabel = useQualifiedCheckLabel();
  const failed = checks.filter((check) => !check.passed);
  const text =
    failed.length > 0
      ? t('layout.gtm-home-blocked', {
          checks: failed.map((check) => checkLabel(check)).join(', '),
        })
      : t('layout.gtm-home-ready-to-approve');
  return (
    <Tag
      size="xs"
      variant="primary"
      emphasis="default"
      tone={failed.length > 0 ? 'error' : 'success'}
      className="min-w-0"
      title={text}
    >
      <span className="truncate">{text}</span>
    </Tag>
  );
}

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

/**
 * A signal's date at the precision the page gave it, in the locale's format:
 * `2026` as a year, `2026-03` as month and year, `2026-03-04` as a date.
 */
export function useFormatOccurredOn() {
  const { i18n } = useTranslation();
  return (value: string): string => {
    const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value);
    if (!match) return value;
    const [, year, month, day] = match;
    const date = new Date(
      Date.UTC(Number(year), Number(month ?? 1) - 1, Number(day ?? 1))
    );
    const options: Intl.DateTimeFormatOptions = day
      ? { dateStyle: 'medium' }
      : month
        ? { year: 'numeric', month: 'long' }
        : { year: 'numeric' };
    return new Intl.DateTimeFormat(i18n.language, {
      ...options,
      timeZone: 'UTC',
    }).format(date);
  };
}

/** An account imported but never researched. */
export function NotResearchedTag() {
  const { t } = useTranslation();
  return (
    <Tag
      size="xs"
      variant="primary"
      emphasis="default"
      tone="neutral"
      text={t('layout.gtm-not-researched')}
    />
  );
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

/**
 * One row per check, passed or failed, so a reviewer sees the whole result.
 * Checks of a sequence or launch kit name their piece unless `withPart` is
 * false, as under a piece's own heading.
 */
/** A check's detail; Figures traced names the numbers in the app's words. */
function checkDetail(check: CheckResult, t: TFunction): string {
  const detail = check.detail ?? '';
  const untraced =
    check.name === 'figures_traced' && !check.passed
      ? untracedNumbers(detail)
      : null;
  if (!untraced) return detail;
  const numbers = untraced.numbers.join(', ');
  return untraced.more > 0
    ? t('layout.gtm-digest-untraced-more', { numbers, count: untraced.more })
    : t('layout.gtm-digest-untraced', { numbers });
}

export function CheckList({
  checks,
  withPart = true,
}: {
  checks: CheckResult[];
  withPart?: boolean;
}) {
  const { t } = useTranslation();
  const checkLabel = useCheckLabel();
  const qualifiedLabel = useQualifiedCheckLabel();
  return (
    <ul
      aria-label={t('layout.gtm-checks-title')}
      className="m-0 flex list-none flex-col gap-ds-8 p-0"
    >
      {checks.map((check) => (
        <li
          key={`${check.part ?? ''}:${check.name}`}
          className="flex items-start gap-ds-8"
        >
          <DsIcon
            icon={check.passed ? Check : X}
            className="mt-0.5"
            aria-hidden
          />
          <div className="flex min-w-0 flex-1 flex-col gap-ds-4">
            <div className="flex flex-wrap items-center gap-ds-8">
              <DsText role="base" weight="medium" className="m-0">
                {withPart ? qualifiedLabel(check) : checkLabel(check.name)}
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
                {checkDetail(check, t)}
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

function SourceLink({
  source,
  quote,
}: {
  source: Source;
  quote?: string | null;
}) {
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
      {quote ? (
        <blockquote className="m-0">
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-quote', { quote })}
          </DsText>
        </blockquote>
      ) : null}
    </li>
  );
}

/** The cited sources; the quote shows under the source it was found on. */
export function CitedSources({
  sources,
  quote,
  quoteSourceId,
}: {
  sources: Source[];
  quote?: string | null;
  quoteSourceId?: string | null;
}) {
  return (
    <ul className="m-0 flex list-none flex-col gap-ds-8 border-0 border-x-0 border-y-0 border-s border-solid border-ds-hairline-subtle-default p-0 ps-ds-12">
      {sources.map((source) => (
        <SourceLink
          key={source.id}
          source={source}
          quote={source.id === quoteSourceId ? quote : null}
        />
      ))}
    </ul>
  );
}

export function SignalItem({
  signal,
  cited,
}: {
  signal: Signal;
  cited: Source[];
}) {
  const { t } = useTranslation();
  const formatOccurredOn = useFormatOccurredOn();
  return (
    <li className="flex flex-col gap-ds-8">
      <div className="flex flex-wrap items-start gap-ds-8">
        <Tag
          size="xs"
          variant="outline"
          emphasis="default"
          tone="neutral"
          text={t(`layout.gtm-signal-kind-${signal.kind}`)}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-ds-4">
          <DsText role="base" className="m-0">
            {signal.summary}
          </DsText>
          <DsText role="meta" className="m-0 text-ds-ink-muted-default">
            {signal.occurred_on
              ? formatOccurredOn(signal.occurred_on)
              : t('layout.gtm-signal-date-unknown')}
          </DsText>
        </div>
      </div>
      {cited.length > 0 ? (
        <CitedSources
          sources={cited}
          quote={signal.quote}
          quoteSourceId={signal.quote_source_id}
        />
      ) : null}
    </li>
  );
}

/** A claim with its sources and quote, marked supported or unsupported. */
export function ClaimItem({ claim, cited }: { claim: Claim; cited: Source[] }) {
  const { t } = useTranslation();
  const supported = cited.length > 0;
  return (
    <li data-supported={supported} className="flex flex-col gap-ds-8">
      <div className="flex flex-wrap items-start gap-ds-8">
        <Tag
          size="xs"
          variant="primary"
          emphasis="default"
          // Information, not warning: a claim without a source is a fact to
          // weigh, and the claims check blocks it.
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
        <CitedSources
          sources={cited}
          quote={claim.quote}
          quoteSourceId={claim.quote_source_id}
        />
      ) : null}
    </li>
  );
}

/** Sources by id, for looking up what claims and signals cite. */
export function citedSources(brief: ResearchBrief) {
  const sourcesById = new Map(brief.sources.map((s) => [s.id, s]));
  return (ids: string[]) =>
    ids.map((id) => sourcesById.get(id)).filter((s): s is Source => Boolean(s));
}

/**
 * The research brief: every claim with the sources it cites, claims that cite
 * nothing marked as unsupported, the buying signals found, and what the agent
 * could not find out.
 */
export function BriefView({ brief }: { brief: ResearchBrief }) {
  const { t } = useTranslation();
  const citedBy = citedSources(brief);
  // Briefs written before signals were added have none.
  const signals = brief.signals ?? [];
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
            {brief.claims.map((claim) => (
              <ClaimItem
                key={claim.id}
                claim={claim}
                cited={citedBy(claim.source_ids)}
              />
            ))}
          </ul>
        )}
      </Card>
      <Card className="flex flex-col gap-ds-12 p-ds-card-inset">
        <DsText as="h3" role="title" weight="semibold" className="m-0">
          {t('layout.gtm-signals-title')}
        </DsText>
        {signals.length === 0 ? (
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-signals-empty')}
          </DsText>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-ds-12 p-0">
            {signals.map((signal) => (
              <SignalItem
                key={signal.id}
                signal={signal}
                cited={citedBy(signal.source_ids)}
              />
            ))}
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
export function DraftView({
  draft,
}: {
  draft: Pick<Draft, 'channel' | 'subject' | 'body' | 'claim_ids'>;
}) {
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
