// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import { sampleRun } from '../mocks/fixtures';
import AccountDetail from './AccountDetail';
import AccountsView from './AccountsView';

const noop = vi.fn();

function accounts(overrides: Partial<Parameters<typeof AccountsView>[0]> = {}) {
  return render(
    <AccountsView
      runs={[]}
      loading={false}
      error={null}
      onRetry={noop}
      onResearch={vi.fn(async () => undefined)}
      onOpenAccount={noop}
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
    expect(screen.getByText('No accounts yet')).toBeInTheDocument();
    expect(screen.getByText(/Nothing is sent/)).toBeInTheDocument();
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
    // The column counts the brief's sources; nothing produces signals yet.
    expect(
      within(table).getByRole('columnheader', { name: 'Sources' })
    ).toBeInTheDocument();
    expect(
      within(table).queryByRole('columnheader', { name: 'Signals' })
    ).toBeNull();
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(within(table).getByText('Researching')).toBeInTheDocument();
    expect(within(table).getByText('Completed')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Open acme.example' })
    );
    expect(onOpenAccount).toHaveBeenCalledWith('acme.example');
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

describe('AccountDetail', () => {
  const props = {
    domain: 'acme.example',
    loading: false,
    error: null,
    onRetry: noop,
    onBack: noop,
    onOpenReview: noop,
  };

  it('shows claims with cited sources, unsupported claims and unknowns', () => {
    render(<AccountDetail {...props} runs={[sampleRun()]} />);
    expect(screen.getByText('Acme sells logistics software.')).toBeVisible();
    expect(screen.getByText('Supported')).toBeInTheDocument();
    expect(screen.getByText('No source')).toBeInTheDocument();
    const link = screen.getByRole('link', {
      name: 'Open source: Acme home page',
    });
    expect(link).toHaveAttribute('href', 'https://acme.example/');
    expect(screen.getByText(/Retrieved/)).toBeInTheDocument();
    expect(screen.getByText('Budget owner')).toBeInTheDocument();
    expect(screen.getByText('Faster dispatch at Acme')).toBeInTheDocument();
    expect(screen.getByText('Length')).toBeInTheDocument();
  });

  it('shows a running state', () => {
    render(
      <AccountDetail
        {...props}
        runs={[sampleRun({ state: 'running', result: null })]}
      />
    );
    expect(screen.getByRole('status')).toHaveTextContent('Researching');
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
