// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import {
  SchedulePicker,
  type ScheduleConfig,
} from '@/components/Trigger/SchedulePicker';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogContentSection,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog';
import { DsText } from '@/components/ui/ds-text';
import { Input } from '@/components/ui/input';
import type { Trigger } from '@/types';
import { useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { gtmErrorMessage } from '../api';
import { isAccountPlaybook } from '../hooks';
import { useGtmModel } from '../onboarding';
import {
  gtmSpec,
  isLimitError,
  saveSchedule,
  type ScheduleDraft,
} from '../schedules';
import { useSearchConfigured } from '../searchSettings';
import {
  ACCOUNT_OUTREACH_PLAYBOOK_ID,
  type Campaign,
  type Seniority,
} from '../types';
import { useReturnFocus } from '../useReturnFocus';
import {
  CampaignPreviewLines,
  CampaignRunFields,
  hasTitleWords,
  SENIORITIES,
  useCampaignPreview,
  type CampaignRunChoices,
} from './CampaignRunFields';

const DEFAULT_CRON = '0 0 * * *';
const NAME_LIMIT = 100;

interface ScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  spaceId: string;
  /** The campaign a campaign run schedule runs over; absent for a digest. */
  campaign?: Campaign;
  /** The Space's persona and offer, for a new campaign run schedule. */
  defaults?: { persona: string; angle: string };
  /** The schedule being edited; null to make one. */
  schedule: Trigger | null;
  onSaved: (schedule: Trigger) => void;
  /** After a save, called once the dialog has closed, in place of returning focus. */
  onSavedClose: () => void;
}

function choicesOf(
  schedule: Trigger | null,
  defaults: { persona: string; angle: string } | undefined
): CampaignRunChoices {
  const spec = schedule ? gtmSpec(schedule) : null;
  if (spec?.kind === 'campaign_run') {
    const { run } = spec;
    return {
      playbookId: isAccountPlaybook(run.playbook_id)
        ? run.playbook_id
        : ACCOUNT_OUTREACH_PLAYBOOK_ID,
      persona: run.persona,
      angle: run.angle,
      titleWords: run.title_words,
      seniority: SENIORITIES.includes(run.seniority as Seniority)
        ? (run.seniority as Seniority)
        : 'director',
      scope: run.scope,
    };
  }
  return {
    playbookId: ACCOUNT_OUTREACH_PLAYBOOK_ID,
    persona: defaults?.persona ?? '',
    angle: defaults?.angle ?? '',
    titleWords: '',
    seniority: 'director',
    scope: 'without_draft',
  };
}

