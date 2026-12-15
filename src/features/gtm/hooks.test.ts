// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  listRuns: vi.fn(),
  startRun: vi.fn(),
  listReviewItems: vi.fn(),
  approveReviewItem: vi.fn(),
  rejectReviewItem: vi.fn(),
  cancelRun: vi.fn(),
  moveRunsToSpace: vi.fn(),
  listAccounts: vi.fn(),
  importAccounts: vi.fn(),
  undoImport: vi.fn(),
  removeAccount: vi.fn(),
}));
vi.mock('./api', async () => ({
  ...(await vi.importActual<typeof import('./api')>('./api')),
  ...api,
}));
const model = vi.hoisted(() => ({ resolveModelSettings: vi.fn() }));
vi.mock('./modelSettings', () => model);
const search = vi.hoisted(() => ({ resolveSearchSettings: vi.fn() }));
vi.mock('./searchSettings', () => search);

import {
  IDLE_POLL_INTERVAL_MS,
  REVIEW_POLL_INTERVAL_MS,
  RUN_POLL_INTERVAL_MS,
  useGtmRuns,
  usePlaybookRuns,
  useReviewItems,
} from './hooks';
import {
  sampleImportedAccount,
  sampleReviewView,
  sampleRun,
} from './mocks/fixtures';

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset());
  api.listAccounts.mockResolvedValue([]);
  model.resolveModelSettings.mockReset();
  search.resolveSearchSettings.mockReset();
  search.resolveSearchSettings.mockResolvedValue(null);
});
afterEach(() => {
  vi.useRealTimers();
  setVisibility('visible');
});

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
}

