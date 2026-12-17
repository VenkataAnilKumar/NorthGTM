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
import type { TFunction } from 'i18next';
import { useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  GtmApiError,
  gtmErrorMessage,
  loadDealCsv,
  readDealCsvHeader,
} from '../api';
import { NotUtf8Error, readCsv } from '../csvFile';
import { MAX_DEAL_CSV_BYTES } from '../deals';
import type {
  DateOrder,
  DealCsvHeader,
  DealCsvLoaded,
  DealField,
  DealMapping,
} from '../types';
import { useReturnFocus } from '../useReturnFocus';
import { LoadResult, loadedBy } from './LoadDealsResult';

const REQUIRED: readonly DealField[] = [
  'deal_id',
  'name',
  'stage',
  'amount',
  'close_date',
];
const OPTIONAL: readonly DealField[] = ['pipeline', 'currency'];
const FIELDS = [...REQUIRED, ...OPTIONAL];

const FIELD_KEYS: Record<DealField, string> = {
  deal_id: 'layout.gtm-deals-field-deal-id',
  name: 'layout.gtm-deals-field-name',
  stage: 'layout.gtm-deals-field-stage',
  amount: 'layout.gtm-deals-field-amount',
  close_date: 'layout.gtm-deals-field-close-date',
  pipeline: 'layout.gtm-deals-field-pipeline',
  currency: 'layout.gtm-deals-field-currency',
};

/** The Select value for an optional field mapped to no column. */
const NONE = '\u0000none';
const DATE_ORDER = 'date_order';

/** Why a file was refused, in the dialog's words. */
export function dealFileError(error: unknown, t: TFunction): string {
  if (error instanceof NotUtf8Error) return t('layout.gtm-import-not-utf8');
  if (error instanceof GtmApiError) {
    if (error.code === 'deal_csv_too_large' || error.status === 413)
      return t('layout.gtm-deals-too-large');
    if (error.code === 'deal_csv_too_many_rows' && error.rows !== null)
      return t('layout.gtm-deals-too-many-rows', { count: error.rows });
    if (error.code === 'mixed_currency')
      return t('layout.gtm-deals-mixed-currency', {
        count: error.currencies.length,
        currencies: error.currencies.join(', '),
      });
  }
  return t('layout.gtm-deals-load-failed', { message: gtmErrorMessage(error) });
}

type Step = 'file' | 'columns' | 'result';

/** The id of a field's Select, so a refused field can take focus. */
function controlId(name: string): string {
  return `gtm-deals-control-${name}`;
}

interface LoadDealsCsvDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  spaceId: string;
  /** The export is stored; the list reads it again. */
  onLoaded: (result: DealCsvLoaded) => void;
  /** Mark stages: this dialog closes and the Stages dialog opens. */
  onMarkStages: () => void;
  /** Where focus goes on close, such as the new export's row; else the opener. */
  closeFocus?: () => HTMLElement | null;
}

