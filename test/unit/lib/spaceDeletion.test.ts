// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  calls: [] as string[],
  stopSessionForDeletion: vi.fn(),
  deleteSessionTaskData: vi.fn(),
  assertSessionCleanupIdentity: vi.fn(),
  proxyFetchSpaceProjects: vi.fn(),
  proxyUpdateSpaceProject: vi.fn(),
  listOwnedWorkspaceBundles: vi.fn(),
  deleteSpaceOnServer: vi.fn(),
  removeProject: vi.fn(),
  projectsBySpaceId: {} as Record<
    string,
    Record<string, { id: string; status: 'active' | 'archived' }>
  >,
}));

// The real module pulls in the whole Run client; only its contract matters.
vi.mock('@/service/orchestration/sessionStop', () => ({
  SessionStopError: class SessionStopError extends Error {},
  stopSessionForDeletion: mocks.stopSessionForDeletion,
}));
vi.mock('@/service/orchestration/sessionFileCleanup', () => ({
  assertSessionCleanupIdentity: mocks.assertSessionCleanupIdentity,
  deleteSessionTaskData: mocks.deleteSessionTaskData,
}));
vi.mock('@/service/spaceApi', () => ({
  proxyFetchSpaceProjects: mocks.proxyFetchSpaceProjects,
  proxyUpdateSpaceProject: mocks.proxyUpdateSpaceProject,
}));
vi.mock('@/service/workspaceBundleAuthoringApi', () => ({
  listOwnedWorkspaceBundles: mocks.listOwnedWorkspaceBundles,
  OWNED_WORKSPACE_BUNDLE_LIST_LIMIT: 200,
}));
vi.mock('@/store/spaceStore', () => ({
  useSpaceStore: {
    getState: () => ({
      projectsBySpaceId: mocks.projectsBySpaceId,
      deleteSpaceOnServer: mocks.deleteSpaceOnServer,
    }),
  },
}));
vi.mock('@/store/projectRuntimeStore', () => ({
  useProjectRuntimeStore: {
    getState: () => ({
      peekActiveChatStore: (projectId: string) =>
        projectId === 'session-open'
          ? { getState: () => ({ tasks: { 'task-open': {} } }) }
          : null,
      removeProject: mocks.removeProject,
    }),
  },
}));

import { SessionStopError } from '@/service/orchestration/sessionStop';
import {
  classifyDeleteSpaceFailure,
  deleteSessions,
  deleteSpaceAndSessions,
  registerSpaceGtmDeletion,
  SpaceBundlesUncheckedError,
  SpaceGtmDataError,
  SpaceHasBundlesError,
} from '@/service/orchestration/spaceDeletion';

const identity = { email: 'person@example.test', userId: 7 };

function project(id: string, status: 'active' | 'archived' = 'active') {
  return { id, status, space_id: 'space-a', user_id: '7', name: id };
}

function httpError(status: number, code?: string) {
  return Object.assign(new Error(`HTTP ${status}`), {
    status,
    response: { data: { detail: code ? { code } : undefined } },
  });
}

