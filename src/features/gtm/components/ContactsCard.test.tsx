// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import type { StoredContact } from '../types';
import ContactsCard from './ContactsCard';

const api = vi.hoisted(() => ({
  getHubSpot: vi.fn(),
  deleteContacts: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

function contact(index: number, extra: Partial<StoredContact> = {}) {
  return {
    id: `c${index}`,
    domain: 'acme.example',
    hubspot_id: String(index),
    name: `Person ${index}`,
    title: 'CFO',
    email: `p${index}@acme.example`,
    import_id: 'hs-1',
    imported_at: '2026-12-15T09:00:00Z',
    ...extra,
  };
}

const IDLE = { connection: null, key_state: null, last_import: null };

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  api.getHubSpot.mockResolvedValue(IDLE);
});

describe('ContactsCard', () => {
  it('says when a contact has no title or email', () => {
    render(
      <ContactsCard
        spaceId="space_a"
        domain="acme.example"
        contacts={[contact(1, { title: null, email: null })]}
        onDeleted={vi.fn()}
      />
    );
    const table = screen.getByRole('table', { name: 'Contacts' });
    expect(within(table).getByText('No title')).toBeInTheDocument();
    expect(within(table).getByText('No email')).toBeInTheDocument();
  });

  it('shows 10 rows, then all of them with focus on the 11th', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 12 }, (_, i) => contact(i + 1));
    render(
      <ContactsCard
        spaceId="space_a"
        domain="acme.example"
        contacts={many}
        onDeleted={vi.fn()}
      />
    );
    expect(screen.getAllByRole('row')).toHaveLength(11);
    await user.click(screen.getByRole('button', { name: 'Show all 12' }));
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(13);
    await waitFor(() => expect(rows[11]).toHaveFocus());
  });

  it('deletes after confirmation and announces it', async () => {
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    api.deleteContacts.mockResolvedValue({ deleted: 2 });
    render(
      <ContactsCard
        spaceId="space_a"
        domain="acme.example"
        contacts={[contact(1), contact(2)]}
        onDeleted={onDeleted}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Delete contacts' }));
    expect(
      await screen.findByText('Delete 2 contacts of acme.example?')
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(api.deleteContacts).toHaveBeenCalledWith('space_a', 'acme.example')
    );
    expect(onDeleted).toHaveBeenCalled();
    expect(screen.getByText('Contacts deleted.')).toBeInTheDocument();
  });

  it('only offers Close while an import runs', async () => {
    const user = userEvent.setup();
    api.getHubSpot.mockResolvedValue({
      ...IDLE,
      last_import: { state: 'running' },
    });
    render(
      <ContactsCard
        spaceId="space_a"
        domain="acme.example"
        contacts={[contact(1)]}
        onDeleted={vi.fn()}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Delete contacts' }));
    expect(
      await screen.findByText(
        "Contacts can't be deleted while a HubSpot import runs in this Space."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Delete' })
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(api.deleteContacts).not.toHaveBeenCalled();
  });

  it('explains a refusal when an import started in between', async () => {
    const user = userEvent.setup();
    api.deleteContacts.mockRejectedValue(
      new GtmApiError('conflict', 'running', {
        status: 409,
        code: 'import_running',
      })
    );
    render(
      <ContactsCard
        spaceId="space_a"
        domain="acme.example"
        contacts={[contact(1)]}
        onDeleted={vi.fn()}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Delete contacts' }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(
      await screen.findByText(
        "Contacts can't be deleted while a HubSpot import runs in this Space."
      )
    ).toBeInTheDocument();
  });
});
