// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { createHost } from '@/host/createHost';
import { workspaceBundleAccountScopeDigest } from '@/service/workspaceBundleInstallApi';
import { useAuthStore } from '@/store/authStore';
import type { TFunction } from 'i18next';
import { useCallback, useEffect, useState } from 'react';
import {
  GtmApiError,
  getMailbox,
  getSpaceSettings,
  gtmErrorMessage,
} from './api';
import type { MailboxRecord, MailboxView } from './types';

/** Where the mailbox password sits in the desktop secret store (ADR 0007). */
const SECRET_REVISION_ID = 'gtm-mailbox';
const SECRET_SLOT_ID = 'imap-password';

function secretApi() {
  return createHost().electronAPI ?? null;
}

/** Whether this computer can encrypt a stored password. */
export async function canStorePassword(): Promise<boolean> {
  const api = secretApi();
  if (!api?.workspaceSecretEncryptionAvailable) return false;
  try {
    return await api.workspaceSecretEncryptionAvailable();
  } catch {
    return false;
  }
}

/** The signed-in account, as the secret store scopes its values. */
function actorId(): string {
  const { user_id: userId, email } = useAuthStore.getState();
  return userId == null ? email || 'local-user' : String(userId);
}

/** Store a mailbox password; returns its reference and account scope. */
export async function storePassword(
  spaceId: string,
  password: string
): Promise<{ secret_ref: string; account_scope_digest: string }> {
  const api = secretApi();
  if (!api?.workspaceSecretPut) throw new Error('No secret store');
  const digest = await workspaceBundleAccountScopeDigest(actorId());
  const stored = await api.workspaceSecretPut({
    account_scope_digest: digest,
    space_id: spaceId,
    revision_id: SECRET_REVISION_ID,
    slot_id: SECRET_SLOT_ID,
    value: password,
  });
  return {
    secret_ref: stored.secret_ref,
    account_scope_digest: stored.account_scope_digest,
  };
}

/** Delete a stored password; a failure leaves an unused value behind only. */
export async function deletePassword(
  spaceId: string,
  secretRef: string,
  accountScopeDigest: string
): Promise<void> {
  const api = secretApi();
  if (!api?.workspaceSecretDelete) return;
  try {
    await api.workspaceSecretDelete({
      secret_ref: secretRef,
      account_scope_digest: accountScopeDigest,
      space_id: spaceId,
      revision_id: SECRET_REVISION_ID,
      slot_id: SECRET_SLOT_ID,
    });
  } catch {
    // The value is unreachable without its reference, which is now dropped.
  }
}

/** A Space's mailbox; nothing is fetched without a Space. */
export function useMailbox(spaceId: string | null) {
  const [view, setView] = useState<MailboxView | null>(null);
  const [error, setError] = useState<GtmApiError | null>(null);
  const [loading, setLoading] = useState(Boolean(spaceId));

  const reload = useCallback(async () => {
    if (!spaceId) return;
    setLoading(true);
    try {
      setView(await getMailbox(spaceId));
      setError(null);
    } catch (caught) {
      setError(
        caught instanceof GtmApiError
          ? caught
          : new GtmApiError('request', gtmErrorMessage(caught))
      );
    } finally {
      setLoading(false);
    }
  }, [spaceId]);

  useEffect(() => {
    setView(null);
    void reload();
  }, [reload]);

  return { view, setView, error, loading, reload };
}

/** "Name <address>" for a mailbox's sender. */
export function senderLabel(mailbox: MailboxRecord): string {
  return `${mailbox.sender_name} <${mailbox.sender_address}>`;
}

const STEP_KEYS: Record<string, string> = {
  connect: 'layout.gtm-mailbox-error-connect',
  tls: 'layout.gtm-mailbox-error-tls',
  login: 'layout.gtm-mailbox-error-login',
  drafts_folder: 'layout.gtm-mailbox-error-drafts-folder',
  save: 'layout.gtm-mailbox-error-save',
};

/** The Brain's own words for a step that timed out (`imap_drafts.py`). */
const TIMEOUT_DETAIL = 'no answer within 20 seconds';

/** What a failed mailbox step means, in the mailbox section's words. */
export function mailboxStepMessage(
  step: string | null,
  detail: string,
  server: { host: string; port: number },
  t: TFunction
): string {
  if (detail.includes(TIMEOUT_DETAIL))
    return t('layout.gtm-mailbox-error-timeout');
  const key = step ? STEP_KEYS[step] : undefined;
  return key ? t(key, { ...server, detail }) : detail;
}

/**
 * An address the Brain's `valid_email` would accept: one `@`, no spaces or
 * address punctuation in the local part, a dotted domain. The Brain checks
 * again; this only lets a form say so before sending.
 */
export function isValidEmail(address: string): boolean {
  if (address.length > 254) return false;
  return /^[^\s@<>(),;:"[\]\\]+@[^\s@.]+(\.[^\s@.]+)+$/u.test(address);
}

/** What Save to drafts needs from a Space: its mailbox and unsubscribe line. */
export interface SaveSetup {
  mailbox: MailboxView;
  unsubscribeLine: string;
}

// One request per Space for every card in Review; settings changes forget it.
const saveSetups = new Map<string, Promise<SaveSetup>>();

export function forgetSaveSetup(spaceId: string): void {
  saveSetups.delete(spaceId);
}

function loadSaveSetup(spaceId: string): Promise<SaveSetup> {
  let setup = saveSetups.get(spaceId);
  if (!setup) {
    setup = Promise.all([getMailbox(spaceId), getSpaceSettings(spaceId)]).then(
      ([mailbox, settings]) => ({
        mailbox,
        unsubscribeLine: settings.unsubscribe_line ?? '',
      })
    );
    // A failed load is tried again next time.
    setup.catch(() => saveSetups.delete(spaceId));
    saveSetups.set(spaceId, setup);
  }
  return setup;
}

/** A Space's save setup, or null while loading or without a Space. */
export function useSaveSetup(spaceId: string | null): {
  setup: SaveSetup | null;
  error: string | null;
} {
  const [state, setState] = useState<{
    setup: SaveSetup | null;
    error: string | null;
  }>({ setup: null, error: null });
  useEffect(() => {
    if (!spaceId) return;
    let live = true;
    loadSaveSetup(spaceId).then(
      (setup) => live && setState({ setup, error: null }),
      (caught) =>
        live && setState({ setup: null, error: gtmErrorMessage(caught) })
    );
    return () => {
      live = false;
    };
  }, [spaceId]);
  return state;
}
