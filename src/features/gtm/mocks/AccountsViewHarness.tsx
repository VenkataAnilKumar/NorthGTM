// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import type { ComponentProps } from 'react';
import type { GtmApiError } from '../api';
import AccountsView from '../components/AccountsView';
import type { AccountRowsState } from '../hooks';
import type { ImportedAccount } from '../types';
import { sampleAccountRows, sampleAccountRowsState } from './fixtures';

type HarnessProps = Omit<
  ComponentProps<typeof AccountsView>,
  'rows' | 'runsLoaded' | 'query' | 'onQueryChange'
> & {
  importedAccounts?: ImportedAccount[];
  /** HubSpot company names by domain. */
  names?: Record<string, string>;
  loading?: boolean;
  error?: GtmApiError | null;
  onRetry?: () => void;
  query?: string;
  onQueryChange?: (query: string) => void;
  /** Replaces parts of the rows state built from the runs and imports. */
  rowsState?: Partial<AccountRowsState>;
};

/**
 * Accounts as the Brain would list the given runs and imported accounts,
 * for tests and stories: the rows the page reads are built from them.
 */
export default function AccountsViewHarness({
  importedAccounts = [],
  names,
  loading = false,
  error = null,
  onRetry,
  query = '',
  onQueryChange = () => undefined,
  rowsState,
  ...props
}: HarnessProps) {
  const rows = loading
    ? []
    : sampleAccountRows(props.runs, importedAccounts, names);
  return (
    <AccountsView
      runsLoaded={!loading}
      query={query}
      onQueryChange={onQueryChange}
      {...props}
      rows={sampleAccountRowsState(rows, {
        loading,
        error,
        refresh: async () => onRetry?.(),
        query: query.trim(),
        ...rowsState,
      })}
    />
  );
}
