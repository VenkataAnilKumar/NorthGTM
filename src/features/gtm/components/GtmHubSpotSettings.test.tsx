// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import type { HubSpotConnection, HubSpotImport } from '../types';
import GtmHubSpotSettings from './GtmHubSpotSettings';

const api = vi.hoisted(() => ({
  getHubSpot: vi.fn(),
  saveHubSpot: vi.fn(),
  deleteHubSpot: vi.fn(),
  getHubSpotImport: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

const DIGEST = 'a'.repeat(64);
const secrets = {
  workspaceSecretEncryptionAvailable: vi.fn(),
  workspaceSecretPut: vi.fn(),
  workspaceSecretDelete: vi.fn(),
};

const CONNECTION: HubSpotConnection = {
  space_id: 'space_a',
  secret_ref: 'wsvault_old',
  account_scope_digest: DIGEST,
  updated_at: '2026-12-15T00:00:00Z',
};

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

const NOT_CONNECTED = { connection: null, key_state: null, last_import: null };

beforeEach(() => {
  for (const fn of [...Object.values(api), ...Object.values(secrets)]) {
    fn.mockReset();
  }
  secrets.workspaceSecretEncryptionAvailable.mockResolvedValue(true);
  secrets.workspaceSecretPut.mockResolvedValue({
    secret_ref: 'wsvault_new',
    account_scope_digest: DIGEST,
  });
  secrets.workspaceSecretDelete.mockResolvedValue({ state: 'missing' });
  Object.assign(globalThis.electronAPI, secrets);
});

function show() {
  render(
    <GtmHubSpotSettings spaceId="space_a" readOnly={false} headingLevel="h2" />
  );
}

async function enterKey(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', { name: 'Connect HubSpot' })
  );
  await user.type(screen.getByLabelText('Service key'), 'pat-key-1');
  await user.click(screen.getByRole('button', { name: 'Test and save' }));
}

describe('GtmHubSpotSettings', () => {
  it('says why no key can be saved without encryption', async () => {
    api.getHubSpot.mockResolvedValue(NOT_CONNECTED);
    secrets.workspaceSecretEncryptionAvailable.mockResolvedValue(false);
    show();
    expect(
      await screen.findByText(
        "This computer can't encrypt the HubSpot key, so it can't be saved."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Connect HubSpot' })
    ).not.toBeInTheDocument();
  });

  it('stores the key and sends the Brain only its reference', async () => {
    const user = userEvent.setup();
    api.getHubSpot.mockResolvedValue(NOT_CONNECTED);
    api.saveHubSpot.mockResolvedValue({
      connection: { ...CONNECTION, secret_ref: 'wsvault_new' },
      replaced_secret_ref: null,
    });
    show();
    await enterKey(user);
    await waitFor(() => expect(api.saveHubSpot).toHaveBeenCalled());
    expect(secrets.workspaceSecretPut).toHaveBeenCalledWith(
      expect.objectContaining({
        space_id: 'space_a',
        revision_id: 'gtm-hubspot',
        slot_id: 'service-key',
        value: 'pat-key-1',
      })
    );
    const body = api.saveHubSpot.mock.calls[0][1];
    expect(body).toEqual({
      secret_ref: 'wsvault_new',
      account_scope_digest: DIGEST,
    });
    expect(await screen.findByText('Connected.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'HubSpot' })).toHaveFocus();
  });

  it('names the missing scope and deletes the key it stored', async () => {
    const user = userEvent.setup();
    api.getHubSpot.mockResolvedValue(NOT_CONNECTED);
    api.saveHubSpot.mockRejectedValue(
      new GtmApiError('request', 'HubSpot refused the request (403)', {
        status: 422,
        code: 'missing_scope',
        scope: 'crm.objects.contacts.read',
      })
    );
    show();
    await enterKey(user);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'This key is missing the scope crm.objects.contacts.read.'
    );
    expect(alert).toHaveFocus();
    expect(secrets.workspaceSecretDelete).toHaveBeenCalledWith(
      expect.objectContaining({
        secret_ref: 'wsvault_new',
        revision_id: 'gtm-hubspot',
      })
    );
  });

  it('explains a refused key and a request that got no answer', async () => {
    const user = userEvent.setup();
    api.getHubSpot.mockResolvedValue(NOT_CONNECTED);
    api.saveHubSpot.mockRejectedValueOnce(
      new GtmApiError('request', 'HubSpot refused the key (401)', {
        status: 422,
        code: 'bad_key',
      })
    );
    show();
    await enterKey(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'HubSpot refused this key. It may be wrong, expired or rotated.'
    );
    api.saveHubSpot.mockRejectedValueOnce(
      new GtmApiError('request', 'no answer from HubSpot (ReadTimeout)', {
        status: 502,
        code: 'failed',
      })
    );
    await user.type(screen.getByLabelText('Service key'), 'pat-key-2');
    await user.click(screen.getByRole('button', { name: 'Test and save' }));
    expect(
      await screen.findByText('No answer from HubSpot within 20 seconds.')
    ).toBeInTheDocument();
  });

  it('shows the last import and keeps the old key until a new one passes', async () => {
    const user = userEvent.setup();
    api.getHubSpot.mockResolvedValue({
      connection: CONNECTION,
      key_state: 'available',
      last_import: anImport(),
    });
    api.saveHubSpot.mockResolvedValue({
      connection: { ...CONNECTION, secret_ref: 'wsvault_new' },
      replaced_secret_ref: 'wsvault_old',
    });
    show();
    expect(
      await screen.findByText(/Last import .*: 10 added, 31 contacts\./)
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Change key' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Change key' })).toHaveFocus()
    );
    expect(secrets.workspaceSecretDelete).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Change key' }));
    await user.type(screen.getByLabelText('Service key'), 'pat-key-2');
    await user.click(screen.getByRole('button', { name: 'Test and save' }));
    await waitFor(() =>
      expect(secrets.workspaceSecretDelete).toHaveBeenCalledWith(
        expect.objectContaining({ secret_ref: 'wsvault_old' })
      )
    );
  });

  it('asks for the key again when the stored one is unreadable', async () => {
    api.getHubSpot.mockResolvedValue({
      connection: CONNECTION,
      key_state: 'missing',
      last_import: null,
    });
    show();
    expect(
      await screen.findByText("The stored key can't be read. Enter it again.")
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Change key' })
    ).toBeInTheDocument();
  });

  it('says a running import is cancelled when the connection is removed', async () => {
    const user = userEvent.setup();
    const running = {
      connection: CONNECTION,
      key_state: 'available',
      last_import: anImport({ state: 'running', ended_at: null }),
    };
    api.getHubSpot.mockResolvedValue(running);
    api.deleteHubSpot.mockResolvedValue({
      connection: CONNECTION,
      key_state: null,
      last_import: null,
    });
    show();
    await user.click(
      await screen.findByRole('button', { name: 'Remove connection' })
    );
    expect(
      await screen.findByText(
        'The stored key is deleted. Imported accounts and contacts stay. The running import is cancelled.'
      )
    ).toBeInTheDocument();
    api.getHubSpot.mockResolvedValue(NOT_CONNECTED);
    await user.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() =>
      expect(secrets.workspaceSecretDelete).toHaveBeenCalledWith(
        expect.objectContaining({ secret_ref: 'wsvault_old' })
      )
    );
    expect(
      await screen.findByRole('button', { name: 'Connect HubSpot' })
    ).toBeInTheDocument();
  });

  it('follows a running import until it ends', async () => {
    api.getHubSpot.mockResolvedValue({
      connection: CONNECTION,
      key_state: 'available',
      last_import: anImport({ state: 'running', ended_at: null }),
    });
    api.getHubSpotImport.mockResolvedValue(
      anImport({ state: 'cancelled', companies_read: 100 })
    );
    show();
    expect(await screen.findByText(/Read 12 companies…$/)).toBeInTheDocument();
    expect(
      await screen.findByText(/Import cancelled\.$/, undefined, {
        timeout: 3000,
      })
    ).toBeInTheDocument();
    expect(api.getHubSpotImport).toHaveBeenCalledWith('hs-1');
  });
});
