// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import AccountsView from '../mocks/AccountsViewHarness';
import { sampleImportedAccount, sampleRun } from '../mocks/fixtures';
import AccountDetail from './AccountDetail';

// The account page loads its review decisions and linked Sessions; the
// local Brain is not running in tests.
vi.mock('@/api/http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/http')>()),
  fetchGet: vi.fn(async () => []),
}));

const noop = vi.fn();

const IMPORT_PROPS = {
  importedAccounts: [],
  hasSpace: true,
  onImport: vi.fn(async () => ({
    import_id: 'import-1',
    added: 0,
    existing: 0,
    skipped: [],
  })),
  onUndoImport: vi.fn(async () => ({ removed: 0, kept: 0 })),
  onRemoveAccount: vi.fn(async () => undefined),
};

const BASE = {
  onResearch: vi.fn(async () => undefined),
  onCancel: vi.fn(async () => undefined),
  onOpenAccount: noop,
  ...IMPORT_PROPS,
};

function accounts(overrides: Partial<Parameters<typeof AccountsView>[0]> = {}) {
  return render(
    <AccountsView
      runs={[]}
      loading={false}
      error={null}
      onRetry={noop}
      onResearch={vi.fn(async () => undefined)}
      onCancel={vi.fn(async () => undefined)}
      onOpenAccount={noop}
      {...IMPORT_PROPS}
      {...overrides}
    />
  );
}

describe('AccountsView', () => {
  it('shows a loading state', () => {
    accounts({ loading: true });
    expect(
      screen.getByRole('status', { name: 'Loading accounts' })
    ).toBeInTheDocument();
  });

  it('shows an empty state that says nothing is sent', () => {
    accounts();
    expect(
      screen.getByRole('heading', { level: 2, name: 'No accounts yet' })
    ).toBeInTheDocument();
    expect(screen.getByText(/Nothing is sent/)).toBeInTheDocument();
  });

  it('offers Research account once, in the empty state', async () => {
    accounts();
    const buttons = screen.getAllByRole('button', { name: 'Research account' });
    expect(buttons).toHaveLength(1);
    await userEvent.click(buttons[0]);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('shows the error with a retry', async () => {
    const onRetry = vi.fn();
    accounts({
      error: new GtmApiError('request', 'network down'),
      onRetry,
    });
    expect(screen.getByRole('alert')).toHaveTextContent('network down');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('lists one row per account with status and counts', async () => {
    const onOpenAccount = vi.fn();
    accounts({
      runs: [
        sampleRun(),
        sampleRun({ domain: 'beta.example', state: 'running', result: null }),
      ],
      onOpenAccount,
    });
    const table = screen.getByRole('table', { name: 'Accounts' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent)
    ).toEqual([
      'Account',
      'Status',
      'Signals',
      'Sources',
      'Claims',
      'Unknowns',
      'Last run',
    ]);
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(within(table).getByText('Researching')).toBeInTheDocument();
    expect(within(table).getByText('Completed')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Open acme.example' })
    );
    expect(onOpenAccount).toHaveBeenCalledWith('acme.example');
  });

  it('cancels a running run from its row and keeps focus in the row', async () => {
    const user = userEvent.setup();
    const running = sampleRun({
      domain: 'beta.example',
      state: 'running',
      result: null,
    });
    const onCancel = vi.fn(async () => undefined);
    accounts({ runs: [sampleRun(), running], onCancel });
    // Only the running row offers Cancel.
    expect(
      screen.getAllByRole('button', { name: /^Cancel research/ })
    ).toHaveLength(1);
    await user.click(
      screen.getByRole('button', { name: 'Cancel research for beta.example' })
    );
    expect(onCancel).toHaveBeenCalledWith(running.id);
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Open beta.example' })
      ).toHaveFocus()
    );
  });

  it('shows why a cancel failed', async () => {
    const user = userEvent.setup();
    accounts({
      runs: [sampleRun({ state: 'running', result: null })],
      onCancel: vi.fn(async () => {
        throw new GtmApiError(
          'request',
          'This research already finished, so there is nothing to cancel.'
        );
      }),
    });
    await user.click(
      screen.getByRole('button', { name: 'Cancel research for acme.example' })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t cancel the research: This research already finished, so there is nothing to cancel.'
    );
  });

  it('shows a cancelled run as Cancelled, with no Cancel action', () => {
    accounts({
      runs: [
        sampleRun({ state: 'cancelled', result: null, error: 'Cancelled' }),
      ],
    });
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Cancel research/ })
    ).toBeNull();
  });

  it('announces run state changes politely, never the first load or an unchanged poll', () => {
    const running = sampleRun({ state: 'running', result: null });
    const props = {
      loading: false,
      error: null,
      onRetry: noop,
      onResearch: vi.fn(async () => undefined),
      onCancel: vi.fn(async () => undefined),
      onOpenAccount: noop,
      ...IMPORT_PROPS,
    };
    const { rerender, container } = render(
      <AccountsView {...props} runs={[running]} />
    );
    const region = container.querySelector('[data-gtm-run-announcer]')!;
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveTextContent('');

    rerender(<AccountsView {...props} runs={[{ ...running }]} />);
    expect(region).toHaveTextContent('');

    rerender(<AccountsView {...props} runs={[sampleRun()]} />);
    expect(region).toHaveTextContent('acme.example: research completed');

    rerender(
      <AccountsView
        {...props}
        runs={[
          sampleRun(),
          sampleRun({ domain: 'beta.example', state: 'running', result: null }),
        ]}
      />
    );
    expect(region).toHaveTextContent('beta.example: researching');
  });

  it('starts research from the form and closes it on success', async () => {
    const user = userEvent.setup();
    const onResearch = vi.fn(async () => undefined);
    accounts({ onResearch });
    await user.click(screen.getByRole('button', { name: 'Research account' }));
    const submit = await screen.findByRole('button', {
      name: 'Start research',
    });
    expect(submit).toBeDisabled();

    await user.type(screen.getByLabelText(/Company website/), 'acme.example');
    await user.type(screen.getByLabelText(/Who to write to/), 'Head of Ops');
    await user.type(screen.getByLabelText(/Contact name/), 'Dana Lee');
    expect(submit).toBeEnabled();
    await user.click(submit);

    await waitFor(() =>
      expect(onResearch).toHaveBeenCalledWith(
        expect.objectContaining({
          playbookId: 'account-outreach',
          companyDomain: 'acme.example',
          persona: 'Head of Ops',
          contactName: 'Dana Lee',
        })
      )
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Start research' })
      ).toBeNull()
    );
  });

  it('keeps the form open and shows why when the run cannot start', async () => {
    const user = userEvent.setup();
    const onResearch = vi.fn(async () => {
      throw new GtmApiError('validation', 'inputs.persona is required');
    });
    accounts({ onResearch });
    await user.click(screen.getByRole('button', { name: 'Research account' }));
    await user.type(await screen.findByLabelText(/Company website/), 'a.co');
    await user.type(screen.getByLabelText(/Who to write to/), 'x');
    await user.type(screen.getByLabelText(/Contact name/), 'y');
    await user.click(screen.getByRole('button', { name: 'Start research' }));
    expect(
      await screen.findByText(
        'Research didn’t start: inputs.persona is required'
      )
    ).toBeInTheDocument();
  });
});

