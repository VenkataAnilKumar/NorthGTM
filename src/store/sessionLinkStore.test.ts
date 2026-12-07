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

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { fetchGet, isDesktop } = vi.hoisted(() => ({
  fetchGet: vi.fn(),
  isDesktop: vi.fn(() => true),
}));
vi.mock('@/api/http', () => ({ fetchGet }));
vi.mock('@/client/platform', () => ({ isDesktop }));

import { useSessionLinkStore, type SessionLink } from './sessionLinkStore';

const link = (projectId: string, ref = 'acme.example'): SessionLink => ({
  space_id: 'space-1',
  project_id: projectId,
  kind: 'account',
  ref,
  created_at: '2026-12-01T09:30:00Z',
});

beforeEach(() => {
  fetchGet.mockReset();
  isDesktop.mockReturnValue(true);
  useSessionLinkStore.setState({ links: [], status: 'idle' });
});

describe('useSessionLinkStore', () => {
  it('loads links once and keeps project ids exactly as given', async () => {
    fetchGet.mockResolvedValue([link(' Proj/ID '), { bogus: true }]);
    await useSessionLinkStore.getState().load();
    await useSessionLinkStore.getState().load();
    expect(fetchGet).toHaveBeenCalledTimes(1);
    expect(fetchGet).toHaveBeenCalledWith('/gtm/session-links');
    expect(useSessionLinkStore.getState().links).toEqual([link(' Proj/ID ')]);
  });

  it('does not call the Brain outside the desktop app', async () => {
    isDesktop.mockReturnValue(false);
    await useSessionLinkStore.getState().load();
    expect(fetchGet).not.toHaveBeenCalled();
    expect(useSessionLinkStore.getState().status).toBe('ready');
  });

  it('treats a failed or malformed reply as no labels', async () => {
    fetchGet.mockResolvedValue({ code: 100 });
    await useSessionLinkStore.getState().load();
    expect(useSessionLinkStore.getState()).toMatchObject({
      links: [],
      status: 'error',
    });
  });

  it('tries again after a failed load', async () => {
    fetchGet.mockRejectedValueOnce(new Error('Brain starting'));
    await useSessionLinkStore.getState().load();
    fetchGet.mockResolvedValue([link('p1')]);
    await useSessionLinkStore.getState().load();
    expect(useSessionLinkStore.getState()).toMatchObject({
      links: [link('p1')],
      status: 'ready',
    });
  });

  it('removes a link', () => {
    const { add, remove } = useSessionLinkStore.getState();
    add(link('p1'));
    add(link('p2'));
    remove(link('p1'));
    expect(
      useSessionLinkStore.getState().links.map((item) => item.project_id)
    ).toEqual(['p2']);
  });

  it('adds a new link first without duplicating it', () => {
    const { add } = useSessionLinkStore.getState();
    add(link('p1'));
    add(link('p2'));
    add(link('p1'));
    expect(
      useSessionLinkStore.getState().links.map((item) => item.project_id)
    ).toEqual(['p1', 'p2']);
  });
});
