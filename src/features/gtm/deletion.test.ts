// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GtmApiError } from './api';

const mocks = vi.hoisted(() => ({
  calls: [] as string[],
  desktop: true,
  previewDeletion: vi.fn(),
  deleteRecords: vi.fn(),
  deleteSpaceGtm: vi.fn(),
  deleteSessions: vi.fn(),
  deleteSecret: vi.fn(),
  refreshAllRuns: vi.fn(),
  refreshLists: vi.fn(),
  loadLinks: vi.fn(),
  projects: {} as Record<string, Record<string, unknown>>,
}));

vi.mock('@/client/platform', () => ({ isDesktop: () => mocks.desktop }));
vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  previewDeletion: mocks.previewDeletion,
  deleteRecords: mocks.deleteRecords,
  deleteSpaceGtm: mocks.deleteSpaceGtm,
}));
vi.mock('@/service/orchestration/spaceDeletion', () => ({
  deleteSessions: mocks.deleteSessions,
}));
vi.mock('@/service/orchestration/spaceLabel', () => ({
  getSessionMetaDisplayName: (meta: { name: string }) => meta.name,
}));
vi.mock('@/store/spaceStore', () => ({
  useSpaceStore: {
    getState: () => ({
      shouldSyncProjects: () => false,
      syncProjectsFromServer: vi.fn(),
      projectsBySpaceId: mocks.projects,
      // The auth store hydrates Spaces when it loads.
      resetForUser: vi.fn(),
      ensureLegacySpace: vi.fn(),
    }),
  },
}));
vi.mock('@/store/sessionLinkStore', () => ({
  useSessionLinkStore: { getState: () => ({ load: mocks.loadLinks }) },
}));
vi.mock('./runsPoll', () => ({ refreshAllRuns: mocks.refreshAllRuns }));
vi.mock('./pagedList', () => ({ refreshLists: mocks.refreshLists }));
vi.mock('./spaceSecrets', () => ({
  deleteSecret: mocks.deleteSecret,
  MAILBOX_PASSWORD: { kind: 'mailbox' },
  HUBSPOT_KEY: { kind: 'hubspot' },
}));

import { deleteGtmRecords, deleteSpaceGtmData } from './deletion';
import { postFiring } from './spaceFirings';

const identity = { email: 'person@example.test', userId: 7 };
const target = { space_id: 'space_a', domains: ['acme.com'] };

function preview(overrides = {}) {
  return {
    runs: 2,
    drafts: 1,
    contacts: 3,
    session_ids: ['session-1', 'session-gone'],
    blocked: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.calls = [];
  mocks.desktop = true;
  mocks.projects = {
    space_a: { 'session-1': { id: 'session-1', name: 'Acme notes' } },
  };
  mocks.previewDeletion.mockResolvedValue(preview());
  mocks.deleteSessions.mockImplementation(async () => {
    mocks.calls.push('sessions');
  });
  mocks.deleteRecords.mockImplementation(async () => {
    mocks.calls.push('brain');
    return { accounts: 1, runs: 2, drafts: 1, contacts: 3, sessions: 1 };
  });
});

