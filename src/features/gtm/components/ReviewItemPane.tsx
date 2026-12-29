// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Card } from '@/components/ui/card';
import { DsText } from '@/components/ui/ds-text';
import { Tag } from '@/components/ui/tag';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { ReactNode, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReviewItemView } from '../types';
import { OutputView, outputKindOf, reviewTitle } from './ContentViews';
import DigestView from './DigestView';
import EditForm from './EditForm';
import { BriefView, DraftText, useFormatTime } from './Evidence';
import { StartedByAgentLine } from './RunActivity';
import type { ReviewEdit } from './useReviewEdit';

/** What an item is, who it's about and when, above its text. */
export function ReviewItemMeta({
  view,
  headingRef,
  children,
}: {
  view: ReviewItemView;
  /** The account's name, for focus when the item opens. */
  headingRef?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const { draft } = view;
  const kind = outputKindOf(view);
  return (
    <div className="flex flex-wrap items-center gap-x-ds-8 gap-y-ds-4">
      <Tag
        size="xs"
        variant="outline"
        emphasis="default"
        tone="neutral"
        text={
          kind === 'draft' && draft
            ? t(`layout.gtm-channel-${draft.channel}`)
            : t(`layout.gtm-kind-${kind}`)
        }
      />
      <h2 ref={headingRef} tabIndex={-1} className="m-0 flex outline-none">
        <DsText as="span" role="base" weight="semibold">
          {reviewTitle(view)}
        </DsText>
      </h2>
      <DsText role="meta" className="m-0 text-ds-ink-muted-default">
        {formatTime(view.created_at)}
        {kind === 'draft' && draft
          ? ` · ${t('layout.gtm-draft-claims-used', { count: draft.claim_ids.length })}`
          : null}
      </DsText>
      {children}
    </div>
  );
}

/** What an item says: its edit when it has one, else what the model wrote. */
export function ReviewItemOutput({
  view,
  original = false,
}: {
  view: ReviewItemView;
  /** Show what the model wrote before a person's edit. */
  original?: boolean;
}) {
  const { t } = useTranslation();
  const shown = original && view.original ? view.original : view;
  // A digest's figures stay as made; an edit changes only its summary.
  const digest = shown.digest ?? view.digest ?? null;
  if (digest) {
    return (
      <DigestView runId={view.run_id} digest={digest} placement="review" />
    );
  }
  if (shown.sequence || shown.battlecard || shown.launch_kit) {
    return (
      <OutputView
        output={shown}
        brief={view.brief}
        checks={original ? [] : view.item.checks}
      />
    );
  }
  if (shown.draft) return <DraftText draft={shown.draft} large />;
  return (
    <DsText role="base" className="m-0 text-ds-ink-muted-default">
      {t('layout.gtm-review-no-draft')}
    </DsText>
  );
}

/** The item being reviewed: its text or the form that edits it. */
export default function ReviewItemPane({
  view,
  edit,
  formRef,
  campaignLine,
  headingRef,
}: {
  view: ReviewItemView;
  edit: ReviewEdit;
  formRef: Ref<HTMLDivElement>;
  /** "Campaign: {{name}}", or that its campaign was deleted. */
  campaignLine: string | null;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  return (
    <div className="scrollbar-always-visible min-w-0 @min-[960px]:flex-1 @min-[960px]:overflow-y-auto">
      <Card
        data-status={view.item.status}
        className="flex flex-col gap-ds-12 p-ds-card-inset"
      >
        <ReviewItemMeta view={view} headingRef={headingRef}>
          {edit.edited ? (
            <Tag
              size="xs"
              variant="outline"
              emphasis="default"
              tone="neutral"
              text={t('layout.gtm-edited')}
            />
          ) : null}
          {campaignLine ? (
            <DsText role="meta" className="m-0 text-ds-ink-muted-default">
              {campaignLine}
            </DsText>
          ) : null}
          <StartedByAgentLine startedByAgent={view.started_by_agent} />
        </ReviewItemMeta>
        {edit.edited ? (
          <DsText role="meta" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-edited-by', {
              name: view.edited_by ?? '',
              time: formatTime(view.edited_at),
            })}
          </DsText>
        ) : null}
        <span role="status" aria-live="polite" className="sr-only">
          {edit.announcement}
        </span>
        {edit.edited && !edit.value ? (
          <ToggleGroup
            type="single"
            value={edit.version}
            onValueChange={(value) => {
              if (value) edit.setVersion(value as 'edited' | 'original');
            }}
            aria-label={t('layout.gtm-version')}
            className="justify-start"
          >
            <ToggleGroupItem value="edited">
              {t('layout.gtm-version-edited')}
            </ToggleGroupItem>
            <ToggleGroupItem value="original">
              {t('layout.gtm-version-original')}
            </ToggleGroupItem>
          </ToggleGroup>
        ) : null}
        {edit.value ? (
          <div ref={formRef}>
            <EditForm
              view={view}
              value={edit.value}
              onChange={edit.setValue}
              invalid={edit.invalid}
              idPrefix={edit.idPrefix}
            />
          </div>
        ) : (
          <ReviewItemOutput view={view} original={edit.showOriginal} />
        )}
        {view.brief ? (
          <details className="border-0 border-x-0 border-y-0 border-t border-solid border-ds-hairline-subtle-default pt-ds-12">
            <summary className="cursor-pointer text-ds-text-base font-semibold text-ds-ink-default-default">
              {t('layout.gtm-review-evidence')}
            </summary>
            <div className="pt-ds-12">
              <BriefView brief={view.brief} />
            </div>
          </details>
        ) : null}
      </Card>
    </div>
  );
}
