// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import { DsText } from '@/components/ui/ds-text';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  Battlecard,
  CheckResult,
  Draft,
  LaunchKit,
  Paragraph,
  PipelineDigest,
  PlaybookRunResult,
  ResearchBrief,
  ReviewItemView,
  Sequence,
} from '../types';
import {
  CheckList,
  citedSources,
  ClaimItem,
  DraftView,
  SignalItem,
  useFormatTime,
} from './Evidence';

/** What a run wrote, for the Review kind tag and the copy and file names. */
export type OutputKind =
  'draft' | 'sequence' | 'battlecard' | 'launch_kit' | 'pipeline_digest';

export function outputKindOf(output: {
  sequence?: Sequence | null;
  battlecard?: Battlecard | null;
  launch_kit?: LaunchKit | null;
  digest?: PipelineDigest | null;
}): OutputKind {
  if (output.sequence) return 'sequence';
  if (output.battlecard) return 'battlecard';
  if (output.launch_kit) return 'launch_kit';
  if (output.digest) return 'pipeline_digest';
  return 'draft';
}

/** What Home and Review call an item: its account, or a digest's export. */
export function reviewTitle(view: ReviewItemView): string {
  const output = view.sequence ?? view.battlecard ?? view.launch_kit;
  return (
    view.digest?.export.name ??
    view.brief?.account_id ??
    output?.account_id ??
    view.draft?.account_id ??
    view.item.subject_id
  );
}

/** A run's current output: a person's saved edit, else the model's. */
export function currentOutput(result: PlaybookRunResult): {
  draft: Draft | null;
  sequence: Sequence | null;
  battlecard: Battlecard | null;
  launch_kit: LaunchKit | null;
  digest: PipelineDigest | null;
} {
  const source = result.edit ?? result;
  return {
    draft: source.draft ?? null,
    sequence: source.sequence ?? null,
    battlecard: source.battlecard ?? null,
    launch_kit: source.launch_kit ?? null,
    digest: source.digest ?? null,
  };
}

/** "Edited by {name}, {time}" under an output a person edited. */
export function EditedByLine({ result }: { result: PlaybookRunResult }) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  if (!result.edit) return null;
  return (
    <DsText role="meta" className="m-0 text-ds-ink-muted-default">
      {t('layout.gtm-edited-by', {
        name: result.edit.editor,
        time: formatTime(result.edit.edited_at),
      })}
    </DsText>
  );
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <DsText as="h4" role="base" weight="semibold" className="m-0">
      {children}
    </DsText>
  );
}

function ClaimsUsed({ count }: { count: number }) {
  const { t } = useTranslation();
  return (
    <DsText role="meta" className="m-0 text-ds-ink-muted-default">
      {t('layout.gtm-draft-claims-used', { count })}
    </DsText>
  );
}