async function flush(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('useGtmRuns', () => {
  it('loads runs and reports a load failure', async () => {
    api.listRuns.mockRejectedValueOnce(new Error('down'));
    const { result } = renderHook(() => useGtmRuns());
    await waitFor(() => expect(result.current.error?.message).toBe('down'));
    expect(result.current.loading).toBe(false);

    api.listRuns.mockResolvedValueOnce([sampleRun()]);
    await act(() => result.current.refresh());
    expect(result.current.error).toBeNull();
    expect(result.current.data).toHaveLength(1);
  });

  it('polls fast while a run is working and slows down when it finishes', async () => {
    vi.useFakeTimers();
    api.listRuns
      .mockResolvedValueOnce([sampleRun({ state: 'running', result: null })])
      .mockResolvedValueOnce([sampleRun()]);
    const { result } = renderHook(() => useGtmRuns());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.data[0].state).toBe('running');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(RUN_POLL_INTERVAL_MS);
    });
    expect(result.current.data[0].state).toBe('completed');

    const calls = api.listRuns.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RUN_POLL_INTERVAL_MS * 3);
    });
    expect(api.listRuns).toHaveBeenCalledTimes(calls);
  });

  it('cancels a run, shows it cancelled at once and stops polling fast', async () => {
    vi.useFakeTimers();
    const running = sampleRun({ state: 'running', result: null });
    const cancelled = {
      ...running,
      state: 'cancelled' as const,
      error: 'Cancelled',
    };
    api.listRuns
      .mockResolvedValueOnce([running])
      .mockResolvedValue([cancelled]);
    api.cancelRun.mockResolvedValue(cancelled);
    const { result } = renderHook(() => useGtmRuns());
    await flush();
    expect(result.current.data[0].state).toBe('running');

    await act(async () => {
      await result.current.cancel(running.id);
    });
    expect(api.cancelRun).toHaveBeenCalledWith(running.id);
    expect(result.current.data[0].state).toBe('cancelled');
    await flush();

    // A cancelled run is terminal: no more 3-second polls.
    const calls = api.listRuns.mock.calls.length;
    await flush(RUN_POLL_INTERVAL_MS * 3);
    expect(api.listRuns).toHaveBeenCalledTimes(calls);
    await flush(IDLE_POLL_INTERVAL_MS);
    expect(api.listRuns).toHaveBeenCalledTimes(calls + 1);
  });

  it('passes a failed cancel to the caller and keeps the run', async () => {
    const running = sampleRun({ state: 'running', result: null });
    api.listRuns.mockResolvedValue([running]);
    api.cancelRun.mockRejectedValue(new Error('Run is not running'));
    const { result } = renderHook(() => useGtmRuns());
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    await expect(result.current.cancel(running.id)).rejects.toThrow(
      'Run is not running'
    );
    expect(result.current.data[0].state).toBe('running');
  });

  it('keeps refreshing accounts slowly when no run is working', async () => {
    vi.useFakeTimers();
    api.listRuns.mockResolvedValue([sampleRun()]);
    renderHook(() => useGtmRuns());
    await flush();
    expect(api.listRuns).toHaveBeenCalledTimes(1);

    await flush(IDLE_POLL_INTERVAL_MS - 1);
    expect(api.listRuns).toHaveBeenCalledTimes(1);
    await flush(1);
    expect(api.listRuns).toHaveBeenCalledTimes(2);
    await flush(IDLE_POLL_INTERVAL_MS);
    expect(api.listRuns).toHaveBeenCalledTimes(3);
  });

  it('does not poll while the window is hidden, and refreshes when shown', async () => {
    vi.useFakeTimers();
    api.listRuns.mockResolvedValue([sampleRun()]);
    renderHook(() => useGtmRuns());
    await flush();
    setVisibility('hidden');
    await flush(IDLE_POLL_INTERVAL_MS * 3);
    expect(api.listRuns).toHaveBeenCalledTimes(1);

    setVisibility('visible');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await flush();
    expect(api.listRuns).toHaveBeenCalledTimes(2);
  });

  it('refreshes when the window regains focus', async () => {
    vi.useFakeTimers();
    api.listRuns.mockResolvedValue([sampleRun()]);
    renderHook(() => useGtmRuns());
    await flush();
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    await flush();
    expect(api.listRuns).toHaveBeenCalledTimes(2);
  });

  it('never starts a poll while the previous request is still open', async () => {
    vi.useFakeTimers();
    let release: (value: unknown) => void = () => undefined;
    api.listRuns
      .mockResolvedValueOnce([sampleRun({ state: 'running', result: null })])
      .mockImplementationOnce(
        () => new Promise((resolve) => (release = resolve))
      )
      .mockResolvedValue([sampleRun()]);
    renderHook(() => useGtmRuns());
    await flush();
    await flush(RUN_POLL_INTERVAL_MS);
    expect(api.listRuns).toHaveBeenCalledTimes(2);

    // The second request is still open: neither ticks nor focus add one.
    await flush(RUN_POLL_INTERVAL_MS * 3);
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(api.listRuns).toHaveBeenCalledTimes(2);

    await act(async () => {
      release([sampleRun({ state: 'running', result: null })]);
    });
    await flush(RUN_POLL_INTERVAL_MS);
    expect(api.listRuns).toHaveBeenCalledTimes(3);
  });

  it('stops polling once unmounted', async () => {
    vi.useFakeTimers();
    api.listRuns.mockResolvedValue([sampleRun()]);
    const { unmount } = renderHook(() => useGtmRuns());
    await flush();
    unmount();
    await flush(IDLE_POLL_INTERVAL_MS * 2);
    window.dispatchEvent(new Event('focus'));
    expect(api.listRuns).toHaveBeenCalledTimes(1);
  });

  it('shows a readable message for a raw error body', async () => {
    api.listRuns.mockRejectedValueOnce(
      Object.assign(new Error('{"detail": "run store is locked"}'), {
        status: 500,
      })
    );
    const { result } = renderHook(() => useGtmRuns());
    await waitFor(() =>
      expect(result.current.error?.message).toBe('run store is locked')
    );
  });

  it('starts a run with the configured model and the form inputs', async () => {
    api.listRuns.mockResolvedValue([]);
    api.startRun.mockResolvedValue(sampleRun());
    model.resolveModelSettings.mockResolvedValue({
      model_platform: 'ollama',
      model_type: 'llama',
      api_key: '',
      api_url: 'http://localhost:11434/v1',
    });
    const { result } = renderHook(() => useGtmRuns());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() =>
      result.current.research({
        playbookId: 'account-outreach',
        companyDomain: ' acme.example ',
        persona: 'Head of Ops',
        angle: '',
        contactName: 'Dana Lee',
        contactTitle: '',
        contactEmail: '',
        seniority: 'director',
      })
    );

    const body = api.startRun.mock.calls[0][0];
    expect(body.playbook_id).toBe('account-outreach');
    // The Brain stores the normalised domain, matching how the UI groups.
    expect(body.inputs).toEqual({
      company_domain: 'acme.example',
      persona: 'Head of Ops',
    });
    expect(body.contact.account_id).toBe('acme.example');
    expect(body.contact).toMatchObject({
      name: 'Dana Lee',
      seniority: 'director',
      title: null,
      email: null,
    });
    expect(body.model.model_platform).toBe('ollama');
    // No search provider is set on this device.
    expect(body).not.toHaveProperty('search');
  });

  it('starts a run with the search provider set on this device', async () => {
    api.listRuns.mockResolvedValue([]);
    api.startRun.mockResolvedValue(sampleRun());
    model.resolveModelSettings.mockResolvedValue({
      model_platform: 'ollama',
      model_type: 'llama',
      api_key: '',
      api_url: '',
    });
    search.resolveSearchSettings.mockResolvedValue({
      provider: 'searxng',
      url: 'http://localhost:8080',
    });
    const { result } = renderHook(() => useGtmRuns('space_a'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() =>
      result.current.research({
        playbookId: 'account-outreach',
        companyDomain: 'acme.example',
        persona: 'Head of Ops',
        angle: '',
        contactName: 'Dana Lee',
        contactTitle: '',
        contactEmail: '',
        seniority: 'director',
      })
    );
    expect(api.startRun.mock.calls[0][0].search).toEqual({
      provider: 'searxng',
      url: 'http://localhost:8080',
    });
  });

  it('scopes runs to the Space and starts research in it', async () => {
    api.listRuns.mockResolvedValue([]);
    api.startRun.mockResolvedValue(sampleRun());
    model.resolveModelSettings.mockResolvedValue({
      model_platform: 'ollama',
      model_type: 'llama',
      api_key: '',
      api_url: '',
    });
    const { result } = renderHook(() => useGtmRuns('space_a'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(api.listRuns).toHaveBeenCalledWith(200, {
      spaceId: 'space_a',
      includeNoSpace: false,
    });
    expect(api.listRuns).toHaveBeenCalledWith(200, {
      spaceId: null,
      noSpaceOnly: true,
    });

    await act(() =>
      result.current.research({
        playbookId: 'account-outreach',
        companyDomain: 'acme.example',
        persona: 'Head of Ops',
        angle: '',
        contactName: 'Dana Lee',
        contactTitle: '',
        contactEmail: '',
        seniority: 'vp',
      })
    );
    const body = api.startRun.mock.calls[0][0];
    // The Brain applies the Space's policy; the UI never sends one.
    expect(body.space_id).toBe('space_a');
    expect(body).not.toHaveProperty('send_policy');
  });

  it('starts research in No Space when there is no Space', async () => {
    api.listRuns.mockResolvedValue([]);
    api.startRun.mockResolvedValue(sampleRun());
    model.resolveModelSettings.mockResolvedValue({
      model_platform: 'ollama',
      model_type: 'llama',
      api_key: '',
      api_url: '',
    });
    const { result } = renderHook(() => useGtmRuns(null));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() =>
      result.current.research({
        playbookId: 'account-outreach',
        companyDomain: 'acme.example',
        persona: 'Head of Ops',
        angle: '',
        contactName: 'Dana Lee',
        contactTitle: '',
        contactEmail: '',
        seniority: 'director',
      })
    );
    const body = api.startRun.mock.calls[0][0];
    expect(body).not.toHaveProperty('space_id');
    expect(body).not.toHaveProperty('send_policy');
  });

  it('moves runs into the Space and reloads', async () => {
    api.listRuns.mockResolvedValue([]);
    api.moveRunsToSpace.mockResolvedValue({
      space_id: 'space_a',
      moved: 1,
      rechecked: 1,
    });
    const { result } = renderHook(() => useGtmRuns('space_a'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.moveToSpace(['run-1']));
    expect(api.moveRunsToSpace).toHaveBeenCalledWith('space_a', ['run-1']);
    expect(api.listRuns).toHaveBeenCalledTimes(4); // Space and No Space, twice
  });

  it('clears the previous Space runs when the Space changes', async () => {
    let releaseB: (value: unknown) => void = () => undefined;
    api.listRuns.mockImplementation(
      (_limit: number, scope: { spaceId: string | null }) => {
        if (scope.spaceId === 'space_b') {
          return new Promise((resolve) => (releaseB = resolve));
        }
        return Promise.resolve(
          scope.spaceId ? [sampleRun({ space_id: 'space_a' })] : []
        );
      }
    );
    const { result, rerender } = renderHook(
      ({ spaceId }) => useGtmRuns(spaceId),
      { initialProps: { spaceId: 'space_a' } }
    );
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    rerender({ spaceId: 'space_b' });
    await waitFor(() => expect(result.current.loading).toBe(true));
    expect(result.current.data).toEqual([]);
    await act(async () => releaseB([]));
    await waitFor(() => expect(result.current.loading).toBe(false));
  });

  it('sends a normalised domain, not what the user typed', async () => {
    api.listRuns.mockResolvedValue([]);
    api.startRun.mockResolvedValue(sampleRun());
    model.resolveModelSettings.mockResolvedValue({
      model_platform: 'ollama',
      model_type: 'llama',
      api_key: '',
      api_url: 'http://localhost:11434/v1',
    });
    const { result } = renderHook(() => useGtmRuns());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() =>
      result.current.research({
        playbookId: 'account-outreach',
        companyDomain: 'https://WWW.Example.com/about',
        persona: 'x',
        angle: '',
        contactName: 'y',
        contactTitle: '',
        contactEmail: '',
        seniority: 'vp',
      })
    );
    const body = api.startRun.mock.calls[0][0];
    expect(body.inputs.company_domain).toBe('example.com');
    expect(body.contact.account_id).toBe('example.com');
  });

  it('ignores a slow, older response that arrives after a newer one', async () => {
    let releaseOld: (value: unknown) => void = () => undefined;
    api.listRuns
      .mockImplementationOnce(
        () => new Promise((resolve) => (releaseOld = resolve))
      )
      .mockResolvedValueOnce([sampleRun({ domain: 'new.example' })]);
    const { result } = renderHook(() => useGtmRuns());
    await act(() => result.current.refresh());
    expect(result.current.data[0].id).toBe('run-new.example');

    await act(async () => {
      releaseOld([sampleRun({ domain: 'old.example' })]);
    });
    expect(result.current.data[0].id).toBe('run-new.example');
  });

  it('does not start a run without a model', async () => {
    api.listRuns.mockResolvedValue([]);
    model.resolveModelSettings.mockRejectedValue(new Error('none'));
    const { result } = renderHook(() => useGtmRuns());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await expect(
      result.current.research({
        playbookId: 'account-outreach',
        companyDomain: 'a.co',
        persona: 'x',
        angle: '',
        contactName: 'y',
        contactTitle: '',
        contactEmail: '',
        seniority: 'vp',
      })
    ).rejects.toThrow('none');
    expect(api.startRun).not.toHaveBeenCalled();
  });
});

