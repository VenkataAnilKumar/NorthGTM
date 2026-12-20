// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

// Load the HTTP client first, as the app does at boot, so the auth store
// and i18n settle their import cycle in the same order.
import '@/api/http';

import {
  GlobalSearchButton,
  GlobalSearchHost,
} from '@/components/GlobalSearch';
import {
  registerGlobalSearchSource,
  useGlobalSearchStore,
  type GlobalSearchSourceProps,
} from '@/components/GlobalSearch/globalSearchStore';
import { useProjectRuntimeStore } from '@/store/projectRuntimeStore';
import { useSpaceStore, type Space } from '@/store/spaceStore';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, type ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  executeAppCommand: vi.fn(),
  openSpaceView: vi.fn(),
  switchToSpace: vi.fn(),
  openSessionInShell: vi.fn(),
  invoke: vi.fn(),
}));

vi.mock('@/host', async (importOriginal) => {
  const host = {
    ipcRenderer: { invoke: mocks.invoke, on: vi.fn(), off: vi.fn() },
  };
  return {
    ...(await importOriginal<typeof import('@/host')>()),
    useHost: () => host,
  };
});

vi.mock('@/components/Home', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/Home/hooks/useHomeHubProjects', () => ({
  useHomeHubProjects: () => ({
    projects: [
      {
        project_id: 'session-1',
        latest_task_date: '2026-11-01T10:00:00',
        tasks: [{ task_id: 'task-1', question: 'Draft the launch plan' }],
      },
    ],
  }),
}));
vi.mock('@/components/Home/hooks/useHomeHubTriggers', () => ({
  useHomeHubTriggers: () => ({
    triggers: [
      { id: 7, name: 'Morning digest', space_id: 'space-ops' },
      {
        id: 8,
        name: 'Weekly pipeline digest',
        space_id: 'space-ops',
        config: { gtm: { kind: 'hubspot_digest' } },
      },
    ],
  }),
}));
vi.mock('@/components/Layout/AppCommandProvider', () => ({
  useAppCommand: () => mocks.executeAppCommand,
}));
vi.mock('@/hooks/useSpaceSwitch', () => ({
  useSpaceSwitch: () => ({
    openSpaceView: mocks.openSpaceView,
    switchToSpace: mocks.switchToSpace,
  }),
}));
vi.mock('@/service/orchestration/sessionOpen', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/service/orchestration/sessionOpen')
  >()),
  openSessionInShell: mocks.openSessionInShell,
}));
vi.mock('@/lib/workspaceConfigurationNavigationGuard', () => ({
  runAfterWorkspaceConfigurationSave: async (
    action: () => void | Promise<void>
  ) => {
    await action();
    return true;
  },
}));

const space = (id: string, name: string): Space => ({
  id,
  name,
  sourceType: 'folder',
  rootPath: `/work/${id}`,
  status: 'active',
  schemaVersion: 1,
  createdAt: 0,
  updatedAt: 1,
});

function Location() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {location.pathname + location.search}
    </output>
  );
}

let sourceQuery = '';

/** Answers like a source that matches the query itself: always these rows. */
function GtmRows({ query, onItems }: GlobalSearchSourceProps) {
  useEffect(() => {
    sourceQuery = query;
  }, [query]);
  useEffect(() => {
    onItems([
      {
        id: 'gtm-account:acme.example',
        type: 'accounts',
        title: 'acme.example',
        time: 3,
        path: '/gtm?view=accounts&account=acme.example',
      },
      {
        id: 'gtm-draft:item-1',
        type: 'drafts',
        title: 'Faster dispatch at Acme',
        detail: 'acme.example',
        keywords: 'Worth a short chat?',
        time: 2,
        path: '/gtm?view=review',
      },
      // A row of a type the source does not declare is left out.
      { id: 'stray', type: 'spaces', title: 'Stray Space', time: 1 },
    ]);
  }, [onItems]);
  return null;
}

function renderSearch() {
  return render(
    <MemoryRouter>
      <GlobalSearchButton />
      <GlobalSearchHost />
      <Location />
    </MemoryRouter>
  );
}