describe('deleteSpaceAndSessions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.calls = [];
    mocks.projectsBySpaceId = {};
    mocks.listOwnedWorkspaceBundles.mockResolvedValue([
      { id: 'bundle-other', workspace_id: 'space-b' },
    ]);
    mocks.proxyFetchSpaceProjects.mockResolvedValue([
      project('session-open'),
      project('session-idle'),
      project('session-deleted', 'archived'),
    ]);
    mocks.stopSessionForDeletion.mockImplementation(async (id: string) => {
      mocks.calls.push(`stop:${id}`);
      return false;
    });
    mocks.deleteSessionTaskData.mockImplementation(
      async ({ projectId }: { projectId: string }) => {
        mocks.calls.push(`clean:${projectId}`);
      }
    );
    mocks.proxyUpdateSpaceProject.mockImplementation(
      async (_spaceId: string, projectId: string) => {
        mocks.calls.push(`archive:${projectId}`);
      }
    );
    mocks.deleteSpaceOnServer.mockImplementation(async (spaceId: string) => {
      mocks.calls.push(`delete-space:${spaceId}`);
    });
  });

  it('stops every Session, deletes each one, then deletes the Space', async () => {
    const phases: string[] = [];
    await deleteSpaceAndSessions('space-a', {
      identity,
      onPhase: (phase) => phases.push(phase),
    });

    expect(phases).toEqual(['stopping', 'deleting']);
    expect(mocks.calls).toEqual([
      'stop:session-open',
      'stop:session-idle',
      'archive:session-open',
      'clean:session-open',
      'archive:session-idle',
      'clean:session-idle',
      'delete-space:space-a',
    ]);
    expect(mocks.proxyUpdateSpaceProject).toHaveBeenCalledWith(
      'space-a',
      'session-open',
      { status: 'archived' }
    );
    expect(mocks.deleteSessionTaskData).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 'session-open',
        spaceId: 'space-a',
        email: identity.email,
        userId: identity.userId,
        knownTasks: [{ task_id: 'task-open', project_id: 'session-open' }],
        deferLocalCleanup: false,
      })
    );
    // Session working directories and the Space folder are never removed.
    for (const [args] of mocks.deleteSessionTaskData.mock.calls) {
      expect(args.deleteWorkdir).toBeUndefined();
    }
    expect(mocks.removeProject.mock.calls).toEqual([
      ['session-open'],
      ['session-idle'],
    ]);
  });

  it('deletes nothing when a Session cannot be stopped', async () => {
    mocks.stopSessionForDeletion.mockImplementation(async (id: string) => {
      if (id === 'session-idle') throw new SessionStopError();
      return false;
    });

    const failure = await deleteSpaceAndSessions('space-a', { identity }).then(
      () => null,
      (error: unknown) => classifyDeleteSpaceFailure(error)
    );

    expect(failure).toBe('stop');
    expect(mocks.deleteSessionTaskData).not.toHaveBeenCalled();
    expect(mocks.proxyUpdateSpaceProject).not.toHaveBeenCalled();
    expect(mocks.deleteSpaceOnServer).not.toHaveBeenCalled();
  });

  it('never touches a Session that only this window places in the Space', async () => {
    // Another window moved session-moved to a different Space; this window's
    // list is stale. The server list for space-a no longer includes it.
    mocks.proxyFetchSpaceProjects.mockResolvedValue([project('session-idle')]);
    mocks.projectsBySpaceId = {
      'space-a': {
        'session-idle': { id: 'session-idle', status: 'active' },
        'session-moved': { id: 'session-moved', status: 'active' },
      },
    };

    await deleteSpaceAndSessions('space-a', { identity });

    expect(mocks.calls).toEqual([
      'stop:session-idle',
      'archive:session-idle',
      'clean:session-idle',
      'delete-space:space-a',
    ]);
    expect(mocks.removeProject.mock.calls).toEqual([['session-idle']]);
  });

  it('leaves a Session alone when the server says it has left the Space', async () => {
    // It moved after the list was read, for example while Tasks were stopping.
    mocks.proxyUpdateSpaceProject.mockImplementation(
      async (_spaceId: string, projectId: string) => {
        if (projectId === 'session-open') throw httpError(404);
        mocks.calls.push(`archive:${projectId}`);
      }
    );

    await deleteSpaceAndSessions('space-a', { identity });

    expect(mocks.deleteSessionTaskData).toHaveBeenCalledTimes(1);
    expect(mocks.deleteSessionTaskData).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'session-idle' })
    );
    expect(mocks.removeProject.mock.calls).toEqual([['session-idle']]);
    expect(mocks.deleteSpaceOnServer).toHaveBeenCalledWith('space-a');
  });

  it('finishes a cleanup that failed after the Session was marked deleted', async () => {
    mocks.proxyFetchSpaceProjects.mockResolvedValue([
      project('session-half', 'archived'),
      project('session-done', 'archived'),
    ]);
    mocks.projectsBySpaceId = {
      'space-a': {
        'session-half': { id: 'session-half', status: 'active' },
      },
    };

    await deleteSpaceAndSessions('space-a', { identity });

    expect(mocks.calls).toEqual([
      'stop:session-half',
      'archive:session-half',
      'clean:session-half',
      'delete-space:space-a',
    ]);
  });

  it('cleans nothing locally when the Space is already gone on the server', async () => {
    mocks.proxyFetchSpaceProjects.mockRejectedValue(httpError(404));
    mocks.projectsBySpaceId = {
      'space-a': {
        'session-local': { id: 'session-local', status: 'active' },
      },
    };

    await deleteSpaceAndSessions('space-a', { identity });

    expect(mocks.stopSessionForDeletion).not.toHaveBeenCalled();
    expect(mocks.deleteSessionTaskData).not.toHaveBeenCalled();
    expect(mocks.deleteSpaceOnServer).toHaveBeenCalledWith('space-a');
  });

  it('does not clean a Session whose deletion the server refused', async () => {
    mocks.proxyUpdateSpaceProject.mockRejectedValue(httpError(500));

    await expect(
      deleteSpaceAndSessions('space-a', { identity })
    ).rejects.toMatchObject({ status: 500 });
    expect(mocks.deleteSessionTaskData).not.toHaveBeenCalled();
    expect(mocks.deleteSpaceOnServer).not.toHaveBeenCalled();
  });

  it('refuses a Space that is the source of a Workspace Bundle before touching anything', async () => {
    mocks.listOwnedWorkspaceBundles.mockResolvedValue([
      { id: 'bundle-other', workspace_id: 'space-b' },
      { id: 'bundle-own', workspace_id: 'space-a' },
    ]);

    const failure = await deleteSpaceAndSessions('space-a', { identity }).then(
      () => null,
      (error: unknown) => classifyDeleteSpaceFailure(error)
    );

    expect(failure).toBe('has-bundles');
    expect(mocks.stopSessionForDeletion).not.toHaveBeenCalled();
    expect(mocks.deleteSessionTaskData).not.toHaveBeenCalled();
    expect(mocks.proxyUpdateSpaceProject).not.toHaveBeenCalled();
    expect(mocks.deleteSpaceOnServer).not.toHaveBeenCalled();
  });

  it('skips the Workspace Bundle check on a server without Bundles', async () => {
    mocks.listOwnedWorkspaceBundles.mockRejectedValue(httpError(404));

    await deleteSpaceAndSessions('space-a', { identity });

    expect(mocks.deleteSpaceOnServer).toHaveBeenCalledWith('space-a');
  });

  it('deletes nothing when the Workspace Bundle check fails', async () => {
    mocks.listOwnedWorkspaceBundles.mockRejectedValue(httpError(503));

    await expect(
      deleteSpaceAndSessions('space-a', { identity })
    ).rejects.toMatchObject({ status: 503 });
    expect(mocks.stopSessionForDeletion).not.toHaveBeenCalled();
    expect(mocks.deleteSpaceOnServer).not.toHaveBeenCalled();
  });

  it('refuses before touching anything when the Bundle list may be incomplete', async () => {
    mocks.listOwnedWorkspaceBundles.mockResolvedValue(
      Array.from({ length: 200 }, (_, index) => ({
        id: `bundle-${index}`,
        workspace_id: `space-other-${index}`,
      }))
    );

    const failure = await deleteSpaceAndSessions('space-a', { identity }).then(
      () => null,
      (error: unknown) => classifyDeleteSpaceFailure(error)
    );

    expect(failure).toBe('bundles-unchecked');
    expect(mocks.stopSessionForDeletion).not.toHaveBeenCalled();
    expect(mocks.proxyUpdateSpaceProject).not.toHaveBeenCalled();
    expect(mocks.deleteSessionTaskData).not.toHaveBeenCalled();
    expect(mocks.deleteSpaceOnServer).not.toHaveBeenCalled();
  });

  it('leaves the Bundle refusal to the server when there is no Session to clean up', async () => {
    mocks.proxyFetchSpaceProjects.mockResolvedValue([
      project('session-deleted', 'archived'),
    ]);
    mocks.listOwnedWorkspaceBundles.mockResolvedValue(
      Array.from({ length: 200 }, (_, index) => ({
        id: `bundle-${index}`,
        workspace_id: `space-other-${index}`,
      }))
    );

    await deleteSpaceAndSessions('space-a', { identity });

    expect(mocks.listOwnedWorkspaceBundles).not.toHaveBeenCalled();
    expect(mocks.deleteSpaceOnServer).toHaveBeenCalledWith('space-a');
  });

  it('keeps local files of Sessions whose backend could not be reached', async () => {
    mocks.stopSessionForDeletion.mockResolvedValue(true);

    await deleteSpaceAndSessions('space-a', { identity });

    for (const [args] of mocks.deleteSessionTaskData.mock.calls) {
      expect(args.deferLocalCleanup).toBe(true);
    }
  });
});

