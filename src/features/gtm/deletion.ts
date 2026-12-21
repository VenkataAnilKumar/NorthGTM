// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import { deleteSessions } from '@/service/orchestration/spaceDeletion';
import { getSessionMetaDisplayName } from '@/service/orchestration/spaceLabel';
import { useSessionLinkStore } from '@/store/sessionLinkStore';
import { useSpaceStore } from '@/store/spaceStore';
import i18next from 'i18next';
import {
  deleteRecords,
  deleteSpaceGtm,
  GtmApiError,
  previewDeletion,
} from './api';
import { refreshLists } from './pagedList';
import { refreshAllRuns } from './runsPoll';
import { holdFirings } from './spaceFirings';
import { deleteSecret, HUBSPOT_KEY, MAILBOX_PASSWORD } from './spaceSecrets';
import type { DeletionBlock, DeletionCounts, DeletionTarget } from './types';

const BLOCKS: readonly string[] = ['researching', 'import_running', 'saving'];

/** The block a refused delete names (409), or null. */
export function deletionBlock(error: unknown): DeletionBlock | null {
  return error instanceof GtmApiError &&
    error.status === 409 &&
    error.code !== null &&
    BLOCKS.includes(error.code)
    ? (error.code as DeletionBlock)
    : null;
}

export interface LinkedSession {
  /** The backend Project id. */
  id: string;
  name: string;
}

/**
 * The linked Sessions that still exist in the Space, named as the Session
 * list names them. The Space's list is read again first when it is stale,
 * so no Session is left out of a delete.
 */
export async function linkedSessions(
  spaceId: string | null,
  ids: readonly string[]
): Promise<LinkedSession[]> {
  if (!spaceId || ids.length === 0) return [];
  const store = useSpaceStore.getState();
  if (store.shouldSyncProjects(spaceId)) {
    await store.syncProjectsFromServer(spaceId);
  }
  const projects = useSpaceStore.getState().projectsBySpaceId[spaceId] ?? {};
  return ids.flatMap((id) => {
    const meta = projects[id];
    return meta && meta.status !== 'archived'
      ? [{ id, name: getSessionMetaDisplayName(meta, i18next.t) }]
      : [];
  });
}

function targetSpace(target: DeletionTarget): string | null {
  return 'space_id' in target ? target.space_id : null;
}

/** Read the runs, every long list and the Session links again. */
async function refreshAfterDelete() {
  await Promise.all([
    refreshAllRuns(),
    refreshLists(),
    useSessionLinkStore.getState().load({ force: true }),
  ]);
}

export type DeleteOutcome =
  | { status: 'deleted'; counts: DeletionCounts }
  | { status: 'blocked'; block: DeletionBlock }
  /** A linked Session couldn't be deleted, so the Brain wasn't called (D-4). */
  | { status: 'session-failed'; name: string };

/**
 * Delete a run or accounts: count again for a block, delete the linked
 * Sessions as the sidebar does, then delete in the Brain. Rejects when the
 * Brain refuses for any other reason.
 */
export async function deleteGtmRecords(
  target: DeletionTarget,
  deletedBy: string,
  cleanup: {
    identity: { email: string | null; userId: number | null };
    ipcRenderer?: { invoke: (...args: unknown[]) => Promise<unknown> } | null;
  }
): Promise<DeleteOutcome> {
  const preview = await previewDeletion(target);
  if (preview.blocked) return { status: 'blocked', block: preview.blocked };
  const spaceId = targetSpace(target);
  const sessions = await linkedSessions(spaceId, preview.session_ids);
  if (spaceId && sessions.length > 0) {
    let failed: string | null = null;
    try {
      await deleteSessions(
        spaceId,
        sessions.map((session) => session.id),
        {
          ...cleanup,
          onFailed: (projectId) => {
            failed ??= projectId;
          },
        }
      );
    } catch (error) {
      console.warn('[gtm] A linked Session was not deleted:', error);
      const name = sessions.find((session) => session.id === failed)?.name;
      return { status: 'session-failed', name: name ?? '' };
    }
  }
  try {
    const counts = await deleteRecords(target, deletedBy);
    return { status: 'deleted', counts };
  } catch (error) {
    const block = deletionBlock(error);
    if (block) return { status: 'blocked', block };
    throw error;
  } finally {
    // A block can stop a long selection part-way; the lists show what went.
    await refreshAfterDelete();
  }
}

/**
 * D-5's GTM part, desktop app only: stop new schedule firings for the Space
 * and wait for those in flight, delete its GTM data in the Brain, then the
 * mailbox password and HubSpot key it had stored. Resolves to the release
 * of the firings, which the Space deletion calls when it ends.
 */
export async function deleteSpaceGtmData(spaceId: string): Promise<() => void> {
  if (!isDesktop()) return () => undefined;
  const release = await holdFirings(spaceId);
  try {
    const { mailbox, hubspot } = await deleteSpaceGtm(spaceId);
    if (mailbox) {
      await deleteSecret(
        MAILBOX_PASSWORD,
        spaceId,
        mailbox.secret_ref,
        mailbox.account_scope_digest
      );
    }
    if (hubspot) {
      await deleteSecret(
        HUBSPOT_KEY,
        spaceId,
        hubspot.secret_ref,
        hubspot.account_scope_digest
      );
    }
    return release;
  } catch (error) {
    release();
    throw error;
  }
}
