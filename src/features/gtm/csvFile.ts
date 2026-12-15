// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import type { TFunction } from 'i18next';
import type { SkippedRow } from './types';

/** The Brain refuses a larger CSV file whole; checked before sending. */
export const MAX_CSV_BYTES = 1_000_000;
const MAX_VALUE_SHOWN = 100;

export class NotUtf8Error extends Error {}

/** The file's text; a byte-order mark is dropped, anything not UTF-8 throws. */
export async function readCsv(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new NotUtf8Error();
  }
}

function shortValue(value: string | null): string {
  const text = value ?? '';
  return text.length > MAX_VALUE_SHOWN
    ? `${text.slice(0, MAX_VALUE_SHOWN)}…`
    : text;
}

/** Why an import skipped a row, in the words the import results use. */
export function skipReason(row: SkippedRow, t: TFunction): string {
  switch (row.reason) {
    case 'empty':
      return t('layout.gtm-import-reason-empty');
    case 'not_domain':
      return t('layout.gtm-import-reason-not-domain', {
        value: shortValue(row.value),
      });
    case 'not_address':
      return t('layout.gtm-import-reason-not-address', {
        value: shortValue(row.value),
      });
    case 'ip_or_localhost':
      return t('layout.gtm-import-reason-ip', { value: shortValue(row.value) });
    case 'repeat':
      return t('layout.gtm-import-reason-repeat', { row: row.repeats_row });
  }
}