describe('useGtmRuns imported accounts', () => {
  it("lists the Space's imported accounts with its runs, and every Space's without one", async () => {
    vi.useFakeTimers();
    api.listRuns.mockResolvedValue([]);
    api.listAccounts.mockResolvedValue([sampleImportedAccount()]);
    const space = renderHook(() => useGtmRuns('space_a'));
    await flush();
    expect(space.result.current.accounts).toHaveLength(1);
    expect(api.listAccounts).toHaveBeenCalledWith('space_a');
    space.unmount();

    renderHook(() => useGtmRuns(null));
    await flush();
    expect(api.listAccounts).toHaveBeenLastCalledWith(null);

    // Polled with the runs, at the same rate.
    const calls = api.listAccounts.mock.calls.length;
    await flush(IDLE_POLL_INTERVAL_MS);
    expect(api.listAccounts).toHaveBeenCalledTimes(calls + 1);
  });

  it('imports into the Space and refreshes', async () => {
    api.listRuns.mockResolvedValue([]);
    const result = { import_id: 'i1', added: 1, existing: 0, skipped: [] };
    api.importAccounts.mockResolvedValue(result);
    const { result: hook } = renderHook(() => useGtmRuns('space_a'));
    await waitFor(() => expect(hook.current.loading).toBe(false));
    api.listAccounts.mockResolvedValue([sampleImportedAccount()]);

    let imported: unknown;
    await act(async () => {
      imported = await hook.current.importAccounts('domain\ngamma.example');
    });
    expect(imported).toEqual(result);
    expect(api.importAccounts).toHaveBeenCalledWith(
      'space_a',
      'domain\ngamma.example'
    );
    expect(hook.current.accounts).toHaveLength(1);
  });

  it('refuses to import without a Space', async () => {
    api.listRuns.mockResolvedValue([]);
    const { result } = renderHook(() => useGtmRuns(null));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await expect(result.current.importAccounts('domain')).rejects.toThrow();
    expect(api.importAccounts).not.toHaveBeenCalled();
  });

  it('undoes an import and refreshes', async () => {
    api.listRuns.mockResolvedValue([]);
    api.listAccounts.mockResolvedValue([sampleImportedAccount()]);
    api.undoImport.mockResolvedValue({ removed: 1, kept: 0 });
    const { result } = renderHook(() => useGtmRuns('space_a'));
    await waitFor(() => expect(result.current.accounts).toHaveLength(1));
    api.listAccounts.mockResolvedValue([]);
    await act(() => result.current.undoImport('import-1'));
    expect(api.undoImport).toHaveBeenCalledWith('import-1');
    expect(result.current.accounts).toHaveLength(0);
  });

  it('drops a removed account at once, before the next poll answers', async () => {
    api.listRuns.mockResolvedValue([]);
    const account = sampleImportedAccount();
    api.listAccounts.mockResolvedValue([account]);
    api.removeAccount.mockResolvedValue(undefined);
    const { result } = renderHook(() => useGtmRuns('space_a'));
    await waitFor(() => expect(result.current.accounts).toHaveLength(1));
    // The refresh after removing hasn't answered yet.
    let answer: (value: unknown) => void = () => undefined;
    api.listAccounts.mockReturnValue(
      new Promise((resolve) => (answer = resolve))
    );
    await act(() => result.current.removeAccount(account.id));
    expect(api.removeAccount).toHaveBeenCalledWith(account.id);
    expect(result.current.accounts).toHaveLength(0);
    await act(async () => answer([]));
  });
});

