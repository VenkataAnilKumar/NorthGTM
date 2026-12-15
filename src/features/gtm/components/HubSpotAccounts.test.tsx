// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useContacts, useFollowImport } from '../hubspot';
import { sampleImportedAccount } from '../mocks/fixtures';
import type { HubSpotImport, StoredContact } from '../types';
import AccountDetail from './AccountDetail';
import AccountsView from './AccountsView';
import ResearchAccountDialog from './ResearchAccountDialog';

const mocks = vi.hoisted(() => ({
  desktop: true,
  listContacts: vi.fn(),
  getHubSpotImport: vi.fn(),
}));
vi.mock('@/client/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/client/platform')>()),
  isDesktop: () => mocks.desktop,
}));
vi.mock('../searchSettings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../searchSettings')>()),
  useSearchConfigured: () => true,
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  listContacts: mocks.listContacts,
  getHubSpotImport: mocks.getHubSpotImport,
}));

function contact(name: string, title: string | null): StoredContact {
  return {
    id: `c-${name}`,
    domain: 'gamma.example',
    hubspot_id: name,
    name,
    title,
    email: `${name.toLowerCase()}@gamma.example`,
    import_id: 'hs-1',
    imported_at: '2026-12-15T09:00:00Z',
  };
}

// Radix Select reads these; jsdom doesn't have them.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.scrollIntoView ??= () => undefined;

beforeEach(() => {
  mocks.desktop = true;
  mocks.listContacts.mockReset();
  mocks.listContacts.mockResolvedValue([]);
  mocks.getHubSpotImport.mockReset();
});

const noop = vi.fn();

function accountsView(imported = [sampleImportedAccount()]) {
  return render(
    <AccountsView
      runs={[]}
      importedAccounts={imported}
      hasSpace
      spaceId="space_a"
      loading={false}
      error={null}
      onRetry={noop}
      onResearch={vi.fn(async () => undefined)}
      onCancel={vi.fn(async () => undefined)}
      onOpenAccount={noop}
      onImport={vi.fn()}
      onUndoImport={vi.fn()}
      onRemoveAccount={vi.fn(async () => undefined)}
    />
  );
}

describe('HubSpot in Accounts', () => {
  it('shows accounts 100 at a time and focuses the first new row', async () => {
    const user = userEvent.setup();
    const imported = Array.from({ length: 250 }, (_, i) =>
      sampleImportedAccount({
        domain: `c${String(i).padStart(3, '0')}.example`,
        source: 'hubspot',
      })
    );
    accountsView(imported);
    expect(screen.getAllByRole('button', { name: /^Open / })).toHaveLength(100);
    await user.click(
      screen.getByRole('button', { name: 'Show 100 more accounts' })
    );
    expect(screen.getAllByRole('button', { name: /^Open / })).toHaveLength(200);
    expect(document.activeElement?.textContent).toBe('c100.example');
    await user.click(
      screen.getByRole('button', { name: 'Show 50 more accounts' })
    );
    expect(screen.getAllByRole('button', { name: /^Open / })).toHaveLength(250);
    expect(
      screen.queryByRole('button', { name: /more accounts?$/ })
    ).toBeNull();
  });

  it('offers Import from HubSpot in the desktop app only', () => {
    const { unmount } = accountsView();
    expect(
      screen.getByRole('button', { name: 'Import from HubSpot' })
    ).toBeInTheDocument();
    unmount();
    mocks.desktop = false;
    accountsView();
    expect(
      screen.queryByRole('button', { name: 'Import from HubSpot' })
    ).not.toBeInTheDocument();
  });

  it('labels an account imported from HubSpot', () => {
    accountsView([sampleImportedAccount({ source: 'hubspot' })]);
    expect(screen.getByText(/^From HubSpot, /)).toBeInTheDocument();
  });

  it('says removing an account deletes its contacts', async () => {
    const user = userEvent.setup();
    mocks.listContacts.mockResolvedValue([
      contact('Ana', 'CFO'),
      contact('Bo', null),
    ]);
    accountsView();
    await user.click(
      screen.getByRole('button', { name: 'Remove gamma.example' })
    );
    expect(
      await screen.findByText(
        "It hasn't been researched. Its 2 contacts from HubSpot are deleted too."
      )
    ).toBeInTheDocument();
  });
});

