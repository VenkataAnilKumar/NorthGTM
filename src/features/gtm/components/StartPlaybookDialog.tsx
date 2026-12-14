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
import { Textarea } from '@/components/ui/textarea';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { gtmErrorMessage } from '../api';
import { NoModelConfiguredError } from '../modelSettings';
import type { Playbook, PlaybookInput, RunRecord } from '../types';
import { useReturnFocus } from '../useReturnFocus';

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
}

const FILLED_FROM_SPACE = ['persona', 'angle'];

function initialValues(
  playbook: Playbook,
  defaults: Record<string, string> | undefined
): Record<string, string> {
  return Object.fromEntries(
    playbook.inputs.map((input) => [
      input.name,
      FILLED_FROM_SPACE.includes(input.name)
        ? (defaults?.[input.name] ?? '')
        : input.type === 'choice'
          ? (input.options[0] ?? '')
          : '',
    ])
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
    setValues(initialValues(playbook, defaults));
    setMissing(new Set());
    setError(null);
    // Only a newly opened playbook starts afresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playbookId]);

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
    if (input.type === 'choice') {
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
                disabled={submitting}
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
