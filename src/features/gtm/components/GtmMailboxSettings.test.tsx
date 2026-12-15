// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import type { MailboxRecord } from '../types';
import GtmMailboxSettings from './GtmMailboxSettings';

const api = vi.hoisted(() => ({
  getMailbox: vi.fn(),
  saveMailbox: vi.fn(),
  deleteMailbox: vi.fn(),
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

const MAILBOX: MailboxRecord = {
  space_id: 'space_a',
  host: 'imap.example.com',
  port: 993,
  security: 'tls',
  username: 'dev@example.com',
  sender_name: 'Dev',
  sender_address: 'dev@example.com',
  drafts_folder: '',
  secret_ref: 'wsvault_old',
  account_scope_digest: DIGEST,
  updated_at: '2026-12-15T00:00:00Z',
};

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
    <GtmMailboxSettings spaceId="space_a" readOnly={false} headingLevel="h2" />
  );
}

async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', { name: 'Set up mailbox' })
  );
  await user.type(screen.getByLabelText('IMAP server'), 'imap.example.com');
  await user.type(screen.getByLabelText('Username'), 'dev@example.com');
  await user.type(screen.getByLabelText('App password'), 'app-pass');
  await user.type(screen.getByLabelText('Sender name'), 'Dev');
  await user.type(screen.getByLabelText('Sender address'), 'dev@example.com');
}

describe('GtmMailboxSettings', () => {
  it('says why no mailbox can be saved without encryption', async () => {
    api.getMailbox.mockResolvedValue({ mailbox: null, password_state: null });
    secrets.workspaceSecretEncryptionAvailable.mockResolvedValue(false);
    show();
    expect(
      await screen.findByText(
        "This computer can't encrypt the mailbox password, so a mailbox can't be saved."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Set up mailbox' })
    ).not.toBeInTheDocument();
  });

  it('names an empty required field and moves focus to it', async () => {
    const user = userEvent.setup();
    api.getMailbox.mockResolvedValue({ mailbox: null, password_state: null });
    show();
    await user.click(
      await screen.findByRole('button', { name: 'Set up mailbox' })
    );
    await user.click(screen.getByRole('button', { name: 'Test and save' }));
    const host = screen.getByLabelText('IMAP server');
    expect(host).toHaveFocus();
    expect(host).toHaveAccessibleDescription('Enter IMAP server.');
    expect(api.saveMailbox).not.toHaveBeenCalled();
  });

  it('stores the password and sends the Brain only its reference', async () => {
    const user = userEvent.setup();
    api.getMailbox.mockResolvedValue({ mailbox: null, password_state: null });
    api.saveMailbox.mockResolvedValue({
      mailbox: { ...MAILBOX, secret_ref: 'wsvault_new' },
      drafts_folder: 'Drafts',
      replaced_secret_ref: null,
    });
    show();
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Test and save' }));
    await waitFor(() => expect(api.saveMailbox).toHaveBeenCalled());
    expect(secrets.workspaceSecretPut).toHaveBeenCalledWith(
      expect.objectContaining({
        space_id: 'space_a',
        revision_id: 'gtm-mailbox',
        slot_id: 'imap-password',
        value: 'app-pass',
      })
    );
    const body = api.saveMailbox.mock.calls[0][1];
    expect(body).toMatchObject({
      host: 'imap.example.com',
      port: 993,
      security: 'tls',
      secret_ref: 'wsvault_new',
    });
    expect(JSON.stringify(body)).not.toContain('app-pass');
    expect(
      await screen.findByText('Dev <dev@example.com>')
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Mailbox' })).toHaveFocus();
  });

  it('explains a refused login, clears the password and drops the stored one', async () => {
    const user = userEvent.setup();
    api.getMailbox.mockResolvedValue({ mailbox: null, password_state: null });
    api.saveMailbox.mockRejectedValue(
      new GtmApiError('request', 'the server refused the login', {
        status: 422,
        code: 'mailbox_test',
        step: 'login',
      })
    );
    show();
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Test and save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The server refused the login. Use an app password.'
    );
    expect(screen.getByLabelText('App password')).toHaveValue('');
    expect(screen.getByLabelText('IMAP server')).toHaveValue(
      'imap.example.com'
    );
    expect(secrets.workspaceSecretDelete).toHaveBeenCalledWith(
      expect.objectContaining({ secret_ref: 'wsvault_new' })
    );
  });

  it('warns when the stored password can no longer be read', async () => {
    api.getMailbox.mockResolvedValue({
      mailbox: MAILBOX,
      password_state: 'missing',
    });
    show();
    expect(
      await screen.findByText(
        "The stored password can't be read. Enter it again."
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change' })).toBeInTheDocument();
  });

  it('removes the mailbox and its stored password after confirming', async () => {
    const user = userEvent.setup();
    api.getMailbox.mockResolvedValue({
      mailbox: MAILBOX,
      password_state: 'available',
    });
    api.deleteMailbox.mockResolvedValue({
      mailbox: MAILBOX,
      password_state: null,
    });
    show();
    await user.click(
      await screen.findByRole('button', { name: 'Remove mailbox' })
    );
    await user.click(await screen.findByRole('button', { name: 'Remove' }));
    await waitFor(() =>
      expect(secrets.workspaceSecretDelete).toHaveBeenCalledWith(
        expect.objectContaining({ secret_ref: 'wsvault_old' })
      )
    );
    expect(
      await screen.findByRole('button', { name: 'Set up mailbox' })
    ).toBeInTheDocument();
  });
});