/** Three emails, each under its day with its own checks. */
export function SequenceView({
  sequence,
  checks,
}: {
  sequence: Sequence;
  checks: CheckResult[];
}) {
  const { t } = useTranslation();
  return (
    <ol className="m-0 flex list-none flex-col gap-ds-16 p-0">
      {sequence.emails.map((email) => {
        const part = `day_${email.day}`;
        return (
          <li key={email.id} className="flex flex-col gap-ds-8">
            <SectionHeading>
              {t('layout.gtm-sequence-day', { day: email.day })}
            </SectionHeading>
            <DraftView draft={email} />
            {/* An original shown beside an edit has no checks of its own. */}
            {checks.length > 0 ? (
              <CheckList
                checks={checks.filter((check) => check.part === part)}
                withPart={false}
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

const FACT_SECTIONS = [
  ['overview', 'layout.gtm-battlecard-overview'],
  ['products_and_pricing', 'layout.gtm-battlecard-products'],
  ['who_they_sell_to', 'layout.gtm-battlecard-audience'],
] as const;

/**
 * The battlecard: claims and signals from the brief in their sections, then
 * positioning and objections, each pairing the Offer's words with the
 * competitor claims it answers.
 */
export function BattlecardView({
  card,
  brief,
}: {
  card: Battlecard;
  brief: ResearchBrief;
}) {
  const { t } = useTranslation();
  const citedBy = citedSources(brief);
  const claimsById = new Map(brief.claims.map((claim) => [claim.id, claim]));
  const claimsOf = (ids: string[]) =>
    ids.flatMap((id) => {
      const claim = claimsById.get(id);
      return claim ? [claim] : [];
    });
  const signals = brief.signals ?? [];
  const nothingFound = (
    <DsText role="base" className="m-0 text-ds-ink-muted-default">
      {t('layout.gtm-battlecard-nothing-found')}
    </DsText>
  );
  const claimList = (ids: string[]) => {
    const claims = claimsOf(ids);
    return claims.length === 0 ? (
      nothingFound
    ) : (
      <ul className="m-0 flex list-none flex-col gap-ds-12 p-0">
        {claims.map((claim) => (
          <ClaimItem
            key={claim.id}
            claim={claim}
            cited={citedBy(claim.source_ids)}
          />
        ))}
      </ul>
    );
  };
  // The Offer quote, then the competitor claims the point answers. A quote
  // that isn't in the Offer is never labelled as coming from Space settings.
  const evidence = (
    offerQuote: string,
    inOffer: boolean,
    claimIds: string[]
  ) => (
    <>
      <div className="flex flex-col gap-ds-4">
        <DsText role="meta" className="m-0 text-ds-ink-muted-default">
          {t(
            inOffer
              ? 'layout.gtm-battlecard-from-space'
              : 'layout.gtm-battlecard-not-in-offer'
          )}
        </DsText>
        {offerQuote.trim() ? (
          <blockquote className="m-0">
            <DsText role="base" className="m-0 text-ds-ink-muted-default">
              {t('layout.gtm-quote', { quote: offerQuote })}
            </DsText>
          </blockquote>
        ) : null}
      </div>
      <div className="flex flex-col gap-ds-4">
        <DsText role="meta" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-battlecard-based-on')}
        </DsText>
        {claimList(claimIds)}
      </div>
    </>
  );

  return (
    <div className="flex flex-col gap-ds-16">
      {FACT_SECTIONS.map(([field, key]) => (
        <section key={field} className="flex flex-col gap-ds-8">
          <SectionHeading>{t(key)}</SectionHeading>
          {claimList(card[field])}
        </section>
      ))}
      <section className="flex flex-col gap-ds-8">
        <SectionHeading>{t('layout.gtm-battlecard-changes')}</SectionHeading>
        {signals.length === 0 ? (
          nothingFound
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
      </section>
      {card.offer.trim() ? (
        <>
          <section className="flex flex-col gap-ds-8">
            <SectionHeading>
              {t('layout.gtm-battlecard-positioning')}
            </SectionHeading>
            {card.positioning.length === 0 ? (
              nothingFound
            ) : (
              <ul className="m-0 flex list-none flex-col gap-ds-16 p-0">
                {card.positioning.map((point, index) => (
                  <li key={index} className="flex flex-col gap-ds-8">
                    <DsText role="base" className="m-0">
                      {point.text}
                    </DsText>
                    {evidence(
                      point.offer_quote,
                      card.positioning_in_offer[index] ?? false,
                      point.claim_ids
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="flex flex-col gap-ds-8">
            <SectionHeading>
              {t('layout.gtm-battlecard-objections')}
            </SectionHeading>
            {card.objections.length === 0 ? (
              nothingFound
            ) : (
              <ul className="m-0 flex list-none flex-col gap-ds-16 p-0">
                {card.objections.map((item, index) => (
                  <li key={index} className="flex flex-col gap-ds-8">
                    <div className="flex flex-col gap-ds-4">
                      <DsText
                        role="meta"
                        className="m-0 text-ds-ink-muted-default"
                      >
                        {t('layout.gtm-battlecard-objection')}
                      </DsText>
                      <DsText role="base" className="m-0">
                        {item.objection}
                      </DsText>
                    </div>
                    <div className="flex flex-col gap-ds-4">
                      <DsText
                        role="meta"
                        className="m-0 text-ds-ink-muted-default"
                      >
                        {t('layout.gtm-battlecard-answer')}
                      </DsText>
                      <DsText role="base" className="m-0">
                        {item.answer}
                      </DsText>
                    </div>
                    {evidence(
                      item.offer_quote,
                      card.objections_in_offer[index] ?? false,
                      item.claim_ids
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : (
        <Alert tone="information">
          <AlertDescription>
            {t('layout.gtm-battlecard-no-offer')}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

function claimCount(paragraphs: Paragraph[]): number {
  return new Set(paragraphs.flatMap((paragraph) => paragraph.claim_ids)).size;
}

/** The announcement email, the one-pager and the numbered slides. */
export function LaunchKitView({ kit }: { kit: LaunchKit }) {
  const { t } = useTranslation();
  const bullets = kit.slides.flatMap((slide) => slide.bullets);
  return (
    <div className="flex flex-col gap-ds-16">
      <section className="flex flex-col gap-ds-8">
        <SectionHeading>{t('layout.gtm-launch-email-title')}</SectionHeading>
        <DraftView draft={{ ...kit.email, channel: 'email' }} />
      </section>
      <section className="flex flex-col gap-ds-8">
        <SectionHeading>{t('layout.gtm-one-pager-title')}</SectionHeading>
        <ClaimsUsed count={claimCount(kit.one_pager.paragraphs)} />
        <DsText role="base" weight="semibold" className="m-0">
          {kit.one_pager.title}
        </DsText>
        {kit.one_pager.paragraphs.map((paragraph, index) => (
          <DsText key={index} as="p" role="base" className="m-0">
            {paragraph.text}
          </DsText>
        ))}
      </section>
      <section className="flex flex-col gap-ds-8">
        <SectionHeading>{t('layout.gtm-slides-title')}</SectionHeading>
        <ClaimsUsed count={claimCount(bullets)} />
        <ol className="m-0 flex list-none flex-col gap-ds-12 p-0">
          {kit.slides.map((slide, index) => (
            <li key={index} className="flex flex-col gap-ds-4">
              <DsText role="base" weight="semibold" className="m-0">
                {t('layout.gtm-slide-title', {
                  number: index + 1,
                  title: slide.title,
                })}
              </DsText>
              <ul className="m-0 flex flex-col gap-ds-4 ps-ds-16">
                {slide.bullets.map((bullet, bulletIndex) => (
                  <li key={bulletIndex}>
                    <DsText role="base" className="m-0">
                      {bullet.text}
                    </DsText>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** Whichever output the run wrote, with the sequence's per-email checks. */
export function OutputView({
  output,
  brief,
  checks,
}: {
  output: {
    draft?: Draft | null;
    sequence?: Sequence | null;
    battlecard?: Battlecard | null;
    launch_kit?: LaunchKit | null;
  };
  brief: ResearchBrief | null;
  checks: CheckResult[];
}) {
  if (output.sequence)
    return <SequenceView sequence={output.sequence} checks={checks} />;
  if (output.battlecard && brief)
    return <BattlecardView card={output.battlecard} brief={brief} />;
  if (output.launch_kit) return <LaunchKitView kit={output.launch_kit} />;
  if (output.draft) return <DraftView draft={output.draft} />;
  return null;
}
