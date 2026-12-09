// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

// Shared types for the Codex subscription auth feature (desktop-local).
// See docs/models/codex-subscription-auth-review.md — token is stored
// locally and never leaves the user's machine.

export type CodexAccountStatus =
  | 'connected'
  | 'connected_non_refreshable'
  | 'expired'
  | 'revoked'
  | 'plan_unavailable'
  | 'quota_exceeded'
  | 'error';

// Full credential, including secret token material. Lives only inside the
// Electron main process; the secret fields are encrypted at rest.
export interface CodexCredential {
  access_token: string;
  refresh_token?: string | null;
  token_type?: string | null;
  // ISO-8601 access-token expiry, if known.
  expires_at?: string | null;
  account_label?: string | null;
  external_account_id?: string | null;
  scopes?: string[] | null;
  status: CodexAccountStatus;
  last_error_code?: string | null;
  last_error_message?: string | null;
  updated_at?: string | null;
}

// Non-sensitive subset safe to hand to the renderer / show in the UI.
// Never contains token material.
export interface CodexAccountStatusView {
  connected: boolean;
  status: CodexAccountStatus | 'not_connected';
  account_label?: string | null;
  expires_at?: string | null;
  last_error_code?: string | null;
}

export interface CodexSubscriptionIpcResult {
  success: boolean;
  error_code?: string;
  error?: string;
}

export interface CodexResolverRuntime {
  url: string;
  secret: string;
  close: () => Promise<void>;
}
