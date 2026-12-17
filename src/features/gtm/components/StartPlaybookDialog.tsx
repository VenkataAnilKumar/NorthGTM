// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { gtmErrorMessage } from '../api';
import { listAllDealExports, previousExport } from '../deals';
import { NoModelConfiguredError } from '../modelSettings';
import { useGtmModel } from '../onboarding';
import type { DealExport, Playbook, PlaybookInput, RunRecord } from '../types';
import { useReturnFocus } from '../useReturnFocus';
import { useFormatTime } from './Evidence';

interface StartPlaybookDialogProps {
  playbook: Playbook | null;
  onOpenChange: (open: boolean) => void;
  /** Values for inputs named `persona` and `angle`, from the Space. */
  defaults?: Record<string, string>;
  onSubmit: (
    playbookId: string,
    inputs: Record<string, string>
  ) => Promise<RunRecord>;
  onStarted: (run: RunRecord) => void;
  /** The Space whose deal exports an `export` input lists. */
  spaceId?: string | null;
  /** Values chosen before opening, such as the export a row ran from. */
  initialValues?: Record<string, string>;
  /** Go to Deals, when an `export` input has no export to choose. */
  onOpenDeals?: () => void;
}

const FILLED_FROM_SPACE = ['persona', 'angle'];

function initialValues(
  playbook: Playbook,
  defaults: Record<string, string> | undefined,
  chosen: Record<string, string> | undefined
): Record<string, string> {
  return Object.fromEntries(
    playbook.inputs.map((input) => [
      input.name,
      chosen?.[input.name] ??
        (FILLED_FROM_SPACE.includes(input.name)
          ? (defaults?.[input.name] ?? '')
          : input.type === 'choice'
            ? (input.options[0] ?? '')
            : ''),
    ])
  );
}

interface ExportsState {
  exports: DealExport[];
  loading: boolean;
  error: string | null;
}

/** The Space's exports for an `export` input, read each time the dialog opens. */
function useExportChoices(spaceId: string | null, enabled: boolean) {
  const [state, setState] = useState<ExportsState>({
    exports: [],
    loading: enabled,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    if (!spaceId) {
      setState({ exports: [], loading: false, error: null });
      return;
    }
    let live = true;
    setState({ exports: [], loading: true, error: null });
    listAllDealExports(spaceId).then(
      (exports) => {
        if (live) setState({ exports, loading: false, error: null });
      },
      (caught) => {
        if (live)
          setState({
            exports: [],
            loading: false,
            error: gtmErrorMessage(caught),
          });
      }
    );
    return () => {
      live = false;
    };
  }, [spaceId, enabled, attempt]);
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}

/**
 * The export a digest runs on: a Select of the Space's exports, newest
 * first, what it is compared with, and what the model is sent (A-14).
 */
