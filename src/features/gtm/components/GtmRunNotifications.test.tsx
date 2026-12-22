// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useSpaceStore } from '@/store/spaceStore';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleDigestRun, sampleRun } from '../mocks/fixtures';
import type { RunRecord } from '../types';

const platform = vi.hoisted(() => ({ desktop: true }));
vi.mock('@/client/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/client/platform')>()),
  isDesktop: () => platform.desktop,
}));

interface RunsState {
  data: RunRecord[];
  loading: boolean;
  error: Error | null;
}
const runs = vi.hoisted(() => ({
  state: { data: [], loading: true, error: null } as RunsState,
  scopes: [] as (string | null)[],
}));
vi.mock('../hooks', () => ({
  useGtmRuns: (spaceId: string | null) => {
    runs.scopes.push(spaceId);
    return runs.state;
  },
}));

const toasts = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  message: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: toasts }));

vi.mock('@/lib/workspaceConfigurationNavigationGuard', () => ({
  runAfterWorkspaceConfigurationSave: async (action: () => void) => {
    action();
    return true;
  },
}));

import GtmRunNotifications, {
  RUN_NOTICE_DURATION_MS,
} from './GtmRunNotifications';

function Where() {
  const location = useLocation();
  return (
    <output data-testid="where" data-from={location.state?.from ?? ''}>
      {`${location.pathname}${location.search}`}
    </output>
  );
}

function setRuns(next: Partial<RunsState>) {
  runs.state = { ...runs.state, ...next };
}

function renderNotifier(entry = '/') {
  const view = render(
    <MemoryRouter initialEntries={[entry]}>
      <GtmRunNotifications />
      <Where />
    </MemoryRouter>
  );
  const rerender = () =>
    view.rerender(
      <MemoryRouter initialEntries={[entry]}>
        <GtmRunNotifications />
        <Where />
      </MemoryRouter>
    );
  return { rerender };
}

const runningRun = (id: string, spaceId: string | null = 'space-b') =>
  sampleRun({
    id,
    space_id: spaceId,
    state: 'running',
    result: null,
    created_at: '2026-01-01T00:00:00Z',
  });

