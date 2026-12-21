// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GtmUsage from './GtmUsage';

const http = vi.hoisted(() => ({ fetchGet: vi.fn() }));
vi.mock('@/api/http', () => http);

// The log has its own tests; here, only where Usage shows it.
const log = vi.hoisted(() => ({
  current: { entries: [] as unknown[], error: null as string | null },
}));
vi.mock('../deletionLog', () => ({ useDeletionLog: () => log.current }));
vi.mock('./GtmDeletionLog', () => ({
  default: () => <div data-testid="no-space-log" />,
}));

const spaces = vi.hoisted(() => ({
  list: [] as { id: string; name: string }[],
}));
vi.mock('./GtmSpaceSwitcher', () => ({
  useGtmSpaces: () => spaces.list,
}));

function usage(spaceId: string | null, accounts: number) {
  return {
    space_id: spaceId,
    accounts,
    runs: { running: 1, completed: 4, failed: 2, cancelled: 1, total: 8 },
    drafts: { pending: 3, approved: 5, rejected: 1, total: 9 },
  };
}

const NO_SPACE = '/gtm/usage/no-space';

function emptyNoSpace() {
  return {
    space_id: null,
    accounts: 0,
    runs: { running: 0, completed: 0, failed: 0, cancelled: 0, total: 0 },
    drafts: { pending: 0, approved: 0, rejected: 0, total: 0 },
  };
}

beforeEach(() => {
  http.fetchGet.mockReset();
  log.current = { entries: [], error: null };
  spaces.list = [
    { id: 'space_a', name: 'Fintech EU' },
    { id: 'space_b', name: 'Logistics US' },
  ];
});

describe('Settings > Usage', () => {
  it('shows runs by state, drafts by status and accounts per Space', async () => {
    http.fetchGet.mockImplementation(async (path: string) => {
      if (path === NO_SPACE) return emptyNoSpace();
      return path.includes('space_a')
        ? usage('space_a', 7)
        : usage('space_b', 6);
    });
    render(<GtmUsage />);

    const fintech = await screen.findByRole('region', { name: 'Fintech EU' });
    expect(await within(fintech).findByText('7')).toBeInTheDocument();
    const terms = within(fintech)
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextSibling?.textContent]);
    expect(terms).toEqual([
      ['Completed', '4'],
      ['Running', '1'],
      ['Failed', '2'],
      ['Cancelled', '1'],
      ['Pending review', '3'],
      ['Approved', '5'],
      ['Rejected', '1'],
    ]);
    expect(within(fintech).getByText('Total: 8')).toBeInTheDocument();
    expect(within(fintech).getByText('Total: 9')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Logistics US' })).getByText(
        '6'
      )
    ).toBeInTheDocument();
    // Model calls and tokens are not recorded, so none are shown.
    expect(screen.queryByText(/^Tokens/)).not.toBeInTheDocument();
    expect(
      screen.getByText(/Model calls and tokens aren't recorded for GTM runs/)
    ).toBeInTheDocument();
    // No Space has no runs, so it has no block.
    expect(
      screen.queryByRole('region', { name: 'No Space' })
    ).not.toBeInTheDocument();
  });

  it('shows a No Space block when runs have no Space', async () => {
    http.fetchGet.mockImplementation(async (path: string) =>
      path === NO_SPACE ? usage(null, 13) : usage('space_a', 7)
    );
    render(<GtmUsage />);

    const noSpace = await screen.findByRole('region', { name: 'No Space' });
    expect(within(noSpace).getByText('13')).toBeInTheDocument();
    expect(
      within(noSpace).getByText(
        "Companies researched in runs that aren't in a Space."
      )
    ).toBeInTheDocument();
    expect(within(noSpace).getByText('Total: 8')).toBeInTheDocument();
    expect(within(noSpace).getByTestId('no-space-log')).toBeInTheDocument();
    // After the Spaces.
    const regions = screen.getAllByRole('region');
    expect(regions.at(-1)).toBe(noSpace);
  });

  it('offers a retry for a Space whose usage cannot be read', async () => {
    const user = userEvent.setup();
    spaces.list = [{ id: 'space_a', name: 'Fintech EU' }];
    let failed = false;
    http.fetchGet.mockImplementation(async (path: string) => {
      if (path === NO_SPACE) return emptyNoSpace();
      if (!failed) {
        failed = true;
        throw new Error('Brain offline');
      }
      return usage('space_a', 11);
    });
    render(<GtmUsage />);

    expect(
      await screen.findByText("Couldn't read usage: Brain offline")
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('11')).toBeInTheDocument();
  });

  it('says so when there is no Space, and still counts No Space', async () => {
    spaces.list = [];
    http.fetchGet.mockResolvedValue(usage(null, 12));
    render(<GtmUsage />);
    expect(screen.getByText(/^No Spaces yet\./)).toBeInTheDocument();
    const noSpace = await screen.findByRole('region', { name: 'No Space' });
    expect(within(noSpace).getByText('12')).toBeInTheDocument();
    expect(http.fetchGet).toHaveBeenCalledTimes(1);
    expect(http.fetchGet).toHaveBeenCalledWith(NO_SPACE);
  });

  it("shows No Space's deletion log when its runs are all deleted", async () => {
    spaces.list = [];
    log.current = { entries: [{ id: 'del_1' }], error: null };
    http.fetchGet.mockResolvedValue(emptyNoSpace());
    render(<GtmUsage />);
    const noSpace = await screen.findByRole('region', { name: 'No Space' });
    expect(within(noSpace).getByTestId('no-space-log')).toBeInTheDocument();
  });
});
