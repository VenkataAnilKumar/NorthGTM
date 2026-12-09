// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export interface WorkspaceSecretScope {
  account_scope_digest: string;
  space_id: string;
  revision_id: string;
  slot_id: string;
}

export interface WorkspaceSecretLookup extends WorkspaceSecretScope {
  secret_ref: string;
}

export interface WorkspaceSecretPutRequest extends WorkspaceSecretScope {
  value: string;
}

export type WorkspaceSecretState = 'available' | 'missing' | 'needs_rebind';

export interface WorkspaceSecretStatus extends WorkspaceSecretLookup {
  state: WorkspaceSecretState;
  created_at?: string;
  updated_at?: string;
}

export interface WorkspaceSecretPutResult extends WorkspaceSecretStatus {
  state: 'available';
}

export interface WorkspaceSecretBrokerRuntime {
  endpoint: string;
  capability: string;
  close: () => Promise<void>;
}