describe('GtmRunNotifications', () => {
  const initialSpaces = useSpaceStore.getState();

  beforeEach(() => {
    vi.clearAllMocks();
    platform.desktop = true;
    runs.state = { data: [], loading: true, error: null };
    runs.scopes = [];
    useSpaceStore.setState({
      activeSpaceId: 'space-a',
      spaces: {
        'space-b': {
          id: 'space-b',
          name: 'Beta',
          sourceType: 'folder',
          rootPath: '/work/beta',
          status: 'active',
          schemaVersion: 1,
          createdAt: 0,
          updatedAt: 0,
        },
      },
    });
  });

  afterEach(() => useSpaceStore.setState(initialSpaces, true));

  it('polls every Space and stays quiet for runs finished before the app loaded', () => {
    const { rerender } = renderNotifier();
    expect(runs.scopes.every((scope) => scope === null)).toBe(true);
    setRuns({
      loading: false,
      data: [
        { ...sampleRun({ id: 'old' }), created_at: '2026-01-01T00:00:00Z' },
      ],
    });
    rerender();
    setRuns({ data: [...runs.state.data] });
    rerender();
    expect(toasts.success).not.toHaveBeenCalled();
    expect(toasts.error).not.toHaveBeenCalled();
    expect(toasts.message).not.toHaveBeenCalled();
  });

  it('shows a draft once when a run finishes, and opens Review in its Space', () => {
    const { rerender } = renderNotifier();
    setRuns({ loading: false, data: [runningRun('r1')] });
    rerender();
    const done = { ...sampleRun({ id: 'r1', space_id: 'space-b' }) };
    setRuns({ data: [done] });
    rerender();
    setRuns({ data: [{ ...done }] });
    rerender();

    expect(toasts.success).toHaveBeenCalledTimes(1);
    const [title, options] = toasts.success.mock.calls[0];
    expect(title).toBe('Draft ready for review: acme.example');
    expect(options).toMatchObject({
      id: 'gtm-run-r1',
      duration: RUN_NOTICE_DURATION_MS,
      action: { label: 'Open Review' },
    });

    act(() => options.action.onClick());
    expect(useSpaceStore.getState().activeSpaceId).toBe('space-b');
    const where = screen.getByTestId('where');
    expect(where).toHaveTextContent('/gtm?view=review');
    // Back from GTM returns where the notice was opened.
    expect(where.dataset.from).toBe('/');
  });

  it('shows a failure with its reason and a cancellation, each opening the account', () => {
    const { rerender } = renderNotifier('/gtm?view=home');
    setRuns({
      loading: false,
      data: [runningRun('r1', null), runningRun('r2', null)],
    });
    rerender();
    setRuns({
      data: [
        { ...runningRun('r1', null), state: 'failed', error: 'Model offline' },
        { ...runningRun('r2', null), state: 'cancelled' },
      ],
    });
    rerender();

    expect(toasts.error).toHaveBeenCalledTimes(1);
    const [failedTitle, failed] = toasts.error.mock.calls[0];
    expect(failedTitle).toBe('Research failed: acme.example');
    expect(failed).toMatchObject({
      description: 'Model offline',
      action: { label: 'Open account' },
    });
    expect(toasts.message).toHaveBeenCalledWith(
      'Research cancelled: acme.example',
      expect.objectContaining({ id: 'gtm-run-r2' })
    );

    act(() => failed.action.onClick());
    expect(useSpaceStore.getState().activeSpaceId).toBe('space-a');
    expect(screen.getByTestId('where')).toHaveTextContent(
      '/gtm?view=accounts&account=acme.example'
    );
  });

  it('names a digest by its export, not as research', () => {
    const { rerender } = renderNotifier();
    const running = sampleDigestRun({
      id: 'd1',
      state: 'running',
      result: null,
      created_at: '2026-01-01T00:00:00Z',
    });
    const cancelled = sampleDigestRun({
      id: 'd2',
      state: 'running',
      result: null,
      created_at: '2026-01-01T00:00:00Z',
    });
    setRuns({ loading: false, data: [running, cancelled] });
    rerender();
    setRuns({
      data: [
        { ...running, state: 'failed', error: 'Model offline' },
        { ...cancelled, state: 'cancelled' },
      ],
    });
    rerender();
    expect(toasts.error.mock.calls[0][0]).toBe('Digest failed: week-2.csv');
    expect(toasts.message.mock.calls[0][0]).toBe(
      'Digest cancelled: week-2.csv'
    );
  });

  it('names the schedule that started a run on a second line', () => {
    const { rerender } = renderNotifier();
    const ready = sampleDigestRun({
      id: 'd1',
      state: 'running',
      result: null,
      created_at: '2026-01-01T00:00:00Z',
      schedule_name: 'Monday digest',
    });
    const failed = { ...ready, id: 'd2' };
    setRuns({ loading: false, data: [ready, failed] });
    rerender();
    setRuns({
      data: [
        sampleDigestRun({ id: 'd1', schedule_name: 'Monday digest' }),
        { ...failed, state: 'failed', error: 'Model offline' },
      ],
    });
    rerender();

    expect(toasts.success.mock.calls[0][1].description).toBe(
      'Started by the schedule Monday digest.'
    );
    render(<>{toasts.error.mock.calls[0][1].description}</>);
    expect(screen.getByText('Model offline')).toBeInTheDocument();
    expect(
      screen.getByText('Started by the schedule Monday digest.')
    ).toBeInTheDocument();
  });

  it('says an MCP agent started a run on its second line', () => {
    const { rerender } = renderNotifier();
    const run = sampleDigestRun({
      id: 'd1',
      state: 'running',
      result: null,
      created_at: '2026-01-01T00:00:00Z',
      started_by_agent: true,
    });
    setRuns({ loading: false, data: [run] });
    rerender();
    setRuns({
      data: [sampleDigestRun({ id: 'd1', started_by_agent: true })],
    });
    rerender();

    expect(toasts.success.mock.calls[0][1].description).toBe(
      'Started by an MCP agent.'
    );
  });

  it('treats a failed poll as no change', () => {
    const { rerender } = renderNotifier();
    setRuns({ loading: false, data: [runningRun('r1')] });
    rerender();
    setRuns({ error: new Error('Brain is unreachable') });
    rerender();
    setRuns({ error: null, data: [runningRun('r1')] });
    rerender();
    expect(toasts.success).not.toHaveBeenCalled();
    expect(toasts.error).not.toHaveBeenCalled();
  });

  it('does nothing in the web build, which has no GTM', () => {
    platform.desktop = false;
    renderNotifier();
    expect(runs.scopes).toEqual([]);
  });
});
