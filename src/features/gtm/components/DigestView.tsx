// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogContentSection,
  DialogHeader,
} from '@/components/ui/dialog';
import { DsText } from '@/components/ui/ds-text';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { TFunction } from 'i18next';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listFigureDeals } from '../api';
import { CHANGE_FIGURES, figureLabel, useFormatAmount } from '../deals';
import { asApiError } from '../runsPoll';
import type { DigestFigure, FigureDeal, PipelineDigest } from '../types';
import { useReturnFocus } from '../useReturnFocus';
import { useFormatOccurredOn, useFormatTime } from './Evidence';

/** The figure tables' scopes: all pipelines, then each pipeline in order. */
function scopesOf(figures: readonly DigestFigure[]) {
  const scopes: { pipeline: string | null; figures: number[] }[] = [];
  figures.forEach((figure, index) => {
    let scope = scopes.find((item) => item.pipeline === figure.pipeline);
    if (!scope) {
      scope = { pipeline: figure.pipeline, figures: [] };
      scopes.push(scope);
    }
    scope.figures.push(index);
  });
  return scopes.sort(
    (a, b) => Number(a.pipeline !== null) - Number(b.pipeline !== null)
  );
}

function scopeName(pipeline: string | null, t: TFunction): string {
  return pipeline === null ? t('layout.gtm-digest-all-pipelines') : pipeline;
}

/** "Q4 deals.csv (date) compared with Q3 deals.csv (date)." */
export function ComparisonLine({ digest }: { digest: PipelineDigest }) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  return (
    <DsText as="p" role="base" className="m-0 text-ds-ink-muted-default">
      {digest.previous
        ? t('layout.gtm-digest-comparison', {
            export: digest.export.name,
            time: formatTime(digest.export.loaded_at),
            previous: digest.previous.name,
            previousTime: formatTime(digest.previous.loaded_at),
          })
        : t('layout.gtm-digest-no-previous')}
    </DsText>
  );
}

/** "12 deals have no amount." and the same for close dates, when any. */
export function MissingDataLines({
  missingAmount,
  missingCloseDate,
}: {
  missingAmount: number;
  missingCloseDate: number;
}) {
  const { t } = useTranslation();
  return (
    <>
      {missingAmount > 0 ? (
        <DsText as="p" role="base" className="m-0">
          {t('layout.gtm-deals-missing-amount', { count: missingAmount })}
        </DsText>
      ) : null}
      {missingCloseDate > 0 ? (
        <DsText as="p" role="base" className="m-0">
          {t('layout.gtm-deals-missing-close-date', {
            count: missingCloseDate,
          })}
        </DsText>
      ) : null}
    </>
  );
}