describe('HubSpot contacts on the account page', () => {
  it('shows the Contacts card and offers its contacts when research starts', async () => {
    const user = userEvent.setup();
    mocks.listContacts.mockResolvedValue([
      contact('Ana', 'CFO'),
      contact('Bo', null),
    ]);
    render(
      <AccountDetail
        domain="gamma.example"
        runs={[]}
        loading={false}
        error={null}
        onRetry={noop}
        onCancel={vi.fn(async () => undefined)}
        onBack={noop}
        onOpenReview={noop}
        onResearch={vi.fn(async () => undefined)}
        imported={sampleImportedAccount({ source: 'hubspot' })}
        spaceId="space_a"
        reviewDecisions={[]}
      />
    );
    expect(
      await screen.findByRole('table', { name: 'Contacts' })
    ).toBeInTheDocument();
    expect(screen.getByText(/^Imported from HubSpot /)).toBeInTheDocument();
    await user.click(
      screen.getAllByRole('button', { name: 'Research account' })[0]
    );
    await user.click(await screen.findByRole('combobox', { name: 'Contact' }));
    await user.click(await screen.findByRole('option', { name: 'Ana · CFO' }));
    expect(
      (
        screen.getByRole('textbox', {
          name: 'Contact name',
        }) as HTMLInputElement
      ).value
    ).toBe('Ana');
    expect(
      (
        screen.getByRole('textbox', {
          name: 'Contact email',
        }) as HTMLInputElement
      ).value
    ).toBe('ana@gamma.example');
  });

  it('has no picker without stored contacts', () => {
    render(
      <ResearchAccountDialog open onOpenChange={noop} onSubmit={vi.fn()} />
    );
    expect(
      screen.queryByRole('combobox', { name: 'Contact' })
    ).not.toBeInTheDocument();
  });
});

describe('useFollowImport', () => {
  it('reads a running import every 2 seconds and reports its end once', async () => {
    vi.useFakeTimers();
    try {
      const running: HubSpotImport = {
        id: 'hs-1',
        space_id: 'space_a',
        started_by: 'Ana',
        started_at: '2026-12-15T09:00:00Z',
        ended_at: null,
        state: 'running',
        companies_read: 0,
        added: 0,
        existing: 0,
        contacts: 0,
        skipped: [],
        over_100: 0,
        reason: null,
      };
      mocks.getHubSpotImport
        .mockResolvedValueOnce({ ...running, companies_read: 100 })
        .mockResolvedValueOnce({ ...running, state: 'finished' });
      const onEnded = vi.fn();
      const { result } = renderHook(() => useFollowImport(onEnded));
      act(() => result.current.setRecord(running));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1999);
      });
      expect(mocks.getHubSpotImport).not.toHaveBeenCalled();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(result.current.record?.companies_read).toBe(100);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(result.current.record?.state).toBe('finished');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10000);
      });
      expect(mocks.getHubSpotImport).toHaveBeenCalledTimes(2);
      expect(onEnded).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the contacts of the account shown when an older read ends last', async () => {
    let finishA: (value: StoredContact[]) => void = () => undefined;
    mocks.listContacts.mockImplementation((_space: string, domain: string) =>
      domain === 'a.example'
        ? new Promise((resolve) => {
            finishA = resolve;
          })
        : Promise.resolve([contact('Bea', null)])
    );
    const { result, rerender } = renderHook(
      ({ domain }) => useContacts('space_a', domain),
      { initialProps: { domain: 'a.example' } }
    );
    rerender({ domain: 'b.example' });
    await vi.waitFor(() =>
      expect(result.current.contacts.map((c) => c.name)).toEqual(['Bea'])
    );
    await act(async () => finishA([contact('Al', null)]));
    expect(result.current.contacts.map((c) => c.name)).toEqual(['Bea']);
  });
});