/** Load a CSV export of deals: choose the file, map its columns, see the result. */
export default function LoadDealsCsvDialog({
  open,
  onOpenChange,
  spaceId,
  onLoaded,
  onMarkStages,
  closeFocus,
}: LoadDealsCsvDialogProps) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const fileInput = useRef<HTMLInputElement>(null);
  // Set by Mark stages: the Stages dialog takes focus, not the opener.
  const handedOff = useRef(false);
  const [step, setStep] = useState<Step>('file');
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState('');
  const [header, setHeader] = useState<DealCsvHeader | null>(null);
  const [mapping, setMapping] = useState<Partial<Record<DealField, string>>>(
    {}
  );
  const [dateOrder, setDateOrder] = useState<DateOrder | null>(null);
  const [invalid, setInvalid] = useState<Partial<Record<string, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DealCsvLoaded | null>(null);

  const reset = () => {
    setStep('file');
    setFile(null);
    setText('');
    setHeader(null);
    setMapping({});
    setDateOrder(null);
    setInvalid({});
    setError(null);
    setResult(null);
  };

  const handleOpenChange = (next: boolean) => {
    if (busy) return;
    if (!next) reset();
    onOpenChange(next);
  };

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    setFile(event.target.files?.[0] ?? null);
    setError(null);
    // The same file can be chosen again after it is fixed.
    event.target.value = '';
  };

  const readHeader = async () => {
    if (!file || busy) return;
    setError(null);
    if (file.size > MAX_DEAL_CSV_BYTES) {
      setError(t('layout.gtm-deals-too-large'));
      return;
    }
    setBusy(true);
    try {
      const content = await readCsv(file);
      const read = await readDealCsvHeader(spaceId, content);
      setText(content);
      setHeader(read);
      setMapping(read.proposed);
      setDateOrder(null);
      setInvalid({});
      setStep('columns');
    } catch (caught) {
      setError(dealFileError(caught, t));
    } finally {
      setBusy(false);
    }
  };

  const headers = header
    ? [...new Set(header.headers.filter((name) => name.trim()))]
    : [];
  const closeColumn = mapping.close_date ?? '';
  const needsDateOrder = Boolean(
    header && closeColumn && header.date_order_columns.includes(closeColumn)
  );
  const fieldLabel = (field: DealField) => t(FIELD_KEYS[field]);

  /** The first problem of each field, in form order. */
  const validate = (): Partial<Record<string, string>> => {
    const found: Partial<Record<string, string>> = {};
    const usedBy = new Map<string, DealField>();
    for (const field of FIELDS) {
      const column = mapping[field];
      if (!column) {
        if (REQUIRED.includes(field))
          found[field] = t('layout.gtm-deals-column-required', {
            field: fieldLabel(field),
          });
        continue;
      }
      const earlier = usedBy.get(column);
      if (earlier) {
        found[field] = t('layout.gtm-deals-column-repeated', {
          column,
          field: fieldLabel(earlier),
        });
      } else {
        usedBy.set(column, field);
      }
    }
    if (needsDateOrder && !dateOrder)
      found[DATE_ORDER] = t('layout.gtm-deals-date-order-required');
    return found;
  };

  const load = async () => {
    if (!header || busy) return;
    const problems = validate();
    setInvalid(problems);
    const first = [...FIELDS, DATE_ORDER].find((name) => problems[name]);
    if (first) {
      document.getElementById(controlId(first))?.focus();
      return;
    }
    const body: DealMapping = {
      deal_id: mapping.deal_id ?? '',
      name: mapping.name ?? '',
      stage: mapping.stage ?? '',
      amount: mapping.amount ?? '',
      close_date: mapping.close_date ?? '',
      pipeline: mapping.pipeline ?? null,
      currency: mapping.currency ?? null,
      date_order: needsDateOrder ? dateOrder : null,
    };
    setBusy(true);
    setError(null);
    try {
      const loaded = await loadDealCsv(spaceId, {
        text,
        file_name: file?.name ?? '',
        loaded_by: loadedBy(),
        mapping: body,
      });
      setResult(loaded);
      setStep('result');
      onLoaded(loaded);
    } catch (caught) {
      setError(dealFileError(caught, t));
    } finally {
      setBusy(false);
    }
  };

  const errorAlert = error ? (
    <Alert tone="error">
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  ) : null;

  const columnField = (field: DealField) => {
    const id = `gtm-deals-column-${field}`;
    const optional = OPTIONAL.includes(field);
    const problem = invalid[field];
    return (
      <div key={field} className="flex flex-col gap-ds-4">
        <span
          id={`${id}-label`}
          className="text-ds-text-meta font-bold text-ds-ink-default-default"
        >
          {optional
            ? `${fieldLabel(field)} ${t('layout.optional-parenthetical')}`
            : fieldLabel(field)}
        </span>
        <Select
          value={mapping[field] ?? (optional ? NONE : undefined)}
          onValueChange={(value) => {
            setMapping((prev) => ({
              ...prev,
              [field]: value === NONE ? undefined : value,
            }));
            setInvalid((prev) => ({ ...prev, [field]: undefined }));
          }}
        >
          <SelectTrigger
            id={controlId(field)}
            variant="secondary"
            wrapperClassName="w-full"
            state={problem ? 'error' : undefined}
            aria-labelledby={`${id}-label`}
            aria-describedby={problem ? `${id}-error` : undefined}
            aria-invalid={problem ? true : undefined}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent fitTrigger>
            <SelectGroup>
              {optional ? (
                <SelectItem value={NONE}>{t('layout.none')}</SelectItem>
              ) : null}
              {headers.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {problem ? (
          <DsText
            id={`${id}-error`}
            role="meta"
            className="m-0 text-ds-text-status-error-strong-default"
          >
            {problem}
          </DsText>
        ) : null}
      </div>
    );
  };

  let body;
  let footer;
  if (step === 'result' && result) {
    body = (
      <LoadResult
        exportRecord={result.export}
        skipped={result.skipped}
        newStages={result.new_stages}
      />
    );
    footer = (
      <>
        {result.new_stages > 0 ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              handedOff.current = true;
              reset();
              onMarkStages();
            }}
          >
            {t('layout.gtm-deals-mark-stages')}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="primary"
          onClick={() => handleOpenChange(false)}
        >
          {t('layout.gtm-import-done')}
        </Button>
      </>
    );
  } else if (step === 'columns') {
    const dateProblem = invalid[DATE_ORDER];
    body = (
      <div className="flex flex-col gap-ds-16">
        {FIELDS.map(columnField)}
        {needsDateOrder ? (
          <div className="flex flex-col gap-ds-4">
            <span
              id="gtm-deals-date-order-label"
              className="text-ds-text-meta font-bold text-ds-ink-default-default"
            >
              {t('layout.gtm-deals-date-order')}
            </span>
            <Select
              value={dateOrder ?? undefined}
              onValueChange={(value) => {
                setDateOrder(value as DateOrder);
                setInvalid((prev) => ({ ...prev, [DATE_ORDER]: undefined }));
              }}
            >
              <SelectTrigger
                id={controlId(DATE_ORDER)}
                variant="secondary"
                wrapperClassName="w-full"
                state={dateProblem ? 'error' : undefined}
                aria-labelledby="gtm-deals-date-order-label"
                aria-describedby={
                  dateProblem
                    ? 'gtm-deals-date-order-hint gtm-deals-date-order-error'
                    : 'gtm-deals-date-order-hint'
                }
                aria-invalid={dateProblem ? true : undefined}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent fitTrigger>
                <SelectGroup>
                  <SelectItem value="day_first">
                    {t('layout.gtm-deals-date-order-day-first')}
                  </SelectItem>
                  <SelectItem value="month_first">
                    {t('layout.gtm-deals-date-order-month-first')}
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            <DsText
              id="gtm-deals-date-order-hint"
              role="meta"
              className="m-0 text-ds-ink-muted-default"
            >
              {t('layout.gtm-deals-date-order-hint')}
            </DsText>
            {dateProblem ? (
              <DsText
                id="gtm-deals-date-order-error"
                role="meta"
                className="m-0 text-ds-text-status-error-strong-default"
              >
                {dateProblem}
              </DsText>
            ) : null}
          </div>
        ) : null}
        {errorAlert}
      </div>
    );
    footer = (
      <>
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            setError(null);
            setInvalid({});
            setStep('file');
          }}
        >
          {t('layout.back')}
        </Button>
        <Button
          type="button"
          variant="primary"
          disabled={busy}
          onClick={() => void load()}
        >
          {busy
            ? t('layout.gtm-deals-loading-busy')
            : t('layout.gtm-deals-load')}
        </Button>
      </>
    );
  } else {
    body = (
      <div className="flex flex-col gap-ds-16">
        <DsText as="p" role="base" className="m-0">
          {t('layout.gtm-deals-csv-body')}
        </DsText>
        <div className="flex flex-wrap items-center gap-ds-8">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
          >
            {t('layout.gtm-import-choose-file')}
          </Button>
          {file ? (
            <DsText
              role="meta"
              className="m-0 min-w-0 break-all text-ds-ink-muted-default"
            >
              {file.name}
            </DsText>
          ) : null}
          <input
            ref={fileInput}
            type="file"
            accept=".csv"
            hidden
            onChange={chooseFile}
          />
        </div>
        {errorAlert}
      </div>
    );
    footer = (
      <>
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => handleOpenChange(false)}
        >
          {t('layout.cancel')}
        </Button>
        <Button
          type="button"
          variant="primary"
          disabled={!file || busy}
          onClick={() => void readHeader()}
        >
          {busy
            ? t('layout.gtm-deals-loading-busy')
            : t('layout.gtm-deals-next')}
        </Button>
      </>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size="sm"
        overlayVariant="dimmed"
        onOpenAutoFocus={returnFocus.onOpenAutoFocus}
        onCloseAutoFocus={(event) => {
          if (handedOff.current) {
            handedOff.current = false;
            event.preventDefault();
            return;
          }
          const target = closeFocus?.();
          if (target) {
            event.preventDefault();
            target.focus();
            return;
          }
          returnFocus.onCloseAutoFocus(event);
        }}
      >
        <DialogHeader title={t('layout.gtm-deals-csv-title')} />
        {/* The section owns the overflow, so a long skipped list scrolls and
            the footer stays in view at 200% zoom. */}
        <DialogContentSection className="scrollbar-always-visible overflow-y-auto">
          {body}
        </DialogContentSection>
        <DialogFooter>{footer}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
