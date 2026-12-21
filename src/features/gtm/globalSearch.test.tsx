// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useSpaceStore, type Space } from '@/store/spaceStore';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GTM_SEARCH_DELAY_MS, gtmGlobalSearchSource } from './globalSearch';
import type { GtmSearchResults } from './types';

const mocks = vi.hoisted(() => ({
  searchGtm: vi.fn(),
  desktop: true,
}));

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  searchGtm: mocks.searchGtm,
}));
vi.mock('@/client/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/client/platform')>()),
  isDesktop: () => mocks.desktop,
}));

const space: Space = {
  id: 'space-1',
  name: 'Mid-market',
  sourceType: 'folder',
  rootPath: '/work/space-1',
  status: 'active',
  schemaVersion: 1,
  createdAt: 0,
  updatedAt: 1,
};

const found: GtmSearchResults = {
  accounts: [
    {
      domain: 'acme.io',
      name: 'Acme Corp',
      space_id: 'space-1',
      at: '2026-12-02T09:30:00Z',
    },
  ],
  claims: [],
  drafts: [
    {
      item_id: 'item-1',
      domain: 'acme.io',
      title: 'Faster dispatch at Acme',
      status: 'pending',
      space_id: 'space-1',
      at: '2026-12-02T09:31:00Z',
    },
  ],
};

const { Loader } = gtmGlobalSearchSource;

/** Let the delay pass and the Brain's answer arrive. */
async function settle(ms = GTM_SEARCH_DELAY_MS) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('GTM global search source', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.desktop = true;
    mocks.searchGtm.mockReset().mockResolvedValue(found);
    useSpaceStore.setState({
      activeSpaceId: 'space-1',
      spaces: { 'space-1': space },
      projectsBySpaceId: { 'space-1': {} },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is offered in the desktop app only and matches by itself', () => {
    expect(gtmGlobalSearchSource.available()).toBe(true);
    expect(gtmGlobalSearchSource.searchesItself).toBe(true);
    mocks.desktop = false;
    expect(gtmGlobalSearchSource.available()).toBe(false);
  });

  it('asks the Brain 250 ms after the last key, in the current Space', async () => {
    const onItems = vi.fn();
    const { rerender } = render(<Loader query="ac" onItems={onItems} />);
    await settle(GTM_SEARCH_DELAY_MS - 50);
    rerender(<Loader query=" acme " onItems={onItems} />);
    await settle(GTM_SEARCH_DELAY_MS - 1);
    expect(mocks.searchGtm).not.toHaveBeenCalled();
    await settle(1);

    expect(mocks.searchGtm).toHaveBeenCalledTimes(1);
    expect(mocks.searchGtm).toHaveBeenCalledWith('acme', 'space-1', 50);
    expect(onItems).toHaveBeenLastCalledWith([
      expect.objectContaining({
        id: 'gtm-account:acme.io',
        title: 'acme.io · Acme Corp',
        detail: 'Mid-market',
        path: '/gtm?view=accounts&account=acme.io',
      }),
      expect.objectContaining({
        id: 'gtm-draft:item-1',
        detail: 'acme.io',
        path: '/gtm?view=review',
      }),
    ]);
  });

  it('searches every Space while none is set up', async () => {
    useSpaceStore.setState({
      activeSpaceId: null,
      spaces: {},
      projectsBySpaceId: {},
    });
    render(<Loader query="acme" onItems={vi.fn()} />);
    await settle();
    expect(mocks.searchGtm).toHaveBeenCalledWith('acme', null, 50);
  });

  it('keeps the previous rows while the next request is open', async () => {
    const onItems = vi.fn();
    const { rerender } = render(<Loader query="acme" onItems={onItems} />);
    await settle();
    const calls = onItems.mock.calls.length;
    mocks.searchGtm.mockReturnValue(new Promise(() => undefined));
    rerender(<Loader query="acme c" onItems={onItems} />);
    await settle();
    expect(mocks.searchGtm).toHaveBeenLastCalledWith('acme c', 'space-1', 50);
    expect(onItems).toHaveBeenCalledTimes(calls);
  });

  it('lists the newest GTM rows before anything is typed', async () => {
    const onItems = vi.fn();
    render(<Loader query="  " onItems={onItems} />);
    await settle();
    expect(mocks.searchGtm).toHaveBeenCalledWith('', 'space-1', 50);
    expect(onItems).toHaveBeenLastCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: 'gtm-account:acme.io' }),
      ])
    );
  });

  it('leaves GTM rows out when the Brain cannot be reached', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const onItems = vi.fn();
    const { rerender } = render(<Loader query="acme" onItems={onItems} />);
    await settle();
    expect(onItems).toHaveBeenLastCalledWith(
      expect.arrayContaining([expect.anything()])
    );
    mocks.searchGtm.mockRejectedValue(new Error('down'));
    rerender(<Loader query="acme c" onItems={onItems} />);
    await settle();
    expect(warn).toHaveBeenCalled();
    expect(onItems).toHaveBeenLastCalledWith([]);
    warn.mockRestore();
  });
});