describe('AccountsView imported accounts', () => {
  it('offers Import CSV before Research account', () => {
    accounts({ runs: [sampleRun()] });
    const names = screen
      .getAllByRole('button')
      .map((button) => button.textContent)
      .filter((name) => name === 'Import CSV' || name === 'Research account');
    expect(names).toEqual(['Import CSV', 'Research account']);
  });

  it('offers both actions in the empty state', async () => {
    accounts();
    expect(
      screen.getByText(
        'Research an account or import a CSV of domains to get started. Nothing is sent.'
      )
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Import CSV' })).toHaveLength(
      1
    );
    await userEvent.click(screen.getByRole('button', { name: 'Import CSV' }));
    expect(
      await screen.findByRole('dialog', { name: 'Import accounts' })
    ).toBeInTheDocument();
  });

  it('without a Space, Import CSV opens a dialog that says to choose one', async () => {
    accounts({ hasSpace: false });
    await userEvent.click(screen.getByRole('button', { name: 'Import CSV' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Choose a Space to import accounts.');
  });

  it('lists an imported account as not researched, newest event first', () => {
    accounts({
      runs: [sampleRun({ created_at: '2026-12-01T09:30:00Z' })],
      importedAccounts: [
        sampleImportedAccount({ created_at: '2026-12-05T10:00:00Z' }),
      ],
    });
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    const imported = rows[1];
    expect(within(imported).getByText('gamma.example')).toBeInTheDocument();
    expect(within(imported).getByText('Not researched')).toBeInTheDocument();
    // Four counts, each a dash read as "None".
    expect(within(imported).getAllByText('None')).toHaveLength(4);
    expect(within(imported).getAllByText('–')).toHaveLength(4);
    expect(imported).toHaveTextContent(/Imported /);
    expect(within(rows[2]).getByText('acme.example')).toBeInTheDocument();
  });

  it('removes an imported account after confirming, then focuses the next row', async () => {
    const user = userEvent.setup();
    const gamma = sampleImportedAccount({
      created_at: '2026-12-05T10:00:00Z',
    });
    const onRemoveAccount = vi.fn(async () => undefined);
    const props = {
      runs: [sampleRun()],
      loading: false,
      error: null,
      onRetry: noop,
      onResearch: vi.fn(async () => undefined),
      onCancel: vi.fn(async () => undefined),
      onOpenAccount: noop,
      ...IMPORT_PROPS,
      onRemoveAccount,
    };
    const { rerender } = render(
      <AccountsView {...props} importedAccounts={[gamma]} />
    );
    await user.click(
      screen.getByRole('button', { name: 'Remove gamma.example' })
    );
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Remove gamma.example?',
    });
    expect(confirm).toHaveTextContent(
      'It hasn’t been researched. Nothing else is deleted.'
    );
    await user.click(within(confirm).getByRole('button', { name: 'Remove' }));
    expect(onRemoveAccount).toHaveBeenCalledWith(gamma.id);

    rerender(<AccountsView {...props} importedAccounts={[]} />);
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Open acme.example' })
      ).toHaveFocus()
    );
  });

  it('focuses Import CSV when the last account is removed', async () => {
    const user = userEvent.setup();
    const gamma = sampleImportedAccount();
    const props = {
      runs: [],
      loading: false,
      error: null,
      onRetry: noop,
      onResearch: vi.fn(async () => undefined),
      onCancel: vi.fn(async () => undefined),
      onOpenAccount: noop,
      ...IMPORT_PROPS,
    };
    const { rerender } = render(
      <AccountsView {...props} importedAccounts={[gamma]} />
    );
    await user.click(
      screen.getByRole('button', { name: 'Remove gamma.example' })
    );
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Remove',
      })
    );
    rerender(<AccountsView {...props} importedAccounts={[]} />);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Import CSV' })).toHaveFocus()
    );
  });

  it('shows why a removal failed and keeps the row', async () => {
    const user = userEvent.setup();
    accounts({
      importedAccounts: [sampleImportedAccount()],
      onRemoveAccount: vi.fn(async () => {
        throw new GtmApiError('conflict', 'The account has runs', {
          code: 'has_runs',
        });
      }),
    });
    await user.click(
      screen.getByRole('button', { name: 'Remove gamma.example' })
    );
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Remove',
      })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t remove gamma.example: The account has runs'
    );
    expect(screen.getByText('gamma.example')).toBeInTheDocument();
  });

  it('focuses Import CSV when asked, as after an account page removed its account', async () => {
    const onImportFocused = vi.fn();
    accounts({ runs: [sampleRun()], focusImport: true, onImportFocused });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Import CSV' })).toHaveFocus()
    );
    expect(onImportFocused).toHaveBeenCalled();
  });
});