function ExportField({
  input,
  value,
  onChange,
  choices,
  register,
  onOpenDeals,
}: {
  input: PlaybookInput;
  value: string;
  onChange: (value: string) => void;
  choices: ReturnType<typeof useExportChoices>;
  register: (node: HTMLElement | null) => void;
  onOpenDeals?: () => void;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const model = useGtmModel();
  const id = `gtm-input-${input.name}`;
  const nameOf = (item: DealExport) =>
    item.source === 'hubspot'
      ? t('layout.gtm-deals-hubspot-source')
      : item.name;
  const meta = 'm-0 text-ds-ink-muted-default';

  if (choices.loading) {
    return (
      <div
        role="status"
        aria-label={t('layout.gtm-deals-loading')}
        className="flex flex-col gap-ds-8"
      >
        <Skeleton className="h-ds-control-md w-full" />
      </div>
    );
  }
  if (choices.error) {
    return (
      <Alert tone="error">
        <AlertDescription className="flex items-center justify-between gap-ds-12">
          <span>{t('layout.gtm-deals-error', { message: choices.error })}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={choices.retry}
          >
            {t('layout.gtm-retry')}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  if (choices.exports.length === 0) {
    return (
      <div className="flex flex-col items-start gap-ds-8">
        <DsText as="p" role="base" className="m-0">
          {t('layout.gtm-digest-no-exports')}
        </DsText>
        {onOpenDeals ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onOpenDeals}
          >
            {t('layout.gtm-digest-open-deals')}
          </Button>
        ) : null}
      </div>
    );
  }
  const chosen = choices.exports.find((item) => item.id === value) ?? null;
  const previous = chosen ? previousExport(choices.exports, chosen) : null;
  return (
    <div className="flex flex-col gap-ds-4">
      <span
        id={`${id}-label`}
        className="text-ds-text-meta font-bold text-ds-ink-default-default"
      >
        {input.label}
      </span>
      <Select value={value || undefined} onValueChange={onChange}>
        <SelectTrigger
          ref={register}
          variant="secondary"
          wrapperClassName="w-full"
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-compared`}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent fitTrigger>
          <SelectGroup>
            {choices.exports.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {t('layout.gtm-digest-export-option', {
                  name: nameOf(item),
                  time: formatTime(item.loaded_at),
                  count: item.deal_count,
                })}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <DsText id={`${id}-compared`} as="p" role="meta" className={meta}>
        {previous
          ? t('layout.gtm-digest-compared-with', {
              name: nameOf(previous),
              time: formatTime(previous.loaded_at),
            })
          : t('layout.gtm-digest-no-previous-source')}
      </DsText>
      {model.label ? (
        <DsText as="p" role="meta" className={meta}>
          {t('layout.gtm-digest-sent-to-model', { model: model.label })}
        </DsText>
      ) : null}
      {!model.loading && !model.provider ? (
        <DsText as="p" role="meta" className={meta}>
          {t('layout.gtm-research-no-model')}
        </DsText>
      ) : null}
    </div>
  );
}

/**
 * Starts a playbook that takes no contact (battlecard, launch kit): one
 * field per input, in the playbook's order.
 */
export default function StartPlaybookDialog({
  playbook,
  onOpenChange,
  defaults,
  onSubmit,
  onStarted,
  spaceId = null,
  initialValues: chosenValues,
  onOpenDeals,
}: StartPlaybookDialogProps) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const [values, setValues] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState<ReadonlySet<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fields = useRef(new Map<string, HTMLElement>());
  const playbookId = playbook?.id;
  useEffect(() => {
    if (!playbook) return;
    setValues(initialValues(playbook, defaults, chosenValues));
    setMissing(new Set());
    setError(null);
    // Only a newly opened playbook starts afresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playbookId]);
  const exportInput =
    playbook?.inputs.find((input) => input.type === 'export') ?? null;
  const choices = useExportChoices(spaceId, exportInput !== null);
  // The newest export is chosen unless one was chosen before opening.
  const exportName = exportInput?.name;
  const newest = choices.exports[0]?.id;
  useEffect(() => {
    if (!exportName || !newest) return;
    setValues((prev) =>
      prev[exportName] ? prev : { ...prev, [exportName]: newest }
    );
  }, [exportName, newest]);
  const noExport =
    exportInput !== null && !(values[exportInput.name] ?? '').trim();

  const handleOpenChange = (next: boolean) => {
    if (!submitting) onOpenChange(next);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!playbook || submitting) return;
    const empty = playbook.inputs.filter(
      (input) => input.required && !(values[input.name] ?? '').trim()
    );
    setMissing(new Set(empty.map((input) => input.name)));
    if (empty.length > 0) {
      fields.current.get(empty[0].name)?.focus();
      return;
    }
    const inputs = Object.fromEntries(
      playbook.inputs.flatMap((input) => {
        const value = (values[input.name] ?? '').trim();
        return value ? [[input.name, value]] : [];
      })
    );
    setSubmitting(true);
    setError(null);
    try {
      const run = await onSubmit(playbook.id, inputs);
      onOpenChange(false);
      onStarted(run);
    } catch (caught) {
      setError(
        caught instanceof NoModelConfiguredError
          ? t('layout.gtm-research-no-model')
          : t('layout.gtm-research-start-failed', {
              message: gtmErrorMessage(caught),
            })
      );
    } finally {
      setSubmitting(false);
    }
  };

  const field = (input: PlaybookInput) => {
    const id = `gtm-input-${input.name}`;
    const errorId = `${id}-error`;
    const invalid = missing.has(input.name);
    const value = values[input.name] ?? '';
    const set = (next: string) =>
      setValues((prev) => ({ ...prev, [input.name]: next }));
    const register = (node: HTMLElement | null) => {
      if (node) fields.current.set(input.name, node);
      else fields.current.delete(input.name);
    };
    const described = invalid ? errorId : undefined;
    let control;
    if (input.type === 'export') {
      return (
        <ExportField
          key={input.name}
          input={input}
          value={value}
          onChange={set}
          choices={choices}
          register={register}
          onOpenDeals={
            onOpenDeals
              ? () => {
                  onOpenChange(false);
                  onOpenDeals();
                }
              : undefined
          }
        />
      );
    } else if (input.type === 'choice') {
      control = (
        <div className="flex flex-col gap-ds-4">
          <span
            id={`${id}-label`}
            className="text-ds-text-meta font-bold text-ds-ink-default-default"
          >
            {input.required
              ? input.label
              : `${input.label} ${t('layout.optional-parenthetical')}`}
          </span>
          <Select value={value} onValueChange={set}>
            <SelectTrigger
              ref={register}
              variant="secondary"
              aria-labelledby={`${id}-label`}
              aria-describedby={described}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {input.options.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      );
    } else if (input.type === 'list') {
      control = (
        <Textarea
          ref={register}
          title={
            input.required
              ? input.label
              : `${input.label} ${t('layout.optional-parenthetical')}`
          }
          aria-label={input.label}
          aria-describedby={described}
          required={input.required}
          state={invalid ? 'error' : 'default'}
          aria-invalid={invalid || undefined}
          value={value}
          onChange={(event) => set(event.target.value)}
          note={t('layout.gtm-input-list-hint')}
        />
      );
    } else {
      control = (
        <Input
          ref={register}
          type={input.type === 'number' ? 'number' : 'text'}
          title={input.label}
          aria-label={input.label}
          aria-describedby={described}
          required={input.required}
          optional={!input.required}
          state={invalid ? 'error' : 'default'}
          aria-invalid={invalid || undefined}
          value={value}
          onChange={(event) => set(event.target.value)}
          autoComplete="off"
        />
      );
    }
    return (
      <div key={input.name} className="flex flex-col gap-ds-4">
        {control}
        {invalid ? (
          <DsText
            id={errorId}
            role="meta"
            className="m-0 text-ds-text-status-error-strong-default"
          >
            {t('layout.gtm-input-required', { label: input.label })}
          </DsText>
        ) : null}
      </div>
    );
  };

  return (
    <Dialog open={playbook !== null} onOpenChange={handleOpenChange}>
      <DialogContent size="lg" overlayVariant="dimmed" {...returnFocus}>
        {playbook ? (
          <>
            <DialogHeader
              title={playbook.name}
              subtitle={playbook.description}
            />
            <DialogContentSection>
              <form
                id="gtm-start-playbook-form"
                noValidate
                onSubmit={(event) => void handleSubmit(event)}
                className="flex flex-col gap-ds-16"
              >
                {playbook.inputs.map(field)}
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
                onClick={() => handleOpenChange(false)}
                disabled={submitting}
              >
                {t('layout.cancel')}
              </Button>
              <Button
                type="submit"
                form="gtm-start-playbook-form"
                variant="primary"
                disabled={submitting || noExport}
              >
                {submitting
                  ? t('layout.gtm-research-starting')
                  : t('layout.gtm-start')}
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
