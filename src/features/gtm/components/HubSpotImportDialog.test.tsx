// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import type { HubSpotImport } from '../types';
import HubSpotImportDialog from './HubSpotImportDialog';

const api = vi.hoisted(() => ({
  getHubSpot: vi.fn(),
  startHubSpotImport: vi.fn(),
  cancelHubSpotImport: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

function anImport(overrides: Partial<HubSpotImport> = {}): HubSpotImport {
  return {
    id: 'hs-1',
    space_id: 'space_a',
    started_by: 'Ana',
    started_at: '2026-12-15T09:00:00Z',
    ended_at: '2026-12-15T09:02:00Z',
    state: 'finished',
    companies_read: 12,
    added: 10,
    existing: 2,
    contacts: 31,
    skipped: [],
    over_100: 0,
    reason: null,
    ...overrides,
  };
}

const CONNECTED = {
  connection: {
    space_id: 'space_a',
    secret_ref: 'wsvault_a',
    account_scope_digest: 'a'.repeat(64),
    updated_at: '2026-12-15T00:00:00Z',
  },
  key_state: 'available',
  last_import: null,
};

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  api.getHubSpot.mockResolvedValue(CONNECTED);
});

/** The dialog with its import kept by the parent, as Accounts keeps it. */
function Harness({
  spaceId = 'space_a',
  initial = null,
  onUndo = vi.fn(async () => ({ removed: 10, kept: 0 })),
}: {
  spaceId?: string | null;
  initial?: HubSpotImport | null;
  onUndo?: (id: string) => Promise<{ removed: number; kept: number }>;
}) {
  const [open, setOpen] = useState(true);
  const [record, setRecord] = useState<HubSpotImport | null>(initial);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Reopen
      </button>
      <HubSpotImportDialog
        open={open}
        onOpenChange={setOpen}
        spaceId={spaceId}
        record={record}
        onRecord={setRecord}
        followError={null}
        onUndo={onUndo}
      />
    </>
  );
}

describe('HubSpotImportDialog', () => {
  it('asks for a Space first', () => {
    render(<Harness spaceId={null} />);
    expect(
      screen.getByText('Choose a Space to import accounts.')
    ).toBeInTheDocument();
  });

  it('points to Space settings without a connection', async () => {
    api.getHubSpot.mockResolvedValue({
      connection: null,
      key_state: null,
      last_import: null,
    });
    render(<Harness />);
    expect(
      await screen.findByText('Connect HubSpot in Space settings first.')
    ).toBeInTheDocument();
    // The footer's Close, and the dialog's own close button.
    expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(2);
  });

  it('starts an import and shows its progress with Cancel import', async () => {
    const user = userEvent.setup();
    api.startHubSpotImport.mockResolvedValue(
      anImport({ state: 'running', ended_at: null, companies_read: 0 })
    );
    api.cancelHubSpotImport.mockResolvedValue(
      anImport({ state: 'running', ended_at: null, companies_read: 100 })
    );
    render(<Harness />);
    await user.click(await screen.findByRole('button', { name: 'Import' }));
    expect(api.startHubSpotImport).toHaveBeenCalledWith(
      'space_a',
      expect.any(String)
    );
    expect(await screen.findByText('Read 0 companies…')).toBeInTheDocument();
    const cancel = screen.getByRole('button', { name: 'Cancel import' });
    expect(cancel).toHaveFocus();
    await user.click(cancel);
    // Marked, not disabled, so focus stays on it while the import stops.
    const cancelling = await screen.findByRole('button', {
      name: 'Cancelling…',
    });
    expect(cancelling).toHaveAttribute('aria-disabled', 'true');
    expect(cancelling).toHaveFocus();
    expect(screen.getByText('Read 100 companies…')).toBeInTheDocument();
  });

  it('opens on an import already running in the Space', async () => {
    api.getHubSpot.mockResolvedValue({
      ...CONNECTED,
      last_import: anImport({ state: 'running', companies_read: 300 }),
    });
    render(<Harness />);
    expect(await screen.findByText('Read 300 companies…')).toBeInTheDocument();
  });

  it('shows a running import when Import finds one started elsewhere', async () => {
    const user = userEvent.setup();
    api.startHubSpotImport.mockRejectedValue(
      new GtmApiError('conflict', 'An import is running.', {
        status: 409,
        code: 'import_running',
      })
    );
    render(<Harness />);
    const importButton = await screen.findByRole('button', { name: 'Import' });
    api.getHubSpot.mockResolvedValue({
      ...CONNECTED,
      last_import: anImport({ state: 'running', companies_read: 40 }),
    });
    await user.click(importButton);
    expect(await screen.findByText('Read 40 companies…')).toBeInTheDocument();
  });

  it('lists what an ended import did, why it stopped and what it skipped', async () => {
    render(
      <Harness
        initial={anImport({
          state: 'company_limit',
          over_100: 1,
          skipped: [
            {
              hubspot_id: '7',
              name: 'Router Co',
              reason: 'ip_or_localhost',
              value: '10.0.0.5',
            },
            { hubspot_id: '8', name: '', reason: 'empty', value: null },
          ],
        })}
      />
    );
    const result = await screen.findByRole('status');
    await waitFor(() => expect(result).toHaveFocus());
    for (const sentence of [
      'Added 10 accounts.',
      '2 were already in this Space.',
      'Stored 31 contacts.',
      'Skipped 2 companies.',
      'Stopped at the 10,000-company limit.',
      '1 company had more than 100 contacts; the first 100 were kept.',
    ]) {
      expect(within(result).getByText(sentence)).toBeInTheDocument();
    }
    expect(
      screen.getByText('Router Co: IP address or localhost: 10.0.0.5')
    ).toBeInTheDocument();
    expect(screen.getByText('Company 8: no domain')).toBeInTheDocument();
  });

  it('says a key rejected mid-import keeps what was stored', async () => {
    render(<Harness initial={anImport({ state: 'key_rejected' })} />);
    expect(
      await screen.findByText(
        'HubSpot refused the key during the import. Connect HubSpot again in Space settings.'
      )
    ).toBeInTheDocument();
  });

  it('undoes an import and says refreshed contacts stay', async () => {
    const user = userEvent.setup();
    const onUndo = vi.fn(async () => ({ removed: 9, kept: 1 }));
    render(<Harness initial={anImport()} onUndo={onUndo} />);
    await user.click(
      await screen.findByRole('button', { name: 'Undo import' })
    );
    expect(onUndo).toHaveBeenCalledWith('hs-1');
    const result = screen.getByRole('status');
    expect(
      within(result).getByText('Contacts refreshed on existing accounts stay.')
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Undo import' })
    ).not.toBeInTheDocument();
  });

  it('starts afresh after Done', async () => {
    const user = userEvent.setup();
    render(<Harness initial={anImport()} />);
    await user.click(await screen.findByRole('button', { name: 'Done' }));
    await user.click(screen.getByRole('button', { name: 'Reopen' }));
    expect(
      await screen.findByText(/Reads every company and its contacts/)
    ).toBeInTheDocument();
  });
});
