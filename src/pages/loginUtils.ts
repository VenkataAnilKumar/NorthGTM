// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export const DESKTOP_LOGIN_CALLBACK_URL = 'northgtm://auth/callback';
// External sign-in needs a hosted site; local mode signs in automatically.
const DEFAULT_SITE_URL = 'http://localhost:5173';
const SITE_URL = import.meta.env.VITE_SITE_URL || DEFAULT_SITE_URL;

export function getWebLoginCallbackUrl(origin: string): string {
  return new URL('/login', origin).toString();
}

export function getExternalLoginUrl(callbackUrl: string): string {
  const loginUrl = new URL('/signin', SITE_URL);
  loginUrl.searchParams.set('callbackUrl', callbackUrl);
  return loginUrl.toString();
}