describe('global search', () => {
  beforeAll(() => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.switchToSpace.mockResolvedValue(true);
    mocks.openSessionInShell.mockResolvedValue(undefined);
    mocks.invoke.mockResolvedValue([]);
    useGlobalSearchStore.setState({ open: false });
    useProjectRuntimeStore.setState({ activeProjectId: null });
    useSpaceStore.setState({
      activeSpaceId: 'space-research',
      spaces: {
        'space-research': space('space-research', 'Research'),
        'space-ops': space('space-ops', 'Ops'),
      },
      projectsBySpaceId: {
        'space-research': {
          'session-1': {
            id: 'session-1',
            spaceId: 'space-research',
            name: 'Launch notes',
            status: 'active',
            createdAt: 1,
            updatedAt: 2,
            metadata: { historyId: 'history-1' },
          },
        },
        'space-ops': {},
      },
      projectIdIndex: { 'session-1': 'space-research' },
    });
  });

  it('is a transparent button as wide as its content, opening the dialog as ⌘K does', async () => {
    const user = userEvent.setup();
    renderSearch();

    const button = document.querySelector(
      '[data-global-search-button]'
    ) as HTMLElement;
    expect(button).toHaveClass('w-fit', 'bg-transparent');
    await user.click(button);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    act(() => useGlobalSearchStore.setState({ open: false }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('ignores ⌘K and closes while the install screen covers the app', async () => {
    const { rerender } = render(
      <MemoryRouter>
        <GlobalSearchHost enabled={false} />
      </MemoryRouter>
    );

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(useGlobalSearchStore.getState().open).toBe(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // The search button, reached with Tab, doesn't leave it open for later.
    act(() => useGlobalSearchStore.setState({ open: true }));
    expect(useGlobalSearchStore.getState().open).toBe(false);

    rerender(
      <MemoryRouter>
        <GlobalSearchHost />
      </MemoryRouter>
    );
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <GlobalSearchHost enabled={false} />
      </MemoryRouter>
    );
    expect(useGlobalSearchStore.getState().open).toBe(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it("does not show the last Session's files while the next ones load", async () => {
    const user = userEvent.setup();
    mocks.invoke.mockResolvedValueOnce([{ name: 'plan.md', path: '/s1/plan' }]);
    act(() => {
      useProjectRuntimeStore.setState({ activeProjectId: 'session-1' });
      useGlobalSearchStore.setState({ open: true });
    });
    renderSearch();
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Files' }));
    expect(await within(dialog).findByText('plan.md')).toBeInTheDocument();

    mocks.invoke.mockReturnValueOnce(new Promise(() => undefined));
    act(() =>
      useProjectRuntimeStore.setState({ activeProjectId: 'session-2' })
    );

    expect(within(dialog).queryByText('plan.md')).toBeNull();
  });

  it('has every type, Recents and New session', async () => {
    act(() => useGlobalSearchStore.setState({ open: true }));
    renderSearch();
    const dialog = await screen.findByRole('dialog');

    expect(
      within(within(dialog).getByRole('group', { name: 'Search' }))
        .getAllByRole('button')
        .map((button) => button.textContent)
    ).toEqual([
      'All',
      'Spaces',
      'Sessions',
      'Tasks',
      'Files',
      'Automations',
      'Dispatch',
    ]);
    expect(within(dialog).getByText('Recents')).toBeInTheDocument();
    expect(within(dialog).getByText('Launch notes')).toBeInTheDocument();
    expect(within(dialog).getByText('New session')).toBeInTheDocument();
  });

  it('filters by type and query, and changes type with the arrow keys', async () => {
    const user = userEvent.setup();
    act(() => useGlobalSearchStore.setState({ open: true }));
    renderSearch();
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: 'Tasks' }));
    expect(within(dialog).getByText('Draft the launch plan')).toBeVisible();
    expect(within(dialog).queryByText('Launch notes')).toBeNull();

    const input = within(dialog).getByRole('combobox');
    await user.click(input);
    await user.keyboard('{ArrowRight}');
    expect(
      within(dialog).getByRole('button', { name: 'Files' })
    ).toHaveAttribute('aria-pressed', 'true');

    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}');
    await user.type(input, 'digest');
    expect(within(dialog).getByText('Morning digest')).toBeVisible();
  });

  it('opens a Session in its Space, and a Space in its view', async () => {
    const user = userEvent.setup();
    act(() => useGlobalSearchStore.setState({ open: true }));
    renderSearch();
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByText('Launch notes'));
    await vi.waitFor(() =>
      expect(mocks.openSessionInShell).toHaveBeenCalledWith('session-1')
    );
    expect(useGlobalSearchStore.getState().open).toBe(false);

    act(() => useGlobalSearchStore.setState({ open: true }));
    const reopened = await screen.findByRole('dialog');
    await user.click(within(reopened).getByRole('button', { name: 'Spaces' }));
    await user.click(within(reopened).getByText('Ops'));
    expect(mocks.openSpaceView).toHaveBeenCalledWith('space-ops');
  });

  it('opens a GTM schedule on its GTM page, in its Space', async () => {
    const user = userEvent.setup();
    act(() => useGlobalSearchStore.setState({ open: true }));
    renderSearch();
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Automations' })
    );
    await user.click(within(dialog).getByText('Weekly pipeline digest'));
    await vi.waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/gtm?view=deals'
      )
    );
    expect(mocks.switchToSpace).toHaveBeenCalledWith('space-ops', {
      project: null,
      tab: null,
    });
    expect(useGlobalSearchStore.getState().open).toBe(false);
  });

  describe('with a source such as GTM', () => {
    let available = true;
    // The returned removal runs after each test.
    beforeEach(() => {
      available = true;
      return registerGlobalSearchSource({
        id: 'gtm-test',
        types: ['accounts', 'claims', 'drafts'],
        available: () => available,
        searchesItself: true,
        Loader: GtmRows,
      });
    });

    it('adds its types after All and finds its rows', async () => {
      const user = userEvent.setup();
      act(() => useGlobalSearchStore.setState({ open: true }));
      renderSearch();
      const dialog = await screen.findByRole('dialog');
      expect(
        within(within(dialog).getByRole('group', { name: 'Search' }))
          .getAllByRole('button')
          .map((button) => button.textContent)
      ).toEqual([
        'All',
        'Accounts',
        'Claims',
        'Drafts',
        'Spaces',
        'Sessions',
        'Tasks',
        'Files',
        'Automations',
        'Dispatch',
      ]);

      await user.type(within(dialog).getByRole('combobox'), 'short chat');
      expect(sourceQuery).toBe('short chat');
      expect(within(dialog).getByText('Faster dispatch at Acme')).toBeVisible();
      // The source matched these rows; search doesn't filter them again.
      expect(
        within(dialog)
          .getAllByRole('option')
          .some((option) => option.textContent?.startsWith('acme.example'))
      ).toBe(true);
      expect(within(dialog).queryByText('Stray Space')).toBeNull();

      await user.click(within(dialog).getByText('Faster dispatch at Acme'));
      await vi.waitFor(() =>
        expect(screen.getByTestId('location')).toHaveTextContent(
          '/gtm?view=review'
        )
      );
      expect(useGlobalSearchStore.getState().open).toBe(false);
    });

    it('opens an account page from an account row', async () => {
      const user = userEvent.setup();
      act(() => useGlobalSearchStore.setState({ open: true }));
      renderSearch();
      const dialog = await screen.findByRole('dialog');
      await user.click(
        within(dialog).getByRole('button', { name: 'Accounts' })
      );
      await user.click(await within(dialog).findByText('acme.example'));
      await vi.waitFor(() =>
        expect(screen.getByTestId('location')).toHaveTextContent(
          '/gtm?view=accounts&account=acme.example'
        )
      );
      expect(mocks.switchToSpace).not.toHaveBeenCalled();
    });

    it('shows none of it where the source is not available', async () => {
      available = false;
      act(() => useGlobalSearchStore.setState({ open: true }));
      renderSearch();
      const dialog = await screen.findByRole('dialog');
      expect(
        within(dialog).queryByRole('button', { name: 'Accounts' })
      ).toBeNull();
      await userEvent
        .setup()
        .type(within(dialog).getByRole('combobox'), 'acme');
      expect(within(dialog).queryByText('acme.example')).toBeNull();
    });
  });
});
