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

import { fetchGet } from '@/api/http';
import { isDesktop } from '@/client/platform';
import { useEffect } from 'react';
import { create } from 'zustand';

/**
 * Which Session (backend: Project) is about which GTM account, from the
 * local Brain's `GET /gtm/session-links`. The Session list and the Session
 * header read it to label an account Session; the GTM account page adds to
 * it when it starts one. `project_id` and `space_id` are kept exactly as the
 * Brain returns them.
 */
export interface SessionLink {
  space_id: string;
  project_id: string;
  kind: 'account';
  /** The account's company domain. */
  ref: string;
  created_at: string;
}

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

interface SessionLinkState {
  /** Newest first. */
  links: SessionLink[];
  status: LoadStatus;
  /** Load the links once; `force` reloads them. Never throws. */
  load: (options?: { force?: boolean }) => Promise<void>;
  /** Show a link the Brain just stored, without a reload. */
  add: (link: SessionLink) => void;
  /** Stop showing a link the Brain removed. */
  remove: (link: SessionLink) => void;
}

function isSessionLink(value: unknown): value is SessionLink {
  if (typeof value !== 'object' || value === null) return false;
  const link = value as Record<string, unknown>;
  return (
    typeof link.space_id === 'string' &&
    typeof link.project_id === 'string' &&
    link.kind === 'account' &&
    typeof link.ref === 'string' &&
    typeof link.created_at === 'string'
  );
}

const sameLink = (a: SessionLink, b: SessionLink) =>
  a.space_id === b.space_id &&
  a.project_id === b.project_id &&
  a.kind === b.kind &&
  a.ref === b.ref;

export const useSessionLinkStore = create<SessionLinkState>()((set, get) => ({
  links: [],
  status: 'idle',
  load: async ({ force = false } = {}) => {
    const { status } = get();
    // A failed load is tried again by the next view that needs links.
    if (status === 'loading' || (status === 'ready' && !force)) return;
    // Only the desktop app has a local Brain to answer `/gtm`.
    if (!isDesktop()) {
      set({ status: 'ready' });
      return;
    }
    set({ status: 'loading' });
    try {
      const data: unknown = await fetchGet('/gtm/session-links');
      if (!Array.isArray(data)) throw new Error('Unexpected reply');
      const loaded = data.filter(isSessionLink);
      // A link added while the list loaded is kept.
      const added = get().links.filter(
        (link) => !loaded.some((other) => sameLink(link, other))
      );
      set({ links: [...added, ...loaded], status: 'ready' });
    } catch {
      // Labels are a convenience: without them, Sessions look as they do
      // without a link. The account page reports its own load errors.
      set({ status: 'error' });
    }
  },
  remove: (link) =>
    set((state) => ({
      links: state.links.filter((other) => !sameLink(link, other)),
    })),
  add: (link) =>
    set((state) => ({
      links: [link, ...state.links.filter((other) => !sameLink(link, other))],
    })),
}));

/** Load the links once for any view that shows them. */
export function useSessionLinksLoaded(): void {
  const load = useSessionLinkStore((state) => state.load);
  useEffect(() => {
    void load();
  }, [load]);
}

/** The account a Session is about, or null. */
export function useSessionAccountRef(
  projectId: string | null | undefined
): string | null {
  useSessionLinksLoaded();
  return useSessionLinkStore((state) =>
    projectId
      ? (state.links.find((link) => link.project_id === projectId)?.ref ?? null)
      : null
  );
}