describe('classifyDeleteSpaceFailure', () => {
  it('names the server refusals the user can act on', () => {
    expect(
      classifyDeleteSpaceFailure(httpError(409, 'space_has_projects'))
    ).toBe('has-sessions');
    expect(
      classifyDeleteSpaceFailure(httpError(409, 'space_has_bundles'))
    ).toBe('has-bundles');
    expect(classifyDeleteSpaceFailure(httpError(409))).toBe('cleanup');
    expect(classifyDeleteSpaceFailure(new Error('offline'))).toBe('cleanup');
    expect(classifyDeleteSpaceFailure(new SessionStopError())).toBe('stop');
    expect(classifyDeleteSpaceFailure(new SpaceHasBundlesError())).toBe(
      'has-bundles'
    );
    expect(classifyDeleteSpaceFailure(new SpaceBundlesUncheckedError())).toBe(
      'bundles-unchecked'
    );
    expect(classifyDeleteSpaceFailure(new SpaceGtmDataError())).toBe('gtm');
  });
});

describe('deleteSessions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.calls = [];
    mocks.stopSessionForDeletion.mockResolvedValue(false);
  });

  it('names the Session that could not be deleted and leaves the rest', async () => {
    mocks.proxyUpdateSpaceProject.mockImplementation(
      async (_spaceId: string, projectId: string) => {
        if (projectId === 'session-b') throw httpError(500);
      }
    );
    const failed: string[] = [];
    await expect(
      deleteSessions('space-a', ['session-a', 'session-b', 'session-c'], {
        identity,
        onFailed: (projectId) => failed.push(projectId),
      })
    ).rejects.toMatchObject({ status: 500 });
    expect(failed).toEqual(['session-b']);
    expect(mocks.removeProject).toHaveBeenCalledWith('session-a');
    expect(mocks.removeProject).not.toHaveBeenCalledWith('session-c');
  });
});

