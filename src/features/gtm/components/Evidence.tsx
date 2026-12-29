// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Tag } from '@/components/ui/tag';
import { cn } from '@/lib/utils';
import type { TFunction } from 'i18next';
import { Check, ExternalLink, X } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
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
      className="m-0 flex list-none flex-col p-0"
    >
      {checks.map((check) => (
        <li
          key={`${check.part ?? ''}:${check.name}`}
          className={cn(ROW_LINE_CLASS, 'flex items-start gap-ds-8 py-ds-8')}
        >
          <DsIcon
            icon={check.passed ? Check : X}
            className="mt-0.5"
            aria-hidden
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-ds-8">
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

/** A hairline above each row of a list on the sheet. */
export const ROW_LINE_CLASS =
  'border-0 border-x-0 border-y-0 border-t border-solid border-ds-hairline-subtle-default';

function SourceLink({ source }: { source: Source }) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  return (
    <li className="flex flex-col gap-ds-4">
      <div className="flex flex-wrap items-center gap-ds-8">
        <Tag
          size="xxs"
          variant="outline"
          emphasis="default"
          tone="neutral"
          text={t(`layout.gtm-origin-${source.origin}`)}
        />
        <DsText role="base" weight="medium" className="m-0 break-words">
          {source.title}
        </DsText>
      </div>
      {source.url && !isSafeHttpUrl(source.url) ? (
        <DsText role="meta" className="m-0 break-all text-ds-ink-muted-default">
          {source.url}
        </DsText>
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
      <DsText role="meta" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-source-retrieved', {
          time: formatTime(source.retrieved_at),
        })}
      </DsText>
    </li>
  );
}

/**
 * A claim or signal as one row: what it says and its quote, with the pages it
 * cites beside them. The page the quote is on comes first.
 */
function EvidenceRow({
  cited,
  quote,
  quoteSourceId,
  children,
  ...props
}: {
  cited: Source[];
  quote?: string | null;
  quoteSourceId?: string | null;
  children: ReactNode;
} & ComponentProps<'li'>) {
  const { t } = useTranslation();
  const quoted = cited.find((source) => source.id === quoteSourceId);
  const pages = quoted
    ? [quoted, ...cited.filter((source) => source !== quoted)]
    : cited;
  return (
    <li {...props} className={cn(ROW_LINE_CLASS, '@container py-ds-12')}>
      <div className="flex flex-col gap-x-ds-24 gap-y-ds-8 @min-[640px]:flex-row">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-ds-8">
          {children}
          {quoted && quote ? (
            <blockquote className="m-0">
              <DsText role="base" className="m-0">
                <span className="bg-ds-quote box-decoration-clone px-ds-4 py-ds-2">
                  {t('layout.gtm-quote', { quote })}
                </span>
              </DsText>
            </blockquote>
          ) : null}
        </div>
        {pages.length > 0 ? (
          <ul className="m-0 flex list-none flex-col gap-ds-12 p-0 @min-[640px]:w-[176px] @min-[640px]:shrink-0">
            {pages.map((source) => (
              <SourceLink key={source.id} source={source} />
            ))}
          </ul>
        ) : null}
      </div>
    </li>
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
    <EvidenceRow
      cited={cited}
      quote={signal.quote}
      quoteSourceId={signal.quote_source_id}
    >
      <Tag
        size="xs"
        variant="outline"
        emphasis="default"
        tone="neutral"
        text={t(`layout.gtm-signal-kind-${signal.kind}`)}
      />
      <DsText role="body-large" weight="medium" className="m-0">
        {signal.summary}
      </DsText>
      <DsText role="meta" className="m-0 text-ds-ink-muted-default">
        {signal.occurred_on
          ? formatOccurredOn(signal.occurred_on)
          : t('layout.gtm-signal-date-unknown')}
      </DsText>
    </EvidenceRow>
  );
}

/** A claim with its quote and pages, marked supported or unsupported. */
export function ClaimItem({ claim, cited }: { claim: Claim; cited: Source[] }) {
  const { t } = useTranslation();
  const supported = cited.length > 0;
  return (
    <EvidenceRow
      data-supported={supported}
      cited={cited}
      quote={claim.quote}
      quoteSourceId={claim.quote_source_id}
    >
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
      <DsText role="body-large" weight="medium" className="m-0">
        {claim.text}
      </DsText>
    </EvidenceRow>
  );
}

/** Sources by id, for looking up what claims and signals cite. */
export function citedSources(brief: ResearchBrief) {
  const sourcesById = new Map(brief.sources.map((s) => [s.id, s]));
  return (ids: string[]) =>
    ids.map((id) => sourcesById.get(id)).filter((s): s is Source => Boolean(s));
}

/**
 * The research brief: each supported claim with its quote and pages, then the
 * claims with no source, the buying signals found, and what the agent could
 * not find out.
 */
export function BriefView({ brief }: { brief: ResearchBrief }) {
  const { t } = useTranslation();
  const citedBy = citedSources(brief);
  const isSupported = (claim: Claim) => citedBy(claim.source_ids).length > 0;
  const supported = brief.claims.filter(isSupported);
  const unsupported = brief.claims.filter((claim) => !isSupported(claim));
  // Briefs written before signals were added have none.
  const signals = brief.signals ?? [];
  return (
    <div className="flex flex-col gap-ds-24">
      {brief.claims.length === 0 ? (
        <BriefNote>{t('layout.gtm-claims-empty')}</BriefNote>
      ) : null}
      {supported.length > 0 ? (
        <ul
          aria-label={t('layout.gtm-claims-title')}
          className="m-0 flex list-none flex-col p-0"
        >
          {supported.map((claim) => (
            <ClaimItem
              key={claim.id}
              claim={claim}
              cited={citedBy(claim.source_ids)}
            />
          ))}
        </ul>
      ) : null}
      {unsupported.length > 0 ? (
        <BriefSection
          title={t('layout.gtm-home-section-count', {
            title: t('layout.gtm-claim-unsupported'),
            number: unsupported.length,
          })}
        >
          <ul className="m-0 flex list-none flex-col p-0">
            {unsupported.map((claim) => (
              <li
                key={claim.id}
                data-supported={false}
                className={cn(ROW_LINE_CLASS, 'py-ds-8')}
              >
                <DsText role="base" className="m-0 text-ds-ink-muted-default">
                  {claim.text}
                </DsText>
              </li>
            ))}
          </ul>
        </BriefSection>
      ) : null}
      <BriefSection title={t('layout.gtm-signals-title')}>
        {signals.length === 0 ? (
          <BriefNote>{t('layout.gtm-signals-empty')}</BriefNote>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {signals.map((signal) => (
              <SignalItem
                key={signal.id}
                signal={signal}
                cited={citedBy(signal.source_ids)}
              />
            ))}
          </ul>
        )}
      </BriefSection>
      <BriefSection title={t('layout.gtm-unknowns-title')}>
        {brief.unknowns.length === 0 ? (
          <BriefNote>{t('layout.gtm-unknowns-empty')}</BriefNote>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {brief.unknowns.map((unknown) => (
              <li
                key={unknown.topic}
                className={cn(ROW_LINE_CLASS, 'flex flex-col gap-ds-4 py-ds-8')}
              >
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
      </BriefSection>
    </div>
  );
}

function BriefSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-ds-8">
      <DsText as="h4" role="base" weight="semibold" className="m-0">
        {title}
      </DsText>
      {children}
    </div>
  );
}

function BriefNote({ children }: { children: ReactNode }) {
  return (
    <DsText role="base" className="m-0 text-ds-ink-muted-default">
      {children}
    </DsText>
  );
}

/** A draft's subject and text; `large` where it's what the page is about. */
export function DraftText({
  draft,
  large = false,
}: {
  draft: Pick<Draft, 'subject' | 'body'>;
  large?: boolean;
}) {
  return (
    <>
      {draft.subject ? (
        <DsText role={large ? 'section' : 'title'} as="h3" serif>
          {draft.subject}
        </DsText>
      ) : null}
      <DsText
        role={large ? 'body-large' : 'base'}
        className="whitespace-pre-wrap"
      >
        {draft.body}
      </DsText>
    </>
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
      <DraftText draft={draft} />
    </div>
  );
}
