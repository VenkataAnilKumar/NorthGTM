// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { createHost } from '@/host/createHost';
import { workspaceBundleAccountScopeDigest } from '@/service/workspaceBundleInstallApi';
import { useAuthStore } from '@/store/authStore';

/** Where a Space's secret sits in the desktop secret store. */
export interface SpaceSecret {
  revisionId: string;
  slotId: string;
}

/** The mailbox password (ADR 0007). */
export const MAILBOX_PASSWORD: SpaceSecret = {
  revisionId: 'gtm-mailbox',
  slotId: 'imap-password',
};

/** The HubSpot service key (ADR 0008). */
export const HUBSPOT_KEY: SpaceSecret = {
  revisionId: 'gtm-hubspot',
  slotId: 'service-key',
};

export interface StoredSecret {
  secret_ref: string;
  account_scope_digest: string;
}

function secretApi() {
  return createHost().electronAPI ?? null;
}

/** Whether this computer can encrypt a stored secret. */
export async function canStoreSecret(): Promise<boolean> {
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

/** The signed-in account's digest, which scopes its secrets and MCP settings. */
export function accountScopeDigest(): Promise<string> {
  return workspaceBundleAccountScopeDigest(actorId());
}

/** Store a secret; returns its reference and account scope. */
export async function storeSecret(
  kind: SpaceSecret,
  spaceId: string,
  value: string
): Promise<StoredSecret> {
  const api = secretApi();
  if (!api?.workspaceSecretPut) throw new Error('No secret store');
  const digest = await accountScopeDigest();
  const stored = await api.workspaceSecretPut({
    account_scope_digest: digest,
    space_id: spaceId,
    revision_id: kind.revisionId,
    slot_id: kind.slotId,
    value,
  });
  return {
    secret_ref: stored.secret_ref,
    account_scope_digest: stored.account_scope_digest,
  };
}

/** Delete a stored secret; a failure leaves an unused value behind only. */
export async function deleteSecret(
  kind: SpaceSecret,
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
      revision_id: kind.revisionId,
      slot_id: kind.slotId,
    });
  } catch {
    // The value is unreachable without its reference, which is now dropped.
  }
}
