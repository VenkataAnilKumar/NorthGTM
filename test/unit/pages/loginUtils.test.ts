// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { describe, expect, it } from 'vitest';
import {
  DESKTOP_LOGIN_CALLBACK_URL,
  getExternalLoginUrl,
  getWebLoginCallbackUrl,
} from '../../../src/pages/loginUtils';

describe('loginUtils', () => {
  it('builds the web login callback URL against the current origin', () => {
    expect(getWebLoginCallbackUrl('http://localhost:5173')).toBe(
      'http://localhost:5173/login'
    );
    expect(getWebLoginCallbackUrl('https://example.com/app')).toBe(
      'https://example.com/login'
    );
  });

  it('keeps the desktop callback URL on the custom protocol', () => {
    expect(DESKTOP_LOGIN_CALLBACK_URL).toBe('northgtm://auth/callback');
  });

  it('encodes the external login callback URL correctly', () => {
    // The site host is environment configuration, so assert the /signin path
    // and the encoded callback rather than pinning one deployment's hostname.
    const siteUrl = import.meta.env.VITE_SITE_URL || 'http://localhost:5173';
    expect(getExternalLoginUrl('http://localhost:5173/login?from=web')).toBe(
      `${new URL('/signin', siteUrl).origin}/signin?callbackUrl=http%3A%2F%2Flocalhost%3A5173%2Flogin%3Ffrom%3Dweb`
    );
  });
});
