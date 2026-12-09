// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { normalizeBrowserUrl } from '@/lib/browserUrl';
import i18next from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(async () => {
  if (!i18next.isInitialized) {
    await i18next.init({ lng: 'en', resources: {} });
  }
});

describe('normalizeBrowserUrl', () => {
  it('normalizes bare hostnames to HTTPS', () => {
    const result = normalizeBrowserUrl('example.com/path');
    expect(result).toEqual({
      ok: true,
      url: 'https://example.com/path',
    });
  });

  it('normalizes localhost and private-network destinations to HTTP', () => {
    expect(normalizeBrowserUrl('localhost:3000')).toEqual({
      ok: true,
      url: 'http://localhost:3000/',
    });
    expect(normalizeBrowserUrl('127.0.0.1:8080/docs')).toEqual({
      ok: true,
      url: 'http://127.0.0.1:8080/docs',
    });
    expect(normalizeBrowserUrl('192.168.1.20')).toEqual({
      ok: true,
      url: 'http://192.168.1.20/',
    });
    expect(normalizeBrowserUrl('10.0.0.5:9000')).toEqual({
      ok: true,
      url: 'http://10.0.0.5:9000/',
    });
  });

  it('defaults public IPs (like hostnames) to HTTPS', () => {
    expect(normalizeBrowserUrl('8.8.8.8')).toEqual({
      ok: true,
      url: 'https://8.8.8.8/',
    });
  });

  it('turns non-URL input into a web search', () => {
    expect(normalizeBrowserUrl('hello world')).toEqual({
      ok: true,
      url: `https://www.google.com/search?q=${encodeURIComponent('hello world')}`,
    });
    expect(normalizeBrowserUrl('golang')).toEqual({
      ok: true,
      url: 'https://www.google.com/search?q=golang',
    });
    // Anything host-like still navigates instead of searching.
    expect(normalizeBrowserUrl('intranet:8080')).toEqual({
      ok: true,
      url: 'https://intranet:8080/',
    });
  });

  it('rejects unsupported protocols', () => {
    expect(normalizeBrowserUrl('javascript:alert(1)')).toEqual({
      ok: false,
      error: 'Only HTTP and HTTPS URLs are supported',
    });
    expect(normalizeBrowserUrl('file:///etc/passwd')).toEqual({
      ok: false,
      error: 'Only HTTP and HTTPS URLs are supported',
    });
  });
});
