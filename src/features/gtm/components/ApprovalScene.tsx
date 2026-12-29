// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { SceneLayout } from '@/components/Scene/SceneLayout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsText } from '@/components/ui/ds-text';
import { useScene } from '@/store/sceneStore';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useReviewerStore } from '../reviewerStore';
import type { ReviewItemView } from '../types';
import ApprovedActions from './ApprovedActions';
import { useFormatTime } from './Evidence';
import { ReviewItemMeta, ReviewItemOutput } from './ReviewItemPane';

/** Shown when an approval leaves nothing pending in the Space (V-11). */
export default function ApprovalScene({
  view,
  researching,
  onSaved,
  onBack,
}: {
  view: ReviewItemView;
  /** Accounts being researched in the Space. */
  researching: number;
  /** The item was saved to the drafts folder. */
  onSaved: () => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const name = useReviewerStore((state) => state.reviewer).trim();
  useScene({ placement: 'full', lit: researching > 0 });
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const isMail = view.sequence !== null || view.draft?.channel === 'email';

  return (
    <SceneLayout
      text={
        <>
          <h1 ref={heading} tabIndex={-1} className="m-0 outline-none">
            <DsText
              as="span"
              serif
              role="page"
              className="flex flex-col text-ds-ink-default-default @min-[960px]:!text-ds-text-display"
            >
              <span>{t('layout.gtm-approved-title')}</span>{' '}
              <span className="text-ds-ink-muted-default">
                {t('layout.gtm-approved-nothing-sent')}
              </span>
            </DsText>
          </h1>
          {isMail ? (
            <DsText role="body-large">{t('layout.gtm-approved-next')}</DsText>
          ) : null}
          <DsText className="text-ds-ink-muted-default">
            {t('layout.gtm-decided-approved', {
              name: view.item.decided_by ?? '',
              time: formatTime(view.item.decided_at),
            })}
          </DsText>
          {researching > 0 ? (
            <DsText className="text-ds-ink-muted-default">
              {t('layout.gtm-home-researching-accounts', {
                count: researching,
              })}
            </DsText>
          ) : null}
          <ApprovedActions view={view} saveAs={name} onSaved={onSaved} primary>
            <Button type="button" variant="outline" size="sm" onClick={onBack}>
              {t('layout.gtm-back-to-review')}
            </Button>
          </ApprovedActions>
        </>
      }
      card={
        <Card className="scene-settle scrollbar-always-visible flex min-h-0 flex-col gap-ds-12 overflow-y-auto p-ds-card-inset">
          <ReviewItemMeta view={view} />
          <ReviewItemOutput view={view} />
        </Card>
      }
    />
  );
}
