// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  GtmApiError,
  getDealStages,
  gtmErrorMessage,
  saveDealStages,
} from '../api';
import type { DealStage, DealStages, StageMark } from '../types';
import { useReturnFocus } from '../useReturnFocus';

const MARKS: readonly StageMark[] = ['open', 'won', 'lost'];

const keyOf = (stage: Pick<DealStage, 'pipeline' | 'stage'>) =>
  `${stage.pipeline}\u0000${stage.stage}`;

interface DealStagesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  spaceId: string;
  /** Put focus on the first stage not marked yet, as after Mark stages. */
  focusUnmarked?: boolean;
  onSaved: () => void;
  /** Where focus goes on close when the opener is gone. */
  fallbackFocus?: () => HTMLElement | null;
}

/**
 * Mark which CSV stages mean won and which lost; every other stage is open.
 * Saving changes no digest already made (A-3).
 */
export default function DealStagesDialog({
  open,
  onOpenChange,
  spaceId,
  focusUnmarked = false,
  onSaved,
  fallbackFocus,
}: DealStagesDialogProps) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const [data, setData] = useState<DealStages | null>(null);
  const [marks, setMarks] = useState<Map<string, StageMark>>(new Map());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const firstUnmarked = useRef<HTMLButtonElement>(null);
  const focused = useRef(false);

  const load = useCallback(async () => {
    setData(null);
    setLoadError(null);
    setConflict(false);
    setError(null);
    try {
      const read = await getDealStages(spaceId);
      setData(read);
      setMarks(new Map(read.stages.map((stage) => [keyOf(stage), stage.mark])));
    } catch (caught) {
      setLoadError(gtmErrorMessage(caught));
    }
  }, [spaceId]);

  useEffect(() => {
    if (!open) return;
    focused.current = false;
    void load();
  }, [open, load]);

  useEffect(() => {
    if (!open || !focusUnmarked || !data || focused.current) return;
    focused.current = true;
    firstUnmarked.current?.focus();
  }, [open, focusUnmarked, data]);

  const handleOpenChange = (next: boolean) => {
    if (!saving) onOpenChange(next);
  };

  const save = async () => {
    if (!data || saving) return;
    setSaving(true);
    setError(null);
    setConflict(false);
    try {
      await saveDealStages(
        spaceId,
        data.revision,
        data.stages.map((stage) => ({
          pipeline: stage.pipeline,
          stage: stage.stage,
          mark: marks.get(keyOf(stage)) ?? stage.mark,
        }))
      );
      onOpenChange(false);
      onSaved();
    } catch (caught) {
      if (caught instanceof GtmApiError && caught.status === 409)
        setConflict(true);
      else
        setError(
          t('layout.gtm-save-failed', { message: gtmErrorMessage(caught) })
        );
    } finally {
      setSaving(false);
    }
  };

  const unmarked = data?.stages.filter((stage) => !stage.marked) ?? [];
  const marked = data?.stages.filter((stage) => stage.marked) ?? [];

  const row = (stage: DealStage, first: boolean) => {
    const label = stage.pipeline
      ? t('layout.gtm-deal-stage-in-pipeline', {
          stage: stage.stage,
          pipeline: stage.pipeline,
        })
      : stage.stage;
    const key = keyOf(stage);
    return (
      <TableRow key={key}>
        <TableCell>{stage.pipeline}</TableCell>
        <TableCell>{stage.stage}</TableCell>
        <TableCell>
          <Select
            value={marks.get(key) ?? stage.mark}
            onValueChange={(value) =>
              setMarks((prev) => new Map(prev).set(key, value as StageMark))
            }
          >
            <SelectTrigger
              ref={first ? firstUnmarked : undefined}
              size="sm"
              variant="secondary"
              aria-label={label}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {MARKS.map((mark) => (
                  <SelectItem key={mark} value={mark}>
                    {t(`layout.gtm-deal-stage-${mark}`)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </TableCell>
      </TableRow>
    );
  };

  let body;
  if (loadError) {
    body = (
      <Alert tone="error">
        <AlertDescription className="flex items-center justify-between gap-ds-12">
          <span>
            {t('layout.gtm-deal-stages-error', { message: loadError })}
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
  } else if (!data) {
    body = (
      <div
        role="status"
        aria-label={t('layout.gtm-deal-stages-loading')}
        className="flex flex-col gap-ds-8"
      >
        <Skeleton className="h-ds-control-md w-full" />
        <Skeleton className="h-ds-control-md w-full" />
      </div>
    );
  } else {
    body = (
      <Table aria-label={t('layout.gtm-deal-stages-title')}>
        <TableHeader>
          <TableRow>
            <TableHead>{t('layout.gtm-deals-field-pipeline')}</TableHead>
            <TableHead>{t('layout.gtm-deals-field-stage')}</TableHead>
            <TableHead>{t('layout.gtm-deal-stages-col-mark')}</TableHead>
          </TableRow>
        </TableHeader>
        {unmarked.length > 0 ? (
          <TableBody>
            <TableRow>
              <TableHead scope="rowgroup" colSpan={3}>
                {t('layout.gtm-deal-stages-not-marked')}
              </TableHead>
            </TableRow>
            {unmarked.map((stage, index) => row(stage, index === 0))}
          </TableBody>
        ) : null}
        <TableBody>{marked.map((stage) => row(stage, false))}</TableBody>
      </Table>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size="md"
        overlayVariant="dimmed"
        onOpenAutoFocus={returnFocus.onOpenAutoFocus}
        onCloseAutoFocus={(event) => {
          returnFocus.onCloseAutoFocus(event);
          const fallback = event.defaultPrevented ? null : fallbackFocus?.();
          if (fallback) {
            event.preventDefault();
            fallback.focus();
          }
        }}
      >
        <DialogHeader title={t('layout.gtm-deal-stages-title')} />
        <DialogContentSection className="scrollbar-always-visible flex flex-col gap-ds-12 overflow-y-auto">
          <DsText as="p" role="base" className="m-0">
            {t('layout.gtm-deal-stages-body')}
          </DsText>
          {body}
          {conflict ? (
            <Alert tone="error">
              <AlertDescription className="flex items-center justify-between gap-ds-12">
                <span>{t('layout.gtm-deal-stages-conflict')}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void load()}
                >
                  {t('layout.gtm-reload')}
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}
          {error ? (
            <Alert tone="error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
        </DialogContentSection>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={() => handleOpenChange(false)}
          >
            {t('layout.cancel')}
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={saving || !data}
            onClick={() => void save()}
          >
            {saving ? t('layout.gtm-campaign-saving') : t('layout.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
