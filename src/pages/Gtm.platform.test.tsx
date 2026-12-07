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

import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ desktop: true }));
vi.mock('@/client/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/client/platform')>()),
  isDesktop: () => platform.desktop,
}));
const api = vi.hoisted(() => ({
  listRuns: vi.fn(async () => []),
  listReviewItems: vi.fn(async () => []),
}));
vi.mock('@/features/gtm/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/gtm/api')>()),
  ...api,
}));
vi.mock('@/components/Layout/AppCommandProvider', () => ({
  useAppCommand: () => vi.fn(),
}));
vi.mock('@/components/Layout/AppShellLayout', () => ({
  default: ({
    sidebar,
    children,
  }: {
    sidebar: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <>
      {sidebar}
      {children}
    </>
  ),
}));
vi.mock('@/components/Layout/ContentHeader', () => ({
  ContentHeaderFrame: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
const shown = vi.hoisted(() => ({
  spaceId: undefined as string | null | undefined,
  pendingReviewCount: undefined as number | null | undefined,
}));
vi.mock('@/features/gtm/components/GtmWorkspace', () => ({
  default: ({ space }: { space: { id: string } | null }) => {
    shown.spaceId = space?.id ?? null;
    return <div>gtm workspace</div>;
  },
}));
vi.mock('@/features/gtm/components/GtmSidebar', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/features/gtm/components/GtmSidebar')
  >()),
  default: ({ pendingReviewCount }: { pendingReviewCount: number | null }) => {
    shown.pendingReviewCount = pendingReviewCount;
    return null;
  },
}));

import { sampleReviewView } from '@/features/gtm/mocks/fixtures';
import type { ReviewItemView } from '@/features/gtm/types';
import Gtm from '@/pages/Gtm';
import { useSpaceStore, type Space } from '@/store/spaceStore';

function space(id: string, name: string): Space {
  return {
    id,
    name,
    sourceType: 'folder',
    rootPath: `/work/${id}`,
    status: 'active',
    schemaVersion: 1,
    createdAt: 0,
    updatedAt: 0,
  };
}

function renderGtm() {
  render(
    <MemoryRouter initialEntries={['/gtm?view=accounts']}>
      <Routes>
        <Route path="/gtm" element={<Gtm />} />
        <Route path="/home" element={<div>home page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('GTM route by platform', () => {
  beforeEach(() => {
    platform.desktop = true;
    api.listRuns.mockClear();
    api.listReviewItems.mockClear();
  });

  it('opens GTM in the desktop app', async () => {
    renderGtm();
    expect(screen.getByText('gtm workspace')).toBeInTheDocument();
    await waitFor(() => expect(api.listRuns).toHaveBeenCalled());
    // No Space is set up: the queue and runs are not scoped.
    expect(api.listReviewItems).toHaveBeenCalledWith('pending', {
      spaceId: null,
      includeNoSpace: false,
    });
    expect(shown.spaceId).toBeNull();
  });

  it('sends the web build to Home, where every /gtm call would fail', () => {
    platform.desktop = false;
    renderGtm();
    expect(screen.getByText('home page')).toBeInTheDocument();
    expect(screen.queryByText('gtm workspace')).toBeNull();
    // No GTM request is made from the web build.
    expect(api.listRuns).not.toHaveBeenCalled();
    expect(api.listReviewItems).not.toHaveBeenCalled();
  });

  describe('in a Space', () => {
    const initial = useSpaceStore.getState();
    const items: Record<string, ReviewItemView[]> = {
      'space-a': [
        { ...sampleReviewView(), space_id: 'space-a' },
        {
          ...sampleReviewView(undefined, { id: 'item-2' }),
          space_id: 'space-a',
        },
      ],
      'space-b': [{ ...sampleReviewView(), space_id: 'space-b' }],
    };

    beforeEach(() => {
      useSpaceStore.setState({
        spaces: {
          'space-a': space('space-a', 'Alpha'),
          'space-b': space('space-b', 'Beta'),
        },
        activeSpaceId: 'space-a',
      });
      api.listReviewItems.mockImplementation(
        (async (_status: string, scope?: { spaceId: string | null }) =>
          items[scope?.spaceId ?? ''] ?? []) as never
      );
    });
    afterEach(() => {
      useSpaceStore.setState(initial, true);
      api.listReviewItems.mockImplementation(async () => []);
    });

    it("counts the current Space's pending drafts and follows a switch", async () => {
      renderGtm();
      await waitFor(() => expect(shown.pendingReviewCount).toBe(2));
      expect(shown.spaceId).toBe('space-a');
      // Home, Review and the count share one queue: the Space's own drafts,
      // never No Space ones.
      expect(api.listReviewItems).toHaveBeenCalledWith('pending', {
        spaceId: 'space-a',
        includeNoSpace: false,
      });
      expect(api.listRuns).toHaveBeenCalledWith(200, {
        spaceId: 'space-a',
        includeNoSpace: false,
      });
      expect(api.listRuns).toHaveBeenCalledWith(200, {
        spaceId: null,
        noSpaceOnly: true,
      });

      act(() => useSpaceStore.setState({ activeSpaceId: 'space-b' }));
      await waitFor(() => expect(shown.pendingReviewCount).toBe(1));
      expect(shown.spaceId).toBe('space-b');
      expect(api.listReviewItems).toHaveBeenCalledWith('pending', {
        spaceId: 'space-b',
        includeNoSpace: false,
      });
    });

    it('falls back to the first usable Space when the active one is archived', async () => {
      useSpaceStore.setState((state) => ({
        spaces: {
          ...state.spaces,
          'space-b': { ...state.spaces['space-b'], status: 'archived' },
        },
        activeSpaceId: 'space-b',
      }));
      renderGtm();
      await waitFor(() => expect(shown.pendingReviewCount).toBe(2));
      expect(shown.spaceId).toBe('space-a');
    });
  });
});
