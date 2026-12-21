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
  listAccountRows: vi.fn(),
  pageReviewItems: vi.fn(),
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
  SEARCH_DEBOUNCE_MS,
  useAccountRows,
  useGtmRuns,
  useReviewPage,
} from './hooks';
import {
  sampleAccountRows,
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
    await act(() => result.current.moveToSpace({ domains: ['a.example'] }));
    expect(api.moveRunsToSpace).toHaveBeenCalledWith('space_a', {
      domains: ['a.example'],
    });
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

describe('useGtmRuns imports', () => {
  it('imports into the Space and reads the account rows again', async () => {
    api.listRuns.mockResolvedValue([]);
    api.listAccountRows.mockResolvedValue({
      rows: [],
      total: 0,
      next_after: null,
    });
    const result = { import_id: 'i1', added: 1, existing: 0, skipped: [] };
    api.importAccounts.mockResolvedValue(result);
    const runs = renderHook(() => useGtmRuns('space_a'));
    const rows = renderHook(() => useAccountRows('space_a'));
    await waitFor(() => expect(rows.result.current.loading).toBe(false));
    api.listAccountRows.mockResolvedValue({
      rows: sampleAccountRows([], [sampleImportedAccount()]),
      total: 1,
      next_after: null,
    });

    let imported: unknown;
    await act(async () => {
      imported = await runs.result.current.importAccounts(
        'domain\ngamma.example'
      );
    });
    expect(imported).toEqual(result);
    expect(api.importAccounts).toHaveBeenCalledWith(
      'space_a',
      'domain\ngamma.example'
    );
    expect(rows.result.current.items).toHaveLength(1);
  });

  it('refuses to import without a Space', async () => {
    api.listRuns.mockResolvedValue([]);
    const { result } = renderHook(() => useGtmRuns(null));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await expect(result.current.importAccounts('domain')).rejects.toThrow();
    expect(api.importAccounts).not.toHaveBeenCalled();
  });

  it('undoes an import and removes an account', async () => {
    api.listRuns.mockResolvedValue([]);
    api.undoImport.mockResolvedValue({ removed: 1, kept: 0 });
    api.removeAccount.mockResolvedValue(undefined);
    const { result } = renderHook(() => useGtmRuns('space_a'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.undoImport('import-1'));
    expect(api.undoImport).toHaveBeenCalledWith('import-1');
    await act(() => result.current.removeAccount('acc-1'));
    expect(api.removeAccount).toHaveBeenCalledWith('acc-1');
  });
});

describe('useAccountRows', () => {
  const page = (domains: string[], total: number, next: string | null) => ({
    rows: sampleAccountRows(
      domains.map((domain) => sampleRun({ domain, space_id: 'space_a' }))
    ),
    total,
    next_after: next,
  });

  it('reads 100 at a time, keeps rows loaded with Show more on refresh, and polls', async () => {
    vi.useFakeTimers();
    const first = Array.from({ length: 100 }, (_, i) => `a${i}.example`);
    const second = ['b0.example', 'b1.example'];
    api.listAccountRows.mockResolvedValueOnce(page(first, 102, 'c1'));
    const { result } = renderHook(() => useAccountRows('space_a'));
    await flush();
    expect(api.listAccountRows).toHaveBeenLastCalledWith('space_a', {
      noSpace: false,
      q: undefined,
      after: null,
      limit: 100,
    });
    expect(result.current.items).toHaveLength(100);
    expect(result.current.moreCount).toBe(2);

    api.listAccountRows.mockResolvedValueOnce(page(second, 102, null));
    await act(() => result.current.showMore());
    expect(api.listAccountRows).toHaveBeenLastCalledWith('space_a', {
      noSpace: false,
      q: undefined,
      after: 'c1',
      limit: 100,
    });
    expect(result.current.items).toHaveLength(102);
    expect(result.current.moreCount).toBe(0);

    // The idle poll reads again from the newest, as many rows as are shown.
    api.listAccountRows.mockResolvedValueOnce(
      page(['new.example', ...first, ...second], 103, null)
    );
    await flush(IDLE_POLL_INTERVAL_MS);
    expect(api.listAccountRows).toHaveBeenLastCalledWith('space_a', {
      noSpace: false,
      q: undefined,
      after: null,
      limit: 102,
    });
    expect(result.current.items).toHaveLength(103);
    expect(result.current.items[0].domain).toBe('new.example');
  });

  it('searches 250 ms after the last change and keeps the rows until the answer', async () => {
    vi.useFakeTimers();
    api.listAccountRows.mockResolvedValue(page(['acme.example'], 1, null));
    const { result, rerender } = renderHook(
      ({ query }) => useAccountRows('space_a', { query }),
      { initialProps: { query: '' } }
    );
    await flush();
    let answer: (value: unknown) => void = () => undefined;
    api.listAccountRows.mockReturnValueOnce(
      new Promise((resolve) => (answer = resolve))
    );
    rerender({ query: ' bet' });
    expect(result.current.searching).toBe(true);
    await flush(SEARCH_DEBOUNCE_MS - 1);
    expect(api.listAccountRows).toHaveBeenCalledTimes(1);
    await flush(1);
    expect(api.listAccountRows).toHaveBeenLastCalledWith('space_a', {
      noSpace: false,
      q: 'bet',
      after: null,
      limit: 100,
    });
    // Until the Brain answers, the earlier rows stay.
    expect(result.current.items[0].domain).toBe('acme.example');
    expect(result.current.searching).toBe(true);
    await act(async () => answer(page(['beta.example'], 1, null)));
    expect(result.current.items.map((row) => row.domain)).toEqual([
      'beta.example',
    ]);
    expect(result.current.query).toBe('bet');
    expect(result.current.searching).toBe(false);
  });

  it('reads every Space without a Space, and No Space when asked', async () => {
    api.listAccountRows.mockResolvedValue(page(['a.example'], 1, null));
    renderHook(() => useAccountRows(null));
    await waitFor(() =>
      expect(api.listAccountRows).toHaveBeenLastCalledWith(null, {
        noSpace: false,
        q: undefined,
        after: null,
        limit: 100,
      })
    );
    renderHook(() => useAccountRows(null, { noSpace: true }));
    await waitFor(() =>
      expect(api.listAccountRows).toHaveBeenLastCalledWith(null, {
        noSpace: true,
        q: undefined,
        after: null,
        limit: 100,
      })
    );
  });

  it("never shows another Space's rows, and reads nothing while disabled", async () => {
    api.listAccountRows.mockResolvedValueOnce(page(['a.example'], 1, null));
    const { result, rerender } = renderHook(
      ({ spaceId, enabled }) => useAccountRows(spaceId, { enabled }),
      { initialProps: { spaceId: 'space_a', enabled: true } }
    );
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    api.listAccountRows.mockReturnValueOnce(new Promise(() => {}));
    rerender({ spaceId: 'space_b', enabled: true });
    expect(result.current.items).toHaveLength(0);
    expect(result.current.loading).toBe(true);

    const calls = api.listAccountRows.mock.calls.length;
    rerender({ spaceId: 'space_b', enabled: false });
    expect(result.current.items).toHaveLength(0);
    expect(api.listAccountRows).toHaveBeenCalledTimes(calls);
  });

  it('keeps the rows shown when Show more fails, with the error', async () => {
    const full = Array.from({ length: 100 }, (_, i) => `a${i}.example`);
    api.listAccountRows.mockResolvedValueOnce(page(full, 150, 'c1'));
    const { result } = renderHook(() => useAccountRows('space_a'));
    await waitFor(() => expect(result.current.items).toHaveLength(100));
    api.listAccountRows.mockRejectedValueOnce(new Error('down'));
    await act(() => result.current.showMore());
    expect(result.current.items).toHaveLength(100);
    expect(result.current.error?.message).toBe('down');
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

describe('useReviewPage', () => {
  const page = (
    views: ReturnType<typeof sampleReviewView>[],
    total = views.length
  ) => ({
    items: views,
    total,
    next_after: null,
  });

  it('reads a status of the Space, counts every item, and reloads after a decision', async () => {
    api.pageReviewItems.mockResolvedValue(page([sampleReviewView()], 250));
    api.approveReviewItem.mockResolvedValue({});
    const { result } = renderHook(() => useReviewPage('pending', 'space_a'));
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(api.pageReviewItems).toHaveBeenCalledWith('space_a', 'pending', {
      after: null,
      limit: 100,
    });
    expect(result.current.total).toBe(250);

    api.pageReviewItems.mockResolvedValue(page([], 249));
    await act(() => result.current.approve('item-1', 'Sam', 0));
    expect(api.approveReviewItem).toHaveBeenCalledWith('item-1', 'Sam', 0);
    expect(result.current.items).toHaveLength(0);
    expect(result.current.total).toBe(249);
  });

  it('clears the previous status items while the new status loads', async () => {
    api.pageReviewItems.mockResolvedValueOnce(page([sampleReviewView()]));
    const { result, rerender } = renderHook(
      ({ status }) => useReviewPage(status, null),
      {
        initialProps: { status: 'pending' } as {
          status: 'pending' | 'approved';
        },
      }
    );
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    api.pageReviewItems.mockReturnValueOnce(new Promise(() => {}));
    rerender({ status: 'approved' });
    expect(result.current.loading).toBe(true);
    expect(result.current.items).toHaveLength(0);
  });

  it('does not fetch while disabled, then loads and polls once enabled', async () => {
    vi.useFakeTimers();
    api.pageReviewItems.mockResolvedValue(page([]));
    const { rerender } = renderHook(
      ({ enabled }) => useReviewPage('approved', null, enabled),
      { initialProps: { enabled: false } }
    );
    await flush(REVIEW_POLL_INTERVAL_MS * 2);
    expect(api.pageReviewItems).not.toHaveBeenCalled();

    rerender({ enabled: true });
    await flush();
    expect(api.pageReviewItems).toHaveBeenCalledTimes(1);
    await flush(REVIEW_POLL_INTERVAL_MS);
    expect(api.pageReviewItems).toHaveBeenCalledTimes(2);
  });

  it('skips polls while the window is hidden and catches up when shown', async () => {
    vi.useFakeTimers();
    api.pageReviewItems.mockResolvedValue(page([]));
    renderHook(() => useReviewPage('pending', null));
    await flush();
    expect(api.pageReviewItems).toHaveBeenCalledTimes(1);

    setVisibility('hidden');
    await flush(REVIEW_POLL_INTERVAL_MS * 3);
    expect(api.pageReviewItems).toHaveBeenCalledTimes(1);

    setVisibility('visible');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(api.pageReviewItems).toHaveBeenCalledTimes(2);
  });
});
