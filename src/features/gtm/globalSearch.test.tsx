// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import { useSpaceStore, type Space } from '@/store/spaceStore';
import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gtmGlobalSearchSource } from './globalSearch';
import { sampleReviewView, sampleRun } from './mocks/fixtures';

const mocks = vi.hoisted(() => ({
  listRuns: vi.fn(),
  listReviewItems: vi.fn(),
  desktop: true,
}));

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  listRuns: mocks.listRuns,
  listReviewItems: mocks.listReviewItems,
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

describe('GTM global search source', () => {
  beforeEach(() => {
    mocks.desktop = true;
    mocks.listRuns.mockReset().mockResolvedValue([sampleRun()]);
    mocks.listReviewItems.mockReset().mockResolvedValue([sampleReviewView()]);
    useSpaceStore.setState({
      activeSpaceId: 'space-1',
      spaces: { 'space-1': space },
      projectsBySpaceId: { 'space-1': {} },
    });
  });

  it('is offered in the desktop app only', () => {
    expect(gtmGlobalSearchSource.available()).toBe(true);
    mocks.desktop = false;
    expect(gtmGlobalSearchSource.available()).toBe(false);
  });

  it("loads the current Space's accounts, claims and drafts", async () => {
    const onItems = vi.fn();
    const { Loader } = gtmGlobalSearchSource;
    render(<Loader onItems={onItems} />);

    await waitFor(() =>
      expect(onItems).toHaveBeenLastCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ type: 'accounts', title: 'acme.example' }),
          expect.objectContaining({ type: 'claims' }),
          expect.objectContaining({ type: 'drafts' }),
        ])
      )
    );
    const scope = { spaceId: 'space-1', includeNoSpace: false };
    expect(mocks.listRuns).toHaveBeenCalledWith(200, scope);
    expect(mocks.listReviewItems).toHaveBeenCalledWith(undefined, scope);
  });

  it('leaves GTM rows out when the Brain cannot be reached', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    mocks.listRuns.mockRejectedValue(new Error('down'));
    const onItems = vi.fn();
    const { Loader } = gtmGlobalSearchSource;
    render(<Loader onItems={onItems} />);
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(onItems).toHaveBeenCalledTimes(1);
    expect(onItems).toHaveBeenCalledWith([]);
    warn.mockRestore();
  });
});
