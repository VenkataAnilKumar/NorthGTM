// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { DsText } from '@/components/ui/ds-text';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { gtmErrorMessage, previewCampaignRun } from '../api';
import { isAccountPlaybook } from '../hooks';
import {
  ACCOUNT_PLAYBOOK_IDS,
  type AccountPlaybookId,
  type CampaignPreview,
  type CampaignScope,
  type Seniority,
} from '../types';

export const SENIORITIES: Seniority[] = [
  'individual',
  'manager',
  'director',
  'vp',
  'c_level',
];

/** The preview is asked for this long after the title words change. */
export const PREVIEW_DELAY_MS = 300;

/** Words between commas; empty entries are ignored (C-5). */
export function hasTitleWords(text: string): boolean {
  return text.split(',').some((word) => word.trim() !== '');
}

/** What Run playbook asks for over a campaign (C-4 to C-6). */
export interface CampaignRunChoices {
  playbookId: AccountPlaybookId;
  persona: string;
  angle: string;
  titleWords: string;
  seniority: Seniority;
  scope: CampaignScope;
}

/**
 * The campaign's counts for the typed title words and scope, asked for
 * after a pause; null until the answer is for what is typed now.
 */
export function useCampaignPreview(
  open: boolean,
  campaignId: string,
  titleWords: string,
  scope: CampaignScope
) {
  const [answer, setAnswer] = useState<{
    key: string;
    preview: CampaignPreview;
  } | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    if (open) return;
    setAnswer(null);
    setPreviewError(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const timer = setTimeout(() => {
      previewCampaignRun(campaignId, titleWords, scope)
        .then((next) => {
          if (!alive) return;
          setAnswer({ key: `${scope}|${titleWords}`, preview: next });
          setPreviewError(null);
        })
        .catch((caught: unknown) => {
          if (alive) setPreviewError(gtmErrorMessage(caught));
        });
    }, PREVIEW_DELAY_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, campaignId, titleWords, scope]);

  return {
    preview: answer?.key === `${scope}|${titleWords}` ? answer.preview : null,
    /** The last answer's count, kept while the next one is asked for. */
    withoutDraft: answer?.preview.without_draft ?? 0,
    previewError,
  };
}

const FIELD_LABEL = 'text-ds-text-meta font-bold text-ds-ink-default-default';
const META = 'm-0 text-ds-ink-muted-default';

/** Playbook, Accounts (when offered), Who to write to, Offer, Title words, Seniority. */
export function CampaignRunFields({
  choices,
  onChange,
  scopeLabels,
}: {
  choices: CampaignRunChoices;
  onChange: (next: Partial<CampaignRunChoices>) => void;
  /** The Accounts choices; null leaves the field out. */
  scopeLabels: Record<CampaignScope, string> | null;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <>
      <div className="flex flex-col gap-ds-4">
        <span id={`${id}-playbook`} className={FIELD_LABEL}>
          {t('layout.gtm-field-playbook')}
        </span>
        <Select
          value={choices.playbookId}
          onValueChange={(value) => {
            if (isAccountPlaybook(value)) onChange({ playbookId: value });
          }}
        >
          <SelectTrigger variant="secondary" aria-labelledby={`${id}-playbook`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {ACCOUNT_PLAYBOOK_IDS.map((playbook) => (
                <SelectItem key={playbook} value={playbook}>
                  {t(`layout.gtm-playbook-option-${playbook}`)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      {scopeLabels ? (
        <div className="flex flex-col gap-ds-4">
          <span id={`${id}-scope`} className={FIELD_LABEL}>
            {t('layout.gtm-campaign-scope')}
          </span>
          <Select
            value={choices.scope}
            onValueChange={(value) => {
              if (value === 'all' || value === 'without_draft') {
                onChange({ scope: value });
              }
            }}
          >
            <SelectTrigger variant="secondary" aria-labelledby={`${id}-scope`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">{scopeLabels.all}</SelectItem>
                <SelectItem value="without_draft">
                  {scopeLabels.without_draft}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      ) : null}
      <Input
        title={t('layout.gtm-field-persona')}
        aria-label={t('layout.gtm-field-persona')}
        required
        value={choices.persona}
        onChange={(event) => onChange({ persona: event.target.value })}
        placeholder={t('layout.gtm-field-persona-placeholder')}
      />
      <Input
        title={t('layout.gtm-field-angle')}
        aria-label={t('layout.gtm-field-angle')}
        optional
        value={choices.angle}
        onChange={(event) => onChange({ angle: event.target.value })}
        placeholder={t('layout.gtm-field-angle-placeholder')}
      />
      <Input
        title={t('layout.gtm-campaign-title-words')}
        aria-label={t('layout.gtm-campaign-title-words')}
        required
        value={choices.titleWords}
        onChange={(event) => onChange({ titleWords: event.target.value })}
        note={t('layout.gtm-campaign-title-words-hint')}
        autoComplete="off"
      />
      <div className="flex flex-col gap-ds-4">
        <span id={`${id}-seniority`} className={FIELD_LABEL}>
          {t('layout.gtm-field-seniority')}
        </span>
        <Select
          value={choices.seniority}
          onValueChange={(value) => {
            if (SENIORITIES.includes(value as Seniority)) {
              onChange({ seniority: value as Seniority });
            }
          }}
        >
          <SelectTrigger
            variant="secondary"
            aria-labelledby={`${id}-seniority`}
            aria-describedby={`${id}-seniority-hint`}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {SENIORITIES.map((level) => (
                <SelectItem key={level} value={level}>
                  {t(`layout.gtm-seniority-${level}`)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <DsText id={`${id}-seniority-hint`} role="meta" className={META}>
          {t('layout.gtm-campaign-seniority-hint')}
        </DsText>
      </div>
    </>
  );
}

/** The preview's counts: matched, without a match, researched before. */
export function CampaignPreviewLines({
  preview,
  scope,
  children,
}: {
  preview: CampaignPreview;
  scope: CampaignScope;
  /** Lines after the counts. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex flex-col gap-ds-4">
      {preview.matched === 0 ? (
        <DsText as="p" role="base" className="m-0">
          {t('layout.gtm-campaign-run-no-match')}
        </DsText>
      ) : (
        <>
          <DsText as="p" role="base" className="m-0">
            {t('layout.gtm-campaign-preview-matched', {
              count: preview.total,
              matched: preview.matched,
            })}
          </DsText>
          {preview.unmatched > 0 ? (
            <DsText as="p" role="base" className="m-0">
              {t('layout.gtm-campaign-preview-unmatched', {
                count: preview.unmatched,
              })}
            </DsText>
          ) : null}
          {scope === 'all' && preview.researched_before > 0 ? (
            <DsText as="p" role="base" className="m-0">
              {t('layout.gtm-campaign-preview-researched', {
                count: preview.researched_before,
              })}
            </DsText>
          ) : null}
          {children}
        </>
      )}
    </div>
  );
}