/** Make or edit a campaign run or HubSpot digest schedule. */
export default function ScheduleDialog({
  open,
  onOpenChange,
  schedule,
  campaign,
  onSaved,
  onSavedClose,
  ...rest
}: ScheduleDialogProps) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const saved = useRef(false);
  const [saving, setSaving] = useState(false);

  const close = (next: boolean) => {
    if (saving) return;
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        size="lg"
        overlayVariant="dimmed"
        onOpenAutoFocus={returnFocus.onOpenAutoFocus}
        onCloseAutoFocus={(event) => {
          if (!saved.current) {
            returnFocus.onCloseAutoFocus(event);
            return;
          }
          saved.current = false;
          event.preventDefault();
          onSavedClose();
        }}
      >
        <DialogHeader
          title={
            schedule
              ? t('layout.gtm-schedule-title-edit')
              : campaign
                ? t('layout.gtm-schedule-title-campaign', {
                    name: campaign.name,
                  })
                : t('layout.gtm-schedule-title-digest')
          }
        />
        {/* Mounted per opening, so each one starts from the schedule. */}
        <ScheduleForm
          {...rest}
          schedule={schedule}
          campaign={campaign}
          saving={saving}
          onSavingChange={setSaving}
          onCancel={() => close(false)}
          onSaved={(result) => {
            saved.current = true;
            onOpenChange(false);
            onSaved(result);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function ScheduleForm({
  spaceId,
  campaign,
  defaults,
  schedule,
  saving,
  onSavingChange,
  onCancel,
  onSaved,
}: Pick<
  ScheduleDialogProps,
  'spaceId' | 'campaign' | 'defaults' | 'schedule'
> & {
  saving: boolean;
  onSavingChange: (saving: boolean) => void;
  onCancel: () => void;
  onSaved: (schedule: Trigger) => void;
}) {
  const { t } = useTranslation();
  const model = useGtmModel();
  const searchConfigured = useSearchConfigured(Boolean(campaign));
  const [choices, setChoices] = useState<CampaignRunChoices>(() =>
    choicesOf(schedule, defaults)
  );
  const [name, setName] = useState(
    () =>
      schedule?.name ??
      (campaign
        ? t('layout.gtm-schedule-name-default-campaign', {
            playbook: t(`layout.gtm-playbook-option-${choices.playbookId}`),
            campaign: campaign.name,
          })
        : t('layout.gtm-schedule-name-default-digest'))
  );
  const [cron, setCron] = useState(
    schedule?.custom_cron_expression ?? DEFAULT_CRON
  );
  const initialConfig = schedule?.config as ScheduleConfig | undefined;
  const [config, setConfig] = useState<ScheduleConfig>(initialConfig ?? {});
  const [scheduleValid, setScheduleValid] = useState(true);
  const [showScheduleErrors, setShowScheduleErrors] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { preview } = useCampaignPreview(
    Boolean(campaign),
    campaign?.id ?? '',
    choices.titleWords,
    choices.scope
  );

  const nameMissing = name.trim() === '';
  const runValid =
    !campaign ||
    (choices.persona.trim() !== '' && hasTitleWords(choices.titleWords));
  const canSave = !nameMissing && runValid && Boolean(model.provider);
  // The computer's zone for a new schedule; an edit keeps the saved one.
  const timezone =
    initialConfig?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave || saving) return;
    if (!scheduleValid) {
      setShowScheduleErrors(true);
      return;
    }
    const draft: ScheduleDraft = {
      name: name.trim(),
      cron,
      config,
      gtm: campaign
        ? {
            kind: 'campaign_run',
            campaign_id: campaign.id,
            run: {
              playbook_id: choices.playbookId,
              persona: choices.persona.trim(),
              angle: choices.angle.trim(),
              title_words: choices.titleWords,
              seniority: choices.seniority,
              scope: choices.scope,
            },
          }
        : { kind: 'hubspot_digest' },
    };
    onSavingChange(true);
    setError(null);
    try {
      const result = await saveSchedule(spaceId, draft, schedule);
      onSavingChange(false);
      onSaved(result);
    } catch (caught) {
      onSavingChange(false);
      setError(
        isLimitError(caught)
          ? t('layout.gtm-schedule-limit')
          : t('layout.gtm-schedule-save-failed', {
              message: gtmErrorMessage(caught),
            })
      );
    }
  };

  return (
    <>
      <DialogContentSection>
        <form
          id="gtm-schedule-form"
          onSubmit={submit}
          className="flex flex-col gap-ds-16"
        >
          <Input
            title={t('layout.gtm-schedule-name')}
            aria-label={t('layout.gtm-schedule-name')}
            required
            maxLength={NAME_LIMIT}
            value={name}
            onChange={(event) => setName(event.target.value)}
            state={nameMissing ? 'error' : 'default'}
            note={
              nameMissing ? t('layout.gtm-schedule-name-required') : undefined
            }
          />
          {campaign ? (
            <>
              <CampaignRunFields
                choices={choices}
                onChange={(next) =>
                  setChoices((prev) => ({ ...prev, ...next }))
                }
                scopeLabels={{
                  all: t('layout.gtm-schedule-scope-all'),
                  without_draft: t('layout.gtm-schedule-scope-without-draft'),
                }}
              />
              {hasTitleWords(choices.titleWords) && preview ? (
                <CampaignPreviewLines preview={preview} scope={choices.scope}>
                  <DsText as="p" role="base" className="m-0">
                    {t('layout.gtm-schedule-counted-now')}
                  </DsText>
                </CampaignPreviewLines>
              ) : null}
            </>
          ) : (
            <DsText as="p" role="base" className="m-0">
              {t('layout.gtm-schedule-digest-note')}
            </DsText>
          )}
          <div className="flex flex-col gap-ds-4">
            <DsText
              as="span"
              role="meta"
              weight="bold"
              className="text-ds-ink-default-default"
            >
              {t('layout.gtm-schedules-col-when')}
            </DsText>
            <SchedulePicker
              timezone={timezone}
              isEditing={schedule !== null}
              useDefaultTime={schedule === null}
              hideFailureCount
              value={cron}
              onChange={setCron}
              onConfigChange={setConfig}
              onValidationChange={setScheduleValid}
              showErrors={showScheduleErrors}
              initialConfig={initialConfig}
            />
          </div>
          <Alert tone="information" role="note">
            <AlertDescription className="flex flex-col gap-ds-4">
              {model.loading ? null : (
                <span>
                  {model.provider
                    ? t('layout.gtm-schedule-note-model', {
                        model: model.label,
                      })
                    : t('layout.gtm-research-no-model')}
                </span>
              )}
              <span>{t('layout.gtm-schedule-note-open')}</span>
              <span>{t('layout.gtm-schedule-note-failures')}</span>
              {!campaign && model.provider ? (
                <span>
                  {t('layout.gtm-digest-sent-to-model', { model: model.label })}
                </span>
              ) : null}
              {campaign && searchConfigured === false ? (
                <span>{t('layout.gtm-research-no-search')}</span>
              ) : null}
            </AlertDescription>
          </Alert>
          {error ? (
            <Alert tone="error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
        </form>
      </DialogContentSection>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={saving}
        >
          {t('layout.cancel')}
        </Button>
        <Button
          type="submit"
          form="gtm-schedule-form"
          variant="primary"
          disabled={!canSave || saving}
        >
          {saving
            ? t('layout.gtm-campaign-saving')
            : t('layout.gtm-campaign-save')}
        </Button>
      </DialogFooter>
    </>
  );
}
