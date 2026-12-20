// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { describe, expect, it } from 'vitest';
import { GTM_REVIEW_PATH, gtmAccountPath, gtmSearchItems } from './searchItems';
import type { GtmSearchResults } from './types';

const results: GtmSearchResults = {
  accounts: [
    {
      domain: 'acme.io',
      name: 'Acme Corp',
      space_id: 'space-1',
      at: '2026-12-02T09:30:00Z',
    },
    { domain: 'acme.dev', name: null, space_id: 'space-1', at: 'bad' },
  ],
  claims: [
    {
      run_id: 'run-1',
      claim_id: 'c1',
      domain: 'acme.io',
      text: 'Acme sells logistics software.',
      space_id: 'space-1',
      at: '2026-12-02T09:30:00Z',
    },
  ],
  drafts: [
    {
      item_id: 'item-1',
      domain: 'acme.io',
      title: 'Faster dispatch at Acme',
      status: 'pending',
      space_id: 'space-1',
      at: '2026-12-02T09:31:00Z',
    },
    {
      item_id: 'item-2',
      domain: 'acme.io',
      title: 'Faster dispatch at Acme',
      status: 'approved',
      space_id: 'space-1',
      at: '2026-12-01T09:31:00Z',
    },
    {
      item_id: 'item-3',
      domain: null,
      title: 'Hi Dana,',
      status: 'rejected',
      space_id: 'space-1',
      at: '2026-12-01T09:31:00Z',
    },
  ],
};

describe('GTM search rows', () => {
  it('opens an account page by its domain', () => {
    expect(gtmAccountPath('acme.example')).toBe(
      '/gtm?view=accounts&account=acme.example'
    );
  });

  it("shows an account's company name after its website", () => {
    const accounts = gtmSearchItems(results, 'Mid-market').filter(
      (item) => item.type === 'accounts'
    );
    expect(accounts).toEqual([
      {
        id: 'gtm-account:acme.io',
        type: 'accounts',
        title: 'acme.io · Acme Corp',
        detail: 'Mid-market',
        time: Date.parse('2026-12-02T09:30:00Z'),
        path: '/gtm?view=accounts&account=acme.io',
      },
      {
        id: 'gtm-account:acme.dev',
        type: 'accounts',
        title: 'acme.dev',
        detail: 'Mid-market',
        time: 0,
        path: '/gtm?view=accounts&account=acme.dev',
      },
    ]);
  });

  it('opens the account page from a claim', () => {
    const [claim] = gtmSearchItems(results).filter(
      (item) => item.type === 'claims'
    );
    expect(claim).toMatchObject({
      id: 'gtm-claim:run-1:c1',
      title: 'Acme sells logistics software.',
      detail: 'acme.io',
      path: '/gtm?view=accounts&account=acme.io',
    });
  });

  it('opens Review for a pending draft or one without an account', () => {
    const drafts = gtmSearchItems(results).filter(
      (item) => item.type === 'drafts'
    );
    expect(drafts.map((item) => [item.id, item.detail, item.path])).toEqual([
      ['gtm-draft:item-1', 'acme.io', GTM_REVIEW_PATH],
      ['gtm-draft:item-2', 'acme.io', '/gtm?view=accounts&account=acme.io'],
      ['gtm-draft:item-3', undefined, GTM_REVIEW_PATH],
    ]);
  });
});