describe('useGtmRuns shared poll', () => {
  type Scope = { spaceId?: string | null; noSpaceOnly?: boolean } | undefined;
  const scopeOf = (scope: Scope) =>
    !scope ? 'all' : scope.noSpaceOnly ? 'no-space' : `space:${scope.spaceId}`;
  const callScopes = (from = 0) =>
    api.listRuns.mock.calls.slice(from).map(([, scope]) => scopeOf(scope));

  it('runs one poll loop for the GTM page and the run notifier', async () => {
    vi.useFakeTimers();
    api.listRuns.mockResolvedValue([sampleRun()]);
    // The GTM page in a Space, and the notifier over every Space.
    const page = renderHook(() => useGtmRuns('space_a'));
    const notifier = renderHook(() => useGtmRuns(null));
    await flush();
    expect(page.result.current.loading).toBe(false);
    expect(notifier.result.current.loading).toBe(false);
    expect(vi.getTimerCount()).toBe(1);

    // Each tick fetches what both need, once.
    for (let tick = 0; tick < 3; tick += 1) {
      const before = api.listRuns.mock.calls.length;
      await flush(IDLE_POLL_INTERVAL_MS);
      expect(callScopes(before).sort()).toEqual([
        'all',
        'no-space',
        'space:space_a',
      ]);
    }
    expect(vi.getTimerCount()).toBe(1);

    // A focus refreshes both once, not once per reader.
    let before = api.listRuns.mock.calls.length;
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    await flush();
    expect(api.listRuns).toHaveBeenCalledTimes(before + 3);

    // Leaving the GTM page leaves only the notifier's request.
    page.unmount();
    before = api.listRuns.mock.calls.length;
    await flush(IDLE_POLL_INTERVAL_MS);
    expect(callScopes(before)).toEqual(['all']);
    expect(vi.getTimerCount()).toBe(1);

    notifier.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('shares one request when both read the same runs', async () => {
    vi.useFakeTimers();
    api.listRuns.mockResolvedValue([sampleRun()]);
    // The GTM page with no Space lists every run, as the notifier does.
    const page = renderHook(() => useGtmRuns(null));
    const notifier = renderHook(() => useGtmRuns(null));
    await flush();
    const before = api.listRuns.mock.calls.length;
    await flush(IDLE_POLL_INTERVAL_MS);
    expect(api.listRuns).toHaveBeenCalledTimes(before + 1);
    expect(page.result.current.data).toBe(notifier.result.current.data);
  });

  it('polls both fast while a run works in either list', async () => {
    vi.useFakeTimers();
    const running = sampleRun({ state: 'running', result: null });
    api.listRuns.mockImplementation(async (_limit: number, scope: Scope) =>
      scope ? [] : [running]
    );
    renderHook(() => useGtmRuns('space_a'));
    renderHook(() => useGtmRuns(null));
    await flush();
    const before = api.listRuns.mock.calls.length;
    await flush(RUN_POLL_INTERVAL_MS);
    expect(api.listRuns).toHaveBeenCalledTimes(before + 3);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('shows a cancelled run at once to every reader', async () => {
    vi.useFakeTimers();
    const running = sampleRun({
      state: 'running',
      result: null,
      space_id: 'space_a',
    });
    const cancelled = {
      ...running,
      state: 'cancelled' as const,
      error: 'Cancelled',
    };
    api.listRuns.mockImplementation(async (_limit: number, scope: Scope) =>
      scope?.noSpaceOnly ? [] : [running]
    );
    api.cancelRun.mockResolvedValue(cancelled);
    const page = renderHook(() => useGtmRuns('space_a'));
    const notifier = renderHook(() => useGtmRuns(null));
    await flush();
    api.listRuns.mockImplementation(async (_limit: number, scope: Scope) =>
      scope?.noSpaceOnly ? [] : [cancelled]
    );
    await act(async () => {
      await page.result.current.cancel(running.id);
    });
    expect(page.result.current.data[0].state).toBe('cancelled');
    expect(notifier.result.current.data[0].state).toBe('cancelled');
  });
});

describe('useReviewItems', () => {
  it('reloads after a decision', async () => {
    api.listReviewItems.mockResolvedValue([sampleReviewView()]);
    api.approveReviewItem.mockResolvedValue({});
    const { result } = renderHook(() => useReviewItems('pending'));
    await waitFor(() => expect(result.current.data).toHaveLength(1));

    api.listReviewItems.mockResolvedValue([]);
    await act(() => result.current.approve('item-1', 'Sam', 0));

    expect(api.approveReviewItem).toHaveBeenCalledWith('item-1', 'Sam', 0);
    expect(result.current.data).toHaveLength(0);
  });

  it('lists only the Space review items', async () => {
    api.listReviewItems.mockResolvedValue([]);
    renderHook(() => useReviewItems('pending', true, 'space_a'));
    await waitFor(() =>
      expect(api.listReviewItems).toHaveBeenCalledWith('pending', {
        spaceId: 'space_a',
        includeNoSpace: false,
      })
    );
  });

  it('refetches for the selected status', async () => {
    api.listReviewItems.mockResolvedValue([]);
    const { rerender } = renderHook(({ status }) => useReviewItems(status), {
      initialProps: { status: 'pending' as const } as {
        status: 'pending' | 'approved';
      },
    });
    const scope = { spaceId: null, includeNoSpace: false };
    await waitFor(() =>
      expect(api.listReviewItems).toHaveBeenCalledWith('pending', scope)
    );
    rerender({ status: 'approved' });
    await waitFor(() =>
      expect(api.listReviewItems).toHaveBeenCalledWith('approved', scope)
    );
  });

  it('ignores a slow response for the previous status after a switch', async () => {
    let releasePending: (value: unknown) => void = () => undefined;
    api.listReviewItems.mockImplementation((status: string) =>
      status === 'pending'
        ? new Promise((resolve) => (releasePending = resolve))
        : Promise.resolve([sampleReviewView(undefined, { status: 'approved' })])
    );
    const { result, rerender } = renderHook(
      ({ status }) => useReviewItems(status),
      {
        initialProps: { status: 'pending' } as {
          status: 'pending' | 'approved';
        },
      }
    );
    rerender({ status: 'approved' });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(result.current.data[0].item.status).toBe('approved');

    await act(async () => {
      releasePending([sampleReviewView()]);
    });
    expect(result.current.data[0].item.status).toBe('approved');
  });

  it('clears the previous status items while the new status loads', async () => {
    api.listReviewItems.mockResolvedValueOnce([sampleReviewView()]);
    const { result, rerender } = renderHook(
      ({ status }) => useReviewItems(status),
      {
        initialProps: { status: 'pending' } as {
          status: 'pending' | 'approved';
        },
      }
    );
    await waitFor(() => expect(result.current.data).toHaveLength(1));

    api.listReviewItems.mockImplementationOnce(() => new Promise(() => {}));
    rerender({ status: 'approved' });
    await waitFor(() => expect(result.current.loading).toBe(true));
    expect(result.current.data).toHaveLength(0);
  });

  it('does not fetch while disabled, then loads and polls once enabled', async () => {
    vi.useFakeTimers();
    api.listReviewItems.mockResolvedValue([]);
    const { rerender } = renderHook(
      ({ enabled }) => useReviewItems('pending', enabled),
      { initialProps: { enabled: false } }
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(REVIEW_POLL_INTERVAL_MS * 2);
    });
    expect(api.listReviewItems).not.toHaveBeenCalled();

    rerender({ enabled: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(api.listReviewItems).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(REVIEW_POLL_INTERVAL_MS);
    });
    expect(api.listReviewItems).toHaveBeenCalledTimes(2);
  });

  it('skips polls while the window is hidden and catches up when shown', async () => {
    vi.useFakeTimers();
    api.listReviewItems.mockResolvedValue([]);
    renderHook(() => useReviewItems('pending'));
    await flush();
    expect(api.listReviewItems).toHaveBeenCalledTimes(1);

    setVisibility('hidden');
    await flush(REVIEW_POLL_INTERVAL_MS * 3);
    expect(api.listReviewItems).toHaveBeenCalledTimes(1);

    setVisibility('visible');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(api.listReviewItems).toHaveBeenCalledTimes(2);
  });

  it('does not start a poll while a request is still open, and polls on focus', async () => {
    vi.useFakeTimers();
    let release: (value: unknown) => void = () => undefined;
    api.listReviewItems
      .mockImplementationOnce(
        () => new Promise((resolve) => (release = resolve))
      )
      .mockResolvedValue([]);
    renderHook(() => useReviewItems('pending'));
    await flush(REVIEW_POLL_INTERVAL_MS * 2);
    expect(api.listReviewItems).toHaveBeenCalledTimes(1);

    await act(async () => {
      release([]);
    });
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(api.listReviewItems).toHaveBeenCalledTimes(2);
  });
});

describe('usePlaybookRuns', () => {
  it("never shows the previous Space's runs while the new ones load", async () => {
    const spaceA = [sampleRun({ domain: 'a.example' })];
    let resolveB: (runs: ReturnType<typeof sampleRun>[]) => void = () => {};
    api.listRuns
      .mockResolvedValueOnce(spaceA)
      .mockReturnValueOnce(new Promise((resolve) => (resolveB = resolve)));
    const { result, rerender } = renderHook(
      ({ spaceId }) => usePlaybookRuns('competitive-battlecard', spaceId, 0),
      { initialProps: { spaceId: 'space-a' } }
    );
    await waitFor(() => expect(result.current.data).toEqual(spaceA));
    rerender({ spaceId: 'space-b' });
    expect(result.current.data).toEqual([]);
    expect(result.current.loading).toBe(true);
    const spaceB = [sampleRun({ domain: 'b.example' })];
    await act(async () => resolveB(spaceB));
    expect(result.current.data).toEqual(spaceB);
  });
});
