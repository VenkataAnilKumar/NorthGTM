// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDeletionLog } from '../deletionLog';
import type { DeletionEntry } from '../types';
import GtmDeletionLog from './GtmDeletionLog';

const api = vi.hoisted(() => ({
  listDeletions: vi.fn(),
  listPlaybooks: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

function entry(overrides: Partial<DeletionEntry> = {}): DeletionEntry {
  return {
    id: 'del_1',
    space_id: 'space_a',
    at: '2026-12-20T10:00:00Z',
    deleted_by: 'Dana',
    kind: 'account',
    domain: 'acme.com',
    playbook_id: null,
    run_started_at: null,
    days: null,
    runs: 3,
    drafts: 4,
    contacts: 0,
    sessions: 1,
    ...overrides,
  };
}

function Log({ spaceId }: { spaceId: string | null }) {
  const log = useDeletionLog(spaceId);
  return (
    <GtmDeletionLog log={log} headingLevel="h2" inSpace={spaceId !== null} />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  api.listPlaybooks.mockResolvedValue([
    { id: 'account-outreach', name: 'Account research and outreach draft' },
  ]);
});

describe('Deleted records', () => {
  it('lists what was deleted, the counts without zeros, who and when', async () => {
    api.listDeletions.mockResolvedValue({
      entries: [
        entry(),
        entry({
          id: 'del_2',
          kind: 'run',
          playbook_id: 'account-outreach',
          run_started_at: '2026-12-01T09:00:00Z',
          runs: 1,
          drafts: 1,
          sessions: 0,
        }),
        entry({
          id: 'del_3',
          kind: 'age',
          domain: null,
          days: 90,
          deleted_by: null,
          runs: 5,
          drafts: 0,
          sessions: 0,
        }),
      ],
      next_after: null,
    });
    render(<Log spaceId="space_a" />);

    const table = await screen.findByRole('table', { name: 'Deleted records' });
    const rows = within(table).getAllByRole('row');
    expect(within(rows[1]).getByText('acme.com')).toBeInTheDocument();
    expect(
      within(rows[1]).getByText('3 runs, 4 drafts, 1 Session')
    ).toBeInTheDocument();
    expect(within(rows[1]).getByText('Dana')).toBeInTheDocument();
    expect(
      await within(rows[2]).findByText(
        /^Account research and outreach draft run for acme\.com, started /
      )
    ).toBeInTheDocument();
    expect(within(rows[3]).getByText('Older than 90 days')).toBeInTheDocument();
    expect(within(rows[3]).getByText('Delete old records')).toBeInTheDocument();
    expect(
      screen.getByText(
        "What was deleted in this Space, by whom and when. The deleted content isn't kept."
      )
    ).toBeInTheDocument();
    expect(api.listDeletions).toHaveBeenCalledWith('space_a', null);
  });

  it("doesn't say the log is empty while it loads", () => {
    api.listDeletions.mockReturnValue(new Promise(() => undefined));
    render(<Log spaceId="space_a" />);
    expect(
      screen.getByRole('heading', { name: 'Deleted records' })
    ).toBeInTheDocument();
    expect(screen.queryByText('Nothing deleted yet.')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says when nothing was deleted', async () => {
    api.listDeletions.mockResolvedValue({ entries: [], next_after: null });
    render(<Log spaceId="space_a" />);
    expect(await screen.findByText('Nothing deleted yet.')).toBeInTheDocument();
  });

  it('shows how many more records Show more adds', async () => {
    const user = userEvent.setup();
    api.listDeletions.mockImplementation(
      async (_space: string | null, after: string | null) =>
        after === null
          ? { entries: [entry()], next_after: 'c1' }
          : after === 'c1'
            ? {
                entries: [
                  entry({ id: 'del_2', domain: 'b.com' }),
                  entry({ id: 'del_3', domain: 'c.com' }),
                ],
                next_after: 'c2',
              }
            : {
                entries: [entry({ id: 'del_4', domain: 'd.com' })],
                next_after: null,
              }
    );
    render(<Log spaceId="space_a" />);

    await user.click(
      await screen.findByRole('button', { name: 'Show 2 more records' })
    );
    expect(await screen.findByText('c.com')).toBeInTheDocument();
    await user.click(
      await screen.findByRole('button', { name: 'Show 1 more record' })
    );
    expect(await screen.findByText('d.com')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Show \d+ more/ })
    ).not.toBeInTheDocument();
  });

  it('offers Try again when the log fails to load', async () => {
    const user = userEvent.setup();
    api.listDeletions
      .mockRejectedValueOnce(new Error('Brain offline'))
      .mockResolvedValue({ entries: [entry()], next_after: null });
    render(<Log spaceId="space_a" />);

    expect(
      await screen.findByText("Couldn't load deleted records: Brain offline")
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('acme.com')).toBeInTheDocument();
  });

  it("reads No Space's log without the Space description", async () => {
    api.listDeletions.mockResolvedValue({ entries: [], next_after: null });
    render(<Log spaceId={null} />);
    await screen.findByText('Nothing deleted yet.');
    expect(api.listDeletions).toHaveBeenCalledWith(null, null);
    expect(screen.queryByText(/in this Space/)).not.toBeInTheDocument();
  });
});