describe('AccountsView search and paging', () => {
  it('searches as typed and counts what the Brain found', async () => {
    const onQueryChange = vi.fn();
    const { rerender } = render(
      <AccountsView
        {...BASE}
        runs={[sampleRun()]}
        onQueryChange={onQueryChange}
      />
    );
    expect(screen.getByText('1 account')).toBeInTheDocument();
    const field = screen.getByRole('searchbox', {
      name: 'Search by website or company name',
    });
    await userEvent.type(field, 'a');
    expect(onQueryChange).toHaveBeenLastCalledWith('a');

    // While the Brain hasn't answered, the rows stay and the table is busy.
    rerender(
      <AccountsView
        {...BASE}
        runs={[sampleRun()]}
        query="acme"
        rowsState={{ searching: true, query: '' }}
      />
    );
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('1 account')).toBeNull();

    rerender(<AccountsView {...BASE} runs={[sampleRun()]} query="acme" />);
    expect(screen.getByRole('table')).not.toHaveAttribute('aria-busy');
    expect(screen.getAllByText('1 found')).toHaveLength(2);
  });

  it('says when nothing matches and clears the search', async () => {
    const onQueryChange = vi.fn();
    render(
      <AccountsView
        {...BASE}
        runs={[sampleRun()]}
        query="zzz"
        onQueryChange={onQueryChange}
        rowsState={{ items: [], total: 0 }}
      />
    );
    expect(
      screen.getByRole('heading', { level: 2, name: 'No accounts match “zzz”' })
    ).toBeInTheDocument();
    expect(screen.getByText('No accounts found')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onQueryChange).toHaveBeenCalledWith('');
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('keeps the search field while a cleared search loads', () => {
    const { rerender } = render(
      <AccountsView
        {...BASE}
        runs={[sampleRun()]}
        query="zzz"
        rowsState={{ items: [], total: 0 }}
      />
    );
    screen.getByRole('searchbox').focus();
    // The no-match rows are held while the full list loads.
    rerender(
      <AccountsView
        {...BASE}
        runs={[sampleRun()]}
        rowsState={{
          items: [],
          total: 0,
          loading: true,
          held: true,
          searching: true,
        }}
      />
    );
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('clears the search with Escape', async () => {
    const onQueryChange = vi.fn();
    render(
      <AccountsView
        {...BASE}
        runs={[sampleRun()]}
        query="acme"
        onQueryChange={onQueryChange}
      />
    );
    screen.getByRole('searchbox').focus();
    await userEvent.keyboard('{Escape}');
    expect(onQueryChange).toHaveBeenCalledWith('');
  });

  it('shows a stored company name after the website', () => {
    render(
      <AccountsView
        {...BASE}
        runs={[sampleRun()]}
        names={{ 'acme.example': 'Acme Corp' }}
      />
    );
    expect(screen.getByText('Acme Corp')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Open acme.example Acme Corp' })
    ).toBeInTheDocument();
  });

  it('loads 100 more from the Brain and focuses the first new row', async () => {
    const runs = [
      sampleRun(),
      sampleRun({ domain: 'beta.example', created_at: '2026-01-01T00:00:00Z' }),
    ];
    // The Brain's answer arrives before Show more finishes.
    const showMore = vi.fn(async () => {
      view.rerender(<AccountsView {...BASE} runs={runs} />);
    });
    const view = render(
      <AccountsView
        {...BASE}
        runs={runs.slice(0, 1)}
        rowsState={{ total: 2, moreCount: 1, showMore }}
      />
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Show 1 more account' })
    );
    expect(showMore).toHaveBeenCalled();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Open beta.example' })
      ).toHaveFocus()
    );
  });
});

describe('AccountDetail', () => {
  const props = {
    domain: 'acme.example',
    loading: false,
    error: null,
    onRetry: noop,
    onCancel: vi.fn(async () => undefined),
    onBack: noop,
    onOpenReview: noop,
  };

  it('shows claims with cited sources, unsupported claims and unknowns', () => {
    render(<AccountDetail {...props} runs={[sampleRun()]} />);
    expect(screen.getByText('Acme sells logistics software.')).toBeVisible();
    expect(screen.getByText('Supported')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'No source (1)' })
    ).toBeInTheDocument();
    const link = screen.getByRole('link', {
      name: 'Open source: Acme home page',
    });
    expect(link).toHaveAttribute('href', 'https://acme.example/');
    expect(screen.getByText(/Retrieved/)).toBeInTheDocument();
    expect(screen.getByText('Budget owner')).toBeInTheDocument();
    expect(screen.getByText('Faster dispatch at Acme')).toBeInTheDocument();
    expect(screen.getByText('Length')).toBeInTheDocument();
  });

  it('opens its draft in Review by its run', async () => {
    const onOpenReview = vi.fn();
    const run = sampleRun();
    render(
      <AccountDetail {...props} onOpenReview={onOpenReview} runs={[run]} />
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Open in Review' })
    );
    expect(onOpenReview).toHaveBeenCalledWith(run.id);
  });

  it('shows a running state', () => {
    render(
      <AccountDetail
        {...props}
        runs={[sampleRun({ state: 'running', result: null })]}
      />
    );
    expect(
      screen.getByRole('heading', { name: 'Researching' })
    ).toBeInTheDocument();
  });

  it('cancels a running run and focuses the cancelled state', async () => {
    const user = userEvent.setup();
    const running = sampleRun({ state: 'running', result: null });
    const onCancel = vi.fn(async () => undefined);
    const { rerender } = render(
      <AccountDetail {...props} onCancel={onCancel} runs={[running]} />
    );
    await user.click(screen.getByRole('button', { name: 'Cancel research' }));
    expect(onCancel).toHaveBeenCalledWith(running.id);
    rerender(
      <AccountDetail
        {...props}
        onCancel={onCancel}
        runs={[{ ...running, state: 'cancelled', error: 'Cancelled' }]}
      />
    );
    const heading = screen.getByRole('heading', { name: 'Research cancelled' });
    await waitFor(() => expect(heading).toHaveFocus());
    // Cancelled is neutral: no error alert, no Cancel action.
    expect(screen.queryByRole('alert')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Cancel research' })
    ).toBeNull();
    // In the header and in the account's activity.
    expect(screen.getAllByText('Cancelled')).toHaveLength(2);
  });

  it('tags a pending draft with information, not warning', () => {
    const { container } = render(
      <AccountDetail {...props} runs={[sampleRun()]} />
    );
    const toneOf = (text: string) =>
      screen.getByText(text).closest('[data-tone]')?.getAttribute('data-tone');
    expect(toneOf('Pending')).toBe('information');
    expect(container.querySelector('[data-tone="warning"]')).toBeNull();
  });

  it('shows why a run failed', () => {
    render(
      <AccountDetail
        {...props}
        runs={[
          sampleRun({
            state: 'failed',
            result: null,
            error: 'model unreachable',
          }),
        ]}
      />
    );
    expect(screen.getByRole('alert', {})).toBeInTheDocument();
    expect(screen.getByText('model unreachable')).toBeInTheDocument();
  });
});