// Registered last: the GTM deletion stays registered for the module.
describe('deleteSpaceAndSessions with GTM data (D-5)', () => {
  const gtm = vi.fn();
  const release = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.calls = [];
    mocks.listOwnedWorkspaceBundles.mockResolvedValue([]);
    mocks.proxyFetchSpaceProjects.mockResolvedValue([
      project('session-open'),
      project('session-idle'),
    ]);
    mocks.stopSessionForDeletion.mockImplementation(async (id: string) => {
      mocks.calls.push(`stop:${id}`);
      return false;
    });
    mocks.proxyUpdateSpaceProject.mockImplementation(
      async (_spaceId: string, projectId: string) => {
        mocks.calls.push(`archive:${projectId}`);
      }
    );
    mocks.deleteSpaceOnServer.mockImplementation(async (spaceId: string) => {
      mocks.calls.push(`delete-space:${spaceId}`);
    });
    gtm.mockImplementation(async (spaceId: string) => {
      mocks.calls.push(`gtm:${spaceId}`);
      return release;
    });
    registerSpaceGtmDeletion(gtm);
  });

  it('deletes the GTM data after every Session stops and before any is deleted', async () => {
    await deleteSpaceAndSessions('space-a', { identity });

    expect(mocks.calls).toEqual([
      'stop:session-open',
      'stop:session-idle',
      'gtm:space-a',
      'archive:session-open',
      'clean:session-open',
      'archive:session-idle',
      'clean:session-idle',
      'delete-space:space-a',
    ]);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('keeps the Space and its Sessions when the GTM data is not deleted', async () => {
    gtm.mockRejectedValue(new Error('Brain offline'));

    const failure = await deleteSpaceAndSessions('space-a', {
      identity,
    }).catch((error: unknown) => error);

    expect(classifyDeleteSpaceFailure(failure)).toBe('gtm');
    expect(mocks.proxyUpdateSpaceProject).not.toHaveBeenCalled();
    expect(mocks.removeProject).not.toHaveBeenCalled();
    expect(mocks.deleteSpaceOnServer).not.toHaveBeenCalled();
  });

  it('lets firings start again when a later step fails', async () => {
    mocks.deleteSpaceOnServer.mockRejectedValue(httpError(500));

    await expect(
      deleteSpaceAndSessions('space-a', { identity })
    ).rejects.toMatchObject({ status: 500 });
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('deletes the GTM data of a Space with no Session', async () => {
    mocks.proxyFetchSpaceProjects.mockResolvedValue([]);

    await deleteSpaceAndSessions('space-a', { identity });

    expect(mocks.calls).toEqual(['gtm:space-a', 'delete-space:space-a']);
  });

  it('keeps the GTM data of a Space with no Session that a Bundle came from', async () => {
    mocks.proxyFetchSpaceProjects.mockResolvedValue([]);
    mocks.listOwnedWorkspaceBundles.mockResolvedValue([
      { id: 'bundle-a', workspace_id: 'space-a' },
    ]);

    const failure = await deleteSpaceAndSessions('space-a', {
      identity,
    }).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(SpaceHasBundlesError);
    expect(gtm).not.toHaveBeenCalled();
    expect(mocks.deleteSpaceOnServer).not.toHaveBeenCalled();
  });
});