/** One table per scope, each figure with its deals behind Show deals. */
export function FigureTables({
  runId,
  digest,
}: {
  runId: string;
  digest: PipelineDigest;
}) {
  const { t } = useTranslation();
  const formatAmount = useFormatAmount();
  const [shown, setShown] = useState<number | null>(null);
  const currency = digest.export.currency;
  return (
    <div className="flex flex-col gap-ds-16">
      {scopesOf(digest.figures).map((scope) => {
        const name = scopeName(scope.pipeline, t);
        return (
          <section
            key={scope.pipeline ?? ''}
            className="flex flex-col gap-ds-8"
          >
            <DsText as="h4" role="base" weight="semibold" className="m-0">
              {name}
            </DsText>
            <Table aria-label={name}>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('layout.gtm-digest-col-figure')}</TableHead>
                  <TableHead className="text-right">
                    {t('layout.gtm-deals-col-deals')}
                  </TableHead>
                  <TableHead className="text-right">
                    {t('layout.gtm-deals-field-amount')}
                  </TableHead>
                  <TableHead>
                    <span className="sr-only">
                      {t('layout.gtm-digest-show-deals')}
                    </span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scope.figures.map((index) => {
                  const figure = digest.figures[index];
                  const label = figureLabel(figure, t);
                  return (
                    <TableRow key={index}>
                      <TableCell>{label}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {figure.count}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        {/* Changes show counts only; their deals show the values. */}
                        {CHANGE_FIGURES.has(figure.name)
                          ? null
                          : formatAmount(figure.amount, currency)}
                      </TableCell>
                      <TableCell className="text-right">
                        {figure.count > 0 ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={t('layout.gtm-digest-show-deals-for', {
                              count: figure.count,
                              figure: label,
                            })}
                            onClick={() => setShown(index)}
                          >
                            {t('layout.gtm-digest-show-deals')}
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </section>
        );
      })}
      <MissingDataLines
        missingAmount={digest.missing_amount}
        missingCloseDate={digest.missing_close_date}
      />
      <FigureDealsDialog
        runId={runId}
        digest={digest}
        index={shown}
        onClose={() => setShown(null)}
      />
    </div>
  );
}

const DEAL_PAGE = 100;

interface DealsState {
  deals: FigureDeal[];
  next: number | null;
  loading: boolean;
  error: string | null;
}

/** A figure's deals, 100 at a time; focus returns to its Show deals. */
function FigureDealsDialog({
  runId,
  digest,
  index,
  onClose,
}: {
  runId: string;
  digest: PipelineDigest;
  /** The figure shown; the dialog is open while this is set. */
  index: number | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const formatAmount = useFormatAmount();
  const formatDate = useFormatOccurredOn();
  const [state, setState] = useState<DealsState>({
    deals: [],
    next: null,
    loading: true,
    error: null,
  });
  const latest = useRef(0);
  const figure = index === null ? null : (digest.figures[index] ?? null);
  const currency = digest.export.currency;

  const load = useCallback(
    async (cursor: number | null) => {
      if (index === null) return;
      const request = ++latest.current;
      setState((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const page = await listFigureDeals(runId, index, cursor);
        if (request !== latest.current) return;
        setState((prev) => ({
          deals: cursor !== null ? [...prev.deals, ...page.deals] : page.deals,
          next: page.next_cursor,
          loading: false,
          error: null,
        }));
      } catch (caught) {
        if (request !== latest.current) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: asApiError(caught).message,
        }));
      }
    },
    [runId, index]
  );

  useEffect(() => {
    if (index === null) return;
    setState({ deals: [], next: null, loading: true, error: null });
    void load(null);
    return () => {
      latest.current += 1;
    };
  }, [index, load]);

  const change = figure !== null && CHANGE_FIGURES.has(figure.name);
  const allPipelines = figure?.pipeline === null;
  const stageText = (stage: string, pipeline: string) =>
    allPipelines && pipeline
      ? t('layout.gtm-deal-stage-in-pipeline', { stage, pipeline })
      : stage;
  const none = (
    <>
      <span aria-hidden>–</span>
      <span className="sr-only">{t('layout.none')}</span>
    </>
  );
  const amountText = (amount: string | null) =>
    amount === null ? null : formatAmount(amount, currency);
  const dateText = (date: string | null) =>
    date === null ? null : formatDate(date);

  /** "Proposal → Won" for the figure's kind of change. */
  const beforeText = (deal: FigureDeal): string | null => {
    const before = deal.before;
    if (!before || !figure) return null;
    let old: string | null;
    let now: string | null;
    if (figure.name === 'stage_changed') {
      const moved = before.pipeline !== deal.pipeline;
      old = moved
        ? t('layout.gtm-deal-stage-in-pipeline', {
            stage: before.stage,
            pipeline: before.pipeline,
          })
        : before.stage;
      now = moved
        ? t('layout.gtm-deal-stage-in-pipeline', {
            stage: deal.stage,
            pipeline: deal.pipeline,
          })
        : deal.stage;
    } else if (figure.name === 'close_date_later') {
      old = dateText(before.close_date);
      now = dateText(deal.close_date);
    } else {
      old = amountText(before.amount);
      now = amountText(deal.amount);
    }
    return t('layout.gtm-digest-before', {
      old: old ?? t('layout.none'),
      new: now ?? t('layout.none'),
    });
  };
  const remaining = figure ? figure.count - state.deals.length : 0;

  return (
    <Dialog
      open={figure !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent size="lg" overlayVariant="dimmed" {...returnFocus}>
        {figure ? (
          <>
            <DialogHeader
              title={figureLabel(figure, t)}
              subtitle={scopeName(figure.pipeline, t)}
            />
            <DialogContentSection className="scrollbar-always-visible flex flex-col gap-ds-12 overflow-y-auto">
              {state.deals.length > 0 ? (
                <Table aria-label={figureLabel(figure, t)}>
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        {t('layout.gtm-deals-field-deal-id')}
                      </TableHead>
                      <TableHead>{t('layout.gtm-digest-col-deal')}</TableHead>
                      <TableHead>{t('layout.gtm-deals-field-stage')}</TableHead>
                      <TableHead className="text-right">
                        {t('layout.gtm-deals-field-amount')}
                      </TableHead>
                      <TableHead>
                        {t('layout.gtm-deals-field-close-date')}
                      </TableHead>
                      <TableHead className="text-right">
                        {t('layout.gtm-digest-col-row')}
                      </TableHead>
                      {change ? (
                        <TableHead>
                          {t('layout.gtm-digest-col-before')}
                        </TableHead>
                      ) : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.deals.map((deal) => (
                      <TableRow key={deal.deal_id}>
                        <TableCell className="break-all">
                          {deal.deal_id}
                        </TableCell>
                        <TableCell>{deal.name}</TableCell>
                        <TableCell>
                          {stageText(deal.stage, deal.pipeline)}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap tabular-nums">
                          {amountText(deal.amount) ?? none}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {dateText(deal.close_date) ?? none}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {deal.row ?? none}
                        </TableCell>
                        {change ? (
                          <TableCell>{beforeText(deal) ?? none}</TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : null}
              {state.loading ? (
                <div
                  role="status"
                  aria-label={t('layout.gtm-digest-deals-loading')}
                  className="flex flex-col gap-ds-8"
                >
                  <Skeleton className="h-ds-control-md w-full" />
                  <Skeleton className="h-ds-control-md w-full" />
                </div>
              ) : null}
              {state.error ? (
                <Alert tone="error">
                  <AlertDescription className="flex items-center justify-between gap-ds-12">
                    <span>
                      {t('layout.gtm-digest-deals-error', {
                        message: state.error,
                      })}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void load(state.deals.length ? state.next : null)
                      }
                    >
                      {t('layout.gtm-retry')}
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : null}
              {!state.loading &&
              !state.error &&
              state.next !== null &&
              remaining > 0 ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="self-start"
                  onClick={() => void load(state.next)}
                >
                  {t('layout.gtm-digest-more-deals', {
                    count: Math.min(DEAL_PAGE, remaining),
                  })}
                </Button>
              ) : null}
            </DialogContentSection>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/**
 * A pipeline digest: what it compares, the Analyst's summary, and the
 * figures. On the run page the summary is a card with the figures below; in
 * Review the figures are behind Show figures.
 */
export default function DigestView({
  runId,
  digest,
  placement,
  edit = null,
}: {
  /** The run whose stored deals the figures open. */
  runId: string;
  digest: PipelineDigest;
  placement: 'run' | 'review';
  /** A person's edit of the summary, named under it on the run page. */
  edit?: { editor: string; edited_at: string } | null;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const figuresId = useId();
  const [figuresOpen, setFiguresOpen] = useState(false);
  const summary = (
    <DsText as="p" role="base" className="m-0 whitespace-pre-wrap">
      {digest.summary}
    </DsText>
  );
  return (
    <div className="flex flex-col gap-ds-16">
      <ComparisonLine digest={digest} />
      <section className="flex flex-col gap-ds-8">
        <DsText as="h4" role="base" weight="semibold" className="m-0">
          {t('layout.gtm-digest-summary-title')}
        </DsText>
        {placement === 'run' ? (
          <Card className="flex flex-col gap-ds-8 p-ds-card-inset">
            {summary}
          </Card>
        ) : (
          summary
        )}
        {edit ? (
          <DsText role="meta" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-edited-by', {
              name: edit.editor,
              time: formatTime(edit.edited_at),
            })}
          </DsText>
        ) : null}
      </section>
      {placement === 'run' ? (
        <FigureTables runId={runId} digest={digest} />
      ) : (
        <div className="flex flex-col gap-ds-12">
          <div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={figuresOpen}
              aria-controls={figuresId}
              onClick={() => setFiguresOpen((open) => !open)}
            >
              {t(
                figuresOpen
                  ? 'layout.gtm-digest-hide-figures'
                  : 'layout.gtm-digest-show-figures'
              )}
            </Button>
          </div>
          <div id={figuresId} hidden={!figuresOpen}>
            {figuresOpen ? (
              <FigureTables runId={runId} digest={digest} />
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
