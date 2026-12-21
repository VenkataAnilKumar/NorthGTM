// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api';
import { sampleAccountRows, sampleRun } from '../mocks/fixtures';
import { refreshLists } from '../pagedList';
import NoSpaceGroup from './NoSpaceGroup';

vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  listAccountRows: vi.fn(),
}));

function brainLists(domains: string[], total = domains.length) {
  const rows = sampleAccountRows(
    domains.map((domain) => sampleRun({ domain, space_id: null }))
  );
  vi.mocked(api.listAccountRows).mockResolvedValue({
    rows,
    total,
    next_after: total > rows.length ? 'cursor' : null,
  });
}

beforeEach(() => {
  vi.mocked(api.listAccountRows).mockReset();
});

describe('NoSpaceGroup', () => {
  it('shows nothing when every account is in a Space', async () => {
    brainLists([]);
    render(<NoSpaceGroup spaceName="Logistics" onMove={vi.fn()} />);
    await waitFor(() => expect(api.listAccountRows).toHaveBeenCalled());
    expect(api.listAccountRows).toHaveBeenCalledWith(null, {
      noSpace: true,
      q: undefined,
      after: null,
      limit: 100,
    });
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('moves one account by its runs, or every No Space run, into the Space', async () => {
    const user = userEvent.setup();
    brainLists(['acme.example', 'globex.example']);
    const onMove = vi.fn(async () => undefined);
    render(<NoSpaceGroup spaceName="Logistics" onMove={onMove} />);
    expect(
      await screen.findByRole('region', { name: 'No Space' })
    ).toBeVisible();

    await user.click(
      screen.getByRole('button', { name: 'Move acme.example to Logistics' })
    );
    expect(onMove).toHaveBeenLastCalledWith({ domains: ['acme.example'] });
    expect(screen.getByRole('heading', { name: 'No Space' })).toHaveFocus();
    expect(
      screen.getByText('acme.example moved to Logistics')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Move all to Logistics' })
    );
    expect(onMove).toHaveBeenLastCalledWith({ all: true });
    // Move all also moves accounts not loaded, so it names none.
    expect(
      screen.getByText('All No Space accounts moved to Logistics')
    ).toBeInTheDocument();
  });

  it('lists 100 accounts, then the rest, focusing the first new one', async () => {
    const user = userEvent.setup();
    const domains = Array.from({ length: 150 }, (_, i) => `c${i}.example`);
    const rows = sampleAccountRows(
      domains.map((domain) => sampleRun({ domain, space_id: null }))
    );
    vi.mocked(api.listAccountRows).mockImplementation(
      async (_space, { after }) =>
        after
          ? { rows: rows.slice(100), total: 150, next_after: null }
          : { rows: rows.slice(0, 100), total: 150, next_after: 'cursor' }
    );
    render(<NoSpaceGroup spaceName="Logistics" onMove={vi.fn()} />);
    await user.click(
      await screen.findByRole('button', { name: 'Show 50 more accounts' })
    );
    const first = rows[100].domain;
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: `Move ${first} to Logistics` })
      ).toHaveFocus()
    );
    expect(
      screen.queryByRole('button', { name: /more accounts/ })
    ).not.toBeInTheDocument();
  });

  it('focuses the announcement when the group empties before the move returns', async () => {
    const user = userEvent.setup();
    brainLists(['acme.example', 'globex.example']);
    // As in the app: the move refreshes the lists before it resolves.
    const onMove = vi.fn(async () => {
      brainLists([]);
      await refreshLists();
    });
    render(<NoSpaceGroup spaceName="Logistics" onMove={onMove} />);
    await user.click(
      await screen.findByRole('button', { name: 'Move all to Logistics' })
    );
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    const announcement = screen.getByText(
      'All No Space accounts moved to Logistics'
    );
    expect(announcement).toHaveFocus();
  });

  it('explains a failed move', async () => {
    const user = userEvent.setup();
    brainLists(['acme.example']);
    render(
      <NoSpaceGroup
        spaceName="Logistics"
        onMove={async () => {
          throw new Error('Brain offline');
        }}
      />
    );
    await user.click(
      await screen.findByRole('button', {
        name: 'Move acme.example to Logistics',
      })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t move: Brain offline'
    );
  });
});
