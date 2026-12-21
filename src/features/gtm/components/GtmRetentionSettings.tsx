// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
import { DsText } from '@/components/ui/ds-text';
import { formFieldNoteTextClassName } from '@/components/ui/formFieldSurface';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getRetention,
  gtmErrorMessage,
  previewRetention,
  saveRetention,
} from '../api';
import { refreshLists } from '../pagedList';
import { refreshAllRuns } from '../runsPoll';
import type { RetentionDeleted } from '../types';
import { focusAfterDialogs } from '../useReturnFocus';
import { CountingLine, DeletionCountList } from './DeletionCounts';

const MIN_DAYS = 30;
const MAX_DAYS = 3650;
/** The age the field starts at when the setting is first turned on. */
const FIRST_DAYS = 90;

function parseDays(text: string): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const days = Number(text.trim());
  return days >= MIN_DAYS && days <= MAX_DAYS ? days : null;
}

/**
 * Space settings > Delete old records (D-6): off by default; when on, the
 * Brain deletes runs older than the age, at start, daily and when saved.
 */
export default function GtmRetentionSettings({
  spaceId,
  readOnly,
  headingLevel,
  onDeleted,
}: {
  spaceId: string;
  readOnly: boolean;
  headingLevel: 'h2' | 'h4';
  /** A save ran a pass; the deletion log may have a new line. */
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const ids = useId();
  const headingId = `${ids}-heading`;
  const switchId = `${ids}-switch`;
  const daysId = `${ids}-days`;
  const daysNoteId = `${ids}-days-note`;
  const switchRef = useRef<HTMLButtonElement>(null);
  const daysInput = useRef<HTMLInputElement>(null);
  // undefined until loaded; null is off.
  const [saved, setSaved] = useState<number | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [daysText, setDaysText] = useState(String(FIRST_DAYS));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  // The confirmation: the age it is for and what a pass deletes now.
  const [confirming, setConfirming] = useState<number | null>(null);
  const [preview, setPreview] = useState<RetentionDeleted | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const latestPreview = useRef(0);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const { days } = await getRetention(spaceId);
      setSaved(days);
      setEnabled(days !== null);
      setDaysText(String(days ?? FIRST_DAYS));
    } catch (caught) {
      setLoadError(gtmErrorMessage(caught));
    }
  }, [spaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const days = parseDays(daysText);
  const daysInvalid = enabled && days === null;
  const value = enabled ? days : null;
  const changed = saved !== undefined && (daysInvalid || value !== saved);

  const count = async (age: number) => {
    const request = ++latestPreview.current;
    setPreview(null);
    setPreviewError(null);
    try {
      const counted = await previewRetention(spaceId, age);
      if (request === latestPreview.current) setPreview(counted);
    } catch (caught) {
      if (request === latestPreview.current) {
        setPreviewError(gtmErrorMessage(caught));
      }
    }
  };

  const store = async (next: number | null) => {
    setSaving(true);
    setSaveError(null);
    setStatus('');
    try {
      const result = await saveRetention(spaceId, next);
      setSaved(result.days);
      setConfirming(null);
      setStatus(
        result.days === null
          ? t('layout.gtm-retention-off-saved')
          : t('layout.gtm-retention-saved', { count: result.days })
      );
      if (result.runs > 0) {
        onDeleted();
        void refreshAllRuns();
        void refreshLists();
      }
      focusAfterDialogs(switchRef.current);
    } catch (caught) {
      setSaveError(
        t('layout.gtm-save-failed', { message: gtmErrorMessage(caught) })
      );
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    if (saving || !changed) return;
    if (daysInvalid) {
      daysInput.current?.focus();
      return;
    }
    if (value === null) {
      void store(null);
      return;
    }
    setSaveError(null);
    setConfirming(value);
    void count(value);
  };

  const confirm = () => {
    if (confirming === null || saving) return;
    if (previewError) void count(confirming);
    else if (preview) void store(confirming);
  };

  const closeConfirm = () => {
    if (saving) return;
    latestPreview.current += 1;
    setConfirming(null);
    setSaveError(null);
  };

  let body;
  if (loadError) {
    body = (
      <Alert tone="error">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-ds-12">
          <span>
            {t('layout.gtm-space-load-error', { message: loadError })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void load()}
          >
            {t('layout.gtm-retry')}
          </Button>
        </AlertDescription>
      </Alert>
    );
  } else if (saved === undefined) {
    body = null;
  } else if (readOnly) {
    body = (
      <DsText as="p" role="base" className="m-0">
        {saved === null
          ? t('layout.space-overview-remote-off')
          : `${t('layout.gtm-retention-days')}: ${saved}`}
      </DsText>
    );
  } else {
    body = (
      <div className="flex flex-col gap-ds-stack-related">
        <div className="flex items-center gap-ds-control-gap">
          <Switch
            ref={switchRef}
            id={switchId}
            checked={enabled}
            disabled={saving}
            onCheckedChange={(on) => {
              setEnabled(on);
              setStatus('');
              if (on && parseDays(daysText) === null) {
                setDaysText(String(saved ?? FIRST_DAYS));
              }
            }}
          />
          <Label htmlFor={switchId} className="text-ds-ink-default-default">
            {t('layout.gtm-retention')}
          </Label>
        </div>
        {enabled ? (
          <div className="flex max-w-xs flex-col gap-ds-4">
            <Label
              htmlFor={daysId}
              className="font-bold text-ds-ink-default-default"
            >
              {t('layout.gtm-retention-days')}
            </Label>
            <Input
              ref={daysInput}
              id={daysId}
              type="number"
              size="sm"
              min={MIN_DAYS}
              max={MAX_DAYS}
              step={1}
              disabled={saving}
              value={daysText}
              aria-invalid={daysInvalid}
              aria-describedby={daysInvalid ? daysNoteId : undefined}
              state={daysInvalid ? 'error' : 'default'}
              onChange={(event) => {
                setDaysText(event.target.value);
                setStatus('');
              }}
            />
            {daysInvalid ? (
              <DsText
                as="p"
                id={daysNoteId}
                role="meta"
                className={`m-0 ${formFieldNoteTextClassName('error')}`}
              >
                {t('layout.gtm-retention-days-invalid')}
              </DsText>
            ) : null}
          </div>
        ) : null}
        <div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!changed || saving}
            onClick={save}
          >
            {saving && confirming === null
              ? t('layout.gtm-saving')
              : t('layout.save')}
          </Button>
        </div>
        {saveError && confirming === null ? (
          <Alert tone="error" role="alert">
            <AlertDescription>{saveError}</AlertDescription>
          </Alert>
        ) : null}
      </div>
    );
  }

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-ds-stack-related"
    >
      <DsText
        as={headingLevel}
        id={headingId}
        role="title"
        weight="semibold"
        className="m-0"
      >
        {t('layout.gtm-retention')}
      </DsText>
      <DsText role="base" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-retention-description')}
      </DsText>
      {body}
      <div aria-live="polite">
        {status ? (
          <DsText as="p" role="meta" className="m-0 text-ds-ink-muted-default">
            {status}
          </DsText>
        ) : null}
      </div>

      <ConfirmModal
        isOpen={confirming !== null}
        onClose={closeConfirm}
        onConfirm={confirm}
        closeOnConfirm={false}
        title={t('layout.gtm-retention-confirm-title', {
          count: confirming ?? value ?? FIRST_DAYS,
        })}
        confirmText={t(
          saving
            ? 'layout.deleting'
            : previewError || saveError
              ? 'layout.retry'
              : saved === null
                ? 'layout.gtm-retention-turn-on'
                : 'layout.save'
        )}
        cancelText={t('layout.cancel')}
        confirmVariant="primary"
        confirmTone="error"
        confirmDisabled={saving || (!preview && !previewError)}
        cancelDisabled={saving}
      >
        <div className="flex flex-col gap-ds-stack-related">
          {!preview && !previewError ? <CountingLine /> : null}
          {previewError ? (
            <Alert tone="error">
              <AlertDescription>
                {t('layout.gtm-delete-count-failed', {
                  message: previewError,
                })}
              </AlertDescription>
            </Alert>
          ) : null}
          {preview ? (
            <DeletionCountList runs={preview.runs} drafts={preview.drafts} />
          ) : null}
          <DsText as="p" role="base" className="m-0">
            {t('layout.gtm-retention-then-daily')}
          </DsText>
          <DsText as="p" role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-delete-stays')}
          </DsText>
          {saveError ? (
            <Alert tone="error" role="alert">
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}
        </div>
      </ConfirmModal>
    </section>
  );
}
