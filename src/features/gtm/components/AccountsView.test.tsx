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

// The account page loads its review decisions and linked Sessions; the
// local Brain is not running in tests.
vi.mock('@/api/http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/http')>()),
  fetchGet: vi.fn(async () => []),
}));

const noop = vi.fn();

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
    onCancel: vi.fn(async () => undefined),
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

  it('tags a pending draft and an unsupported claim with information, not warning', () => {
    const { container } = render(
      <AccountDetail {...props} runs={[sampleRun()]} />
    );
    const toneOf = (text: string) =>
      screen.getByText(text).closest('[data-tone]')?.getAttribute('data-tone');
    expect(toneOf('Pending')).toBe('information');
    expect(toneOf('No source')).toBe('information');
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
