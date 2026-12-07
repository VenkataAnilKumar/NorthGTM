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

import { useSpaceSwitch } from '@/hooks/useSpaceSwitch';
import { runAfterWorkspaceConfigurationSave } from '@/lib/workspaceConfigurationNavigationGuard';
import { openSessionInShell } from '@/service/orchestration/sessionOpen';
import { getSessionMetaDisplayName } from '@/service/orchestration/spaceLabel';
import { usePageTabStore, WorkspaceTab } from '@/store/pageTabStore';
import {
  useSessionLinksLoaded,
  useSessionLinkStore,
  type SessionLink,
} from '@/store/sessionLinkStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useSpaceStore } from '@/store/spaceStore';
import { cancelPendingSpaceSwitch } from '@/store/spaceSwitchStore';
import { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { createSessionLink, deleteSessionLink } from './api';

export interface AccountSession {
  link: SessionLink;
  /** The Session's name as the Session list shows it, when it is known. */
  name: string | null;
}

/**
 * The Sessions linked to one account, newest first. A Session whose Space
 * list is fresh and no longer holds it was deleted, so it is left out.
 */
export function useAccountSessions(domain: string): AccountSession[] {
  const { t } = useTranslation();
  useSessionLinksLoaded();
  // The account page shows links made in other windows too.
  useEffect(() => {
    void useSessionLinkStore.getState().load({ force: true });
  }, [domain]);
  const links = useSessionLinkStore((state) => state.links);
  const accountLinks = useMemo(
    () =>
      links.filter((link) => link.kind === 'account' && link.ref === domain),
    [links, domain]
  );
  const spaceIdsKey = [
    ...new Set(accountLinks.map((link) => link.space_id)),
  ].join('|');

  // Load the Session lists of the Spaces these Sessions are in, for names.
  useEffect(() => {
    const store = useSpaceStore.getState();
    const stale = spaceIdsKey
      .split('|')
      .filter(
        (spaceId) =>
          spaceId &&
          store.getSpaceById(spaceId) &&
          store.shouldSyncProjects(spaceId)
      );
    if (stale.length) void store.syncProjectsForSpaces(stale);
  }, [spaceIdsKey]);

  // The Session lists themselves, so a rename or a sync updates the menu.
  const spaces = useSpaceStore((state) => state.spaces);
  const projectsBySpaceId = useSpaceStore((state) => state.projectsBySpaceId);
  const projectsSyncedAt = useSpaceStore((state) => state.projectsSyncedAt);
  return useMemo(() => {
    const seen = new Set<string>();
    const sessions: AccountSession[] = [];
    for (const link of accountLinks) {
      if (seen.has(link.project_id)) continue;
      seen.add(link.project_id);
      // A Session in a Space that is gone is gone too.
      if (!spaces[link.space_id]) continue;
      const meta = projectsBySpaceId[link.space_id]?.[link.project_id] ?? null;
      // Once the Space's list has loaded without it, the Session was deleted.
      if (!meta && projectsSyncedAt[link.space_id]) continue;
      sessions.push({
        link,
        name: meta ? getSessionMetaDisplayName(meta, t) : null,
      });
    }
    return sessions;
  }, [accountLinks, projectsBySpaceId, projectsSyncedAt, spaces, t]);
}

/** Show the active Session in the main window, as Home does. */
export function useShowSession() {
  const navigate = useNavigate();
  const closeSettings = useSettingsStore((state) => state.closeSettings);
  return useCallback(
    (spaceId: string) => {
      const pageTabs = usePageTabStore.getState();
      pageTabs.setHomeSpaceFolded(spaceId, false);
      pageTabs.setActiveWorkspaceTab(WorkspaceTab.Project);
      pageTabs.setShellPlace('home');
      closeSettings();
      navigate('/');
    },
    [closeSettings, navigate]
  );
}

export type OpenLinkedSessionResult = 'opened' | 'missing' | 'cancelled';

/**
 * Reopen a linked Session: switch to its Space when needed, then open it the
 * way its row in the Session list does. Resolves `missing` when the Session
 * no longer exists, and leaves the current page as it is.
 */
export function useOpenLinkedSession() {
  const { switchToSpace } = useSpaceSwitch();
  const showSession = useShowSession();
  return useCallback(
    async (link: SessionLink): Promise<OpenLinkedSessionResult> => {
      let result: OpenLinkedSessionResult = 'cancelled';
      try {
        await runAfterWorkspaceConfigurationSave(async () => {
          const store = useSpaceStore.getState();
          if (link.space_id !== store.activeSpaceId) {
            const switched = await switchToSpace(link.space_id, {
              project: link.project_id,
              tab: null,
              hydrate: false,
            });
            if (!switched) return;
          } else {
            cancelPendingSpaceSwitch();
            if (store.shouldSyncProjects(link.space_id)) {
              await store.syncProjectsFromServer(link.space_id);
            }
          }
          // The switch's sync may show this Session is gone.
          if (!useSpaceStore.getState().getProjectMeta(link.project_id)) {
            result = 'missing';
            return;
          }
          showSession(link.space_id);
          await openSessionInShell(link.project_id);
          result = 'opened';
        });
      } catch (error) {
        console.error('[gtm] Failed to open the linked Session:', error);
      }
      return result;
    },
    [showSession, switchToSpace]
  );
}

/**
 * Store a link from a new Session to its account and show it right away.
 * Rejects when the Brain did not store it; the Session itself is unaffected.
 */
export async function linkSessionToAccount(
  spaceId: string,
  projectId: string,
  domain: string
): Promise<SessionLink> {
  const link = await createSessionLink({
    space_id: spaceId,
    project_id: projectId,
    kind: 'account',
    ref: domain,
  });
  useSessionLinkStore.getState().add(link);
  return link;
}

/** Remove the link of a Session the server refused, so the menu skips it. */
export async function unlinkSession(link: SessionLink): Promise<void> {
  useSessionLinkStore.getState().remove(link);
  await deleteSessionLink({
    space_id: link.space_id,
    project_id: link.project_id,
    kind: link.kind,
    ref: link.ref,
  });
}