describe('deleteGtmRecords', () => {
  it('deletes the linked Sessions that still exist, then the records', async () => {
    const outcome = await deleteGtmRecords(target, 'Dana', { identity });

    expect(outcome).toEqual({
      status: 'deleted',
      counts: { accounts: 1, runs: 2, drafts: 1, contacts: 3, sessions: 1 },
    });
    expect(mocks.calls).toEqual(['sessions', 'brain']);
    expect(mocks.deleteSessions).toHaveBeenCalledWith(
      'space_a',
      ['session-1'],
      expect.objectContaining({ identity })
    );
    expect(mocks.deleteRecords).toHaveBeenCalledWith(target, 'Dana');
    expect(mocks.refreshLists).toHaveBeenCalled();
    expect(mocks.loadLinks).toHaveBeenCalledWith({ force: true });
  });

  it("doesn't call the Brain when a Session can't be deleted (D-4)", async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    mocks.deleteSessions.mockImplementation(
      async (
        _space: string,
        _ids: string[],
        { onFailed }: { onFailed: (id: string) => void }
      ) => {
        onFailed('session-1');
        throw new Error('server offline');
      }
    );

    const outcome = await deleteGtmRecords(target, 'Dana', { identity });

    expect(outcome).toEqual({ status: 'session-failed', name: 'Acme notes' });
    expect(mocks.deleteRecords).not.toHaveBeenCalled();
  });

  it('stops before anything when the fresh count is blocked', async () => {
    mocks.previewDeletion.mockResolvedValue(
      preview({ blocked: 'researching' })
    );

    const outcome = await deleteGtmRecords(target, 'Dana', { identity });

    expect(outcome).toEqual({ status: 'blocked', block: 'researching' });
    expect(mocks.deleteSessions).not.toHaveBeenCalled();
    expect(mocks.deleteRecords).not.toHaveBeenCalled();
  });

  it('shows a block the Brain finds while deleting, and refreshes', async () => {
    mocks.deleteRecords.mockRejectedValue(
      new GtmApiError('conflict', 'A HubSpot import is running', {
        status: 409,
        code: 'import_running',
      })
    );

    const outcome = await deleteGtmRecords(target, 'Dana', { identity });

    expect(outcome).toEqual({ status: 'blocked', block: 'import_running' });
    expect(mocks.refreshAllRuns).toHaveBeenCalled();
  });

  it('rejects for any other Brain failure', async () => {
    mocks.deleteRecords.mockRejectedValue(new Error('Brain offline'));

    await expect(
      deleteGtmRecords(target, 'Dana', { identity })
    ).rejects.toThrow('Brain offline');
  });

  it('deletes no Session for a run', async () => {
    mocks.previewDeletion.mockResolvedValue(preview({ session_ids: [] }));

    await deleteGtmRecords({ run_id: 'run_1' }, 'Dana', { identity });

    expect(mocks.deleteSessions).not.toHaveBeenCalled();
    expect(mocks.deleteRecords).toHaveBeenCalledWith(
      { run_id: 'run_1' },
      'Dana'
    );
  });
});

describe('deleteSpaceGtmData', () => {
  it('deletes the GTM data, then the secrets it names', async () => {
    mocks.deleteSpaceGtm.mockResolvedValue({
      mailbox: { secret_ref: 'ref-m', account_scope_digest: 'd-m' },
      hubspot: { secret_ref: 'ref-h', account_scope_digest: 'd-h' },
    });

    const release = await deleteSpaceGtmData('space_a');

    expect(mocks.deleteSpaceGtm).toHaveBeenCalledWith('space_a');
    expect(mocks.deleteSecret).toHaveBeenCalledWith(
      { kind: 'mailbox' },
      'space_a',
      'ref-m',
      'd-m'
    );
    expect(mocks.deleteSecret).toHaveBeenCalledWith(
      { kind: 'hubspot' },
      'space_a',
      'ref-h',
      'd-h'
    );
    // No firing is posted for the Space until the deletion ends.
    expect(postFiring('space_a', async () => 'posted')).toBeNull();
    release();
    expect(postFiring('space_a', async () => 'posted')).not.toBeNull();
  });

  it('waits for a firing in flight before calling the Brain', async () => {
    let finish = () => undefined as void;
    const firing = postFiring(
      'space_a',
      () =>
        new Promise<void>((resolve) => {
          finish = () => {
            mocks.calls.push('firing');
            resolve();
          };
        })
    );
    mocks.deleteSpaceGtm.mockImplementation(async () => {
      mocks.calls.push('brain');
      return { mailbox: null, hubspot: null };
    });

    const deleting = deleteSpaceGtmData('space_a');
    await Promise.resolve();
    expect(mocks.deleteSpaceGtm).not.toHaveBeenCalled();
    finish();
    await firing;
    (await deleting)();

    expect(mocks.calls).toEqual(['firing', 'brain']);
    expect(mocks.deleteSecret).not.toHaveBeenCalled();
  });

  it('lets firings start again when the Brain fails', async () => {
    mocks.deleteSpaceGtm.mockRejectedValue(new Error('busy'));

    await expect(deleteSpaceGtmData('space_a')).rejects.toThrow('busy');

    expect(postFiring('space_a', async () => 'posted')).not.toBeNull();
  });

  it('calls nothing in the web build', async () => {
    mocks.desktop = false;

    (await deleteSpaceGtmData('space_a'))();

    expect(mocks.deleteSpaceGtm).not.toHaveBeenCalled();
  });
});
