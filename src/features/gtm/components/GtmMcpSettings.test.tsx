// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { McpCall, McpSettings } from '../types';

const http = vi.hoisted(() => ({
  fetchGet: vi.fn(),
  fetchPut: vi.fn(),
  fetchPost: vi.fn(),
}));
vi.mock('@/api/http', () => http);

vi.mock('../spaceSecrets', () => ({
  accountScopeDigest: async () => 'digest-1',
}));

const spaces = vi.hoisted(() => ({
  list: [] as { id: string; name: string }[],
  loaded: true,
}));
vi.mock('./GtmSpaceSwitcher', () => ({
  useGtmSpaces: () => spaces.list,
  useGtmSpacesLoaded: () => spaces.loaded,
}));

const nav = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock('../openInSpace', () => ({ useOpenInSpace: () => nav.open }));

import GtmMcpSettings from './GtmMcpSettings';

const DIGEST = { account_scope_digest: 'digest-1' };

function settings(overrides: Partial<McpSettings> = {}): McpSettings {
  return {
    enabled: false,
    port: 5100,
    daily_limit: 20,
    space_ids: [],
    token: null,
    used_today: 3,
    status: 'off',
    ...overrides,
  };
}

function call(overrides: Partial<McpCall> = {}): McpCall {
  return {
    id: 'call-1',
    at: '2026-12-22T10:00:00Z',
    tool: 'list_accounts',
    space_id: 'space_a',
    result: 'ok',
    reason: null,
    run_id: null,
    campaign_run_id: null,
    campaign_id: null,
    ...overrides,
  };
}

/** A Brain error with its detail, as the HTTP client throws it. */
function brainError(detail: string, status = 500) {
  return Object.assign(new Error(detail), {
    status,
    response: { status, data: { detail } },
  });
}

let saved: McpSettings;
let calls: McpCall[];

beforeEach(() => {
  vi.clearAllMocks();
  spaces.list = [
    { id: 'space_a', name: 'Fintech EU' },
    { id: 'space_b', name: 'Logistics US' },
  ];
  spaces.loaded = true;
  saved = settings();
  calls = [];
  http.fetchGet.mockImplementation(async (path: string) => {
    if (path === '/gtm/mcp') return saved;
    if (path === '/gtm/mcp/calls') return { calls, next_after: null };
    throw new Error(`unexpected GET ${path}`);
  });
  http.fetchPut.mockImplementation(async (path: string, body: never) => {
    if (path === '/gtm/mcp') {
      const { enabled, port, daily_limit } = body as McpSettings;
      saved = { ...saved, enabled, port, daily_limit };
      return saved;
    }
    if (path === '/gtm/mcp/spaces') {
      saved = { ...saved, space_ids: (body as McpSettings).space_ids };
      return saved;
    }
    throw new Error(`unexpected PUT ${path}`);
  });
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

afterEach(() => {
  vi.useRealTimers();
});

const turnOn = () =>
  screen.findByRole('switch', { name: 'Turn on MCP server' });

describe('Settings > MCP server', () => {
  it('shows a skeleton until the settings load, then every section', async () => {
    render(<GtmMcpSettings />);
    expect(
      screen.getByRole('status', { name: 'Loading MCP settings' })
    ).toBeInTheDocument();
    expect(await turnOn()).not.toBeChecked();
    for (const title of [
      'MCP server',
      'Token',
      'Spaces agents can use',
      'Daily limit',
      'Calls',
    ]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
    expect(http.fetchGet).toHaveBeenCalledWith('/gtm/mcp', DIGEST);
  });

  it('says why the settings could not load, and loads them again on Retry', async () => {
    const user = userEvent.setup();
    http.fetchGet.mockRejectedValueOnce(brainError('Brain is unreachable'));
    render(<GtmMcpSettings />);
    expect(
      await screen.findByText(
        "Couldn't load MCP settings: Brain is unreachable"
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await turnOn()).toBeInTheDocument();
  });

  it('turns the server on, shows its address and tells the runtime sender', async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    window.addEventListener('northgtm:gtm-mcp-settings-changed', changed);
    render(<GtmMcpSettings />);
    expect(screen.queryByText('Address')).toBeNull();
    await user.click(await turnOn());

    expect(http.fetchPut).toHaveBeenCalledWith('/gtm/mcp', {
      ...DIGEST,
      enabled: true,
      port: 5100,
      daily_limit: 20,
    });
    expect(await screen.findByText('http://127.0.0.1:5100/mcp')).toBeVisible();
    expect(screen.getByText('Starting.')).toBeInTheDocument();
    expect(changed).toHaveBeenCalledTimes(1);
    window.removeEventListener('northgtm:gtm-mcp-settings-changed', changed);
  });

  it('turns the server off and hides its rows, keeping the port', async () => {
    const user = userEvent.setup();
    saved = settings({ enabled: true, status: 'running' });
    render(<GtmMcpSettings />);
    expect(await screen.findByText('Agents can connect.')).toBeInTheDocument();
    await user.click(await turnOn());
    expect(http.fetchPut).toHaveBeenCalledWith('/gtm/mcp', {
      ...DIGEST,
      enabled: false,
      port: 5100,
      daily_limit: 20,
    });
    await waitFor(() => expect(screen.queryByText('Address')).toBeNull());
  });

  it('copies the address and says Copied', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    saved = settings({ enabled: true, status: 'running' });
    render(<GtmMcpSettings />);
    await user.click(await screen.findByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith('http://127.0.0.1:5100/mcp');
    expect(
      await screen.findByRole('button', { name: 'Copied' })
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('status')
        .some((node) => node.textContent === 'Copied')
    ).toBe(true);
  });

  it('checks the port and saves a new one', async () => {
    const user = userEvent.setup();
    saved = settings({ enabled: true, status: 'running' });
    render(<GtmMcpSettings />);
    const port = await screen.findByRole('spinbutton', { name: 'Port' });
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();

    await user.clear(port);
    await user.type(port, '80');
    expect(
      screen.getByText('Enter a port from 1024 to 65535.')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    await user.clear(port);
    await user.type(port, '5200');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(http.fetchPut).toHaveBeenCalledWith('/gtm/mcp', {
      ...DIGEST,
      enabled: true,
      port: 5200,
      daily_limit: 20,
    });
    expect(await screen.findByText('http://127.0.0.1:5200/mcp')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('says when the port is in use by another program', async () => {
    saved = settings({ enabled: true, status: 'port_in_use' });
    render(<GtmMcpSettings />);
    expect(
      await screen.findByText(
        'Port 5100 is in use by another program. Choose another port.'
      )
    ).toBeInTheDocument();
  });

  it('shows a new token once, then only its last 4 characters', async () => {
    const user = userEvent.setup();
    http.fetchPost.mockResolvedValue({
      token: 'tok_secret_value_abcd',
      last4: 'abcd',
      created_at: '2026-12-22T10:00:00Z',
    });
    const { unmount } = render(<GtmMcpSettings />);
    expect(await screen.findByText('No token yet.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create token' }));

    expect(http.fetchPost).toHaveBeenCalledWith('/gtm/mcp/token', DIGEST);
    expect(await screen.findByText('tok_secret_value_abcd')).toBeVisible();
    expect(
      screen.getByText("Copy it now. NorthGTM won't show it again.")
    ).toBeInTheDocument();
    // Create token is replaced, so focus moves to the new token's Copy.
    expect(
      screen.getByRole('button', {
        name: 'Copy',
        description: 'tok_secret_value_abcd',
      })
    ).toHaveFocus();
    expect(
      screen.getByText(/^Token ending in abcd, created /)
    ).toBeInTheDocument();
    unmount();

    saved = settings({
      token: { last4: 'abcd', created_at: '2026-12-22T10:00:00Z' },
    });
    render(<GtmMcpSettings />);
    expect(
      await screen.findByText(/^Token ending in abcd, created /)
    ).toBeInTheDocument();
    expect(screen.queryByText('tok_secret_value_abcd')).toBeNull();
  });

  it('replaces the token only after New token is confirmed', async () => {
    const user = userEvent.setup();
    saved = settings({
      token: { last4: 'abcd', created_at: '2026-12-22T10:00:00Z' },
    });
    http.fetchPost.mockResolvedValue({
      token: 'tok_new_value_wxyz',
      last4: 'wxyz',
      created_at: '2026-12-22T11:00:00Z',
    });
    render(<GtmMcpSettings />);
    await user.click(await screen.findByRole('button', { name: 'New token' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Replace the token?')).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        "Agents using the old token can't connect until you give them the new one."
      )
    ).toBeInTheDocument();
    expect(http.fetchPost).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole('button', { name: 'Replace token' })
    );
    expect(http.fetchPost).toHaveBeenCalledWith('/gtm/mcp/token', DIGEST);
    expect(await screen.findByText('tok_new_value_wxyz')).toBeVisible();
    expect(
      screen.getByText(/^Token ending in wxyz, created /)
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('saves each tick at once, and unticks again when the save fails', async () => {
    const user = userEvent.setup();
    render(<GtmMcpSettings />);
    expect(
      await screen.findByText("No Space ticked. Agents can't see any records.")
    ).toBeInTheDocument();
    const names = screen
      .getAllByRole('checkbox')
      .map((box) => box.getAttribute('id'));
    expect(names).toHaveLength(2);

    await user.click(screen.getByRole('checkbox', { name: 'Fintech EU' }));
    await waitFor(() =>
      expect(http.fetchPut).toHaveBeenCalledWith('/gtm/mcp/spaces', {
        ...DIGEST,
        space_ids: ['space_a'],
      })
    );
    expect(screen.getByRole('checkbox', { name: 'Fintech EU' })).toBeChecked();
    expect(
      screen.queryByText("No Space ticked. Agents can't see any records.")
    ).toBeNull();

    http.fetchPut.mockRejectedValueOnce(brainError('Disk full'));
    await user.click(screen.getByRole('checkbox', { name: 'Logistics US' }));
    expect(
      await screen.findByText("Couldn't save: Disk full")
    ).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: 'Logistics US' })
    ).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Fintech EU' })).toBeChecked();
  });

  it("drops ticks of Spaces that aren't active when it saves", async () => {
    const user = userEvent.setup();
    saved = settings({ space_ids: ['space_archived'] });
    render(<GtmMcpSettings />);
    await user.click(
      await screen.findByRole('checkbox', { name: 'Logistics US' })
    );
    await waitFor(() =>
      expect(http.fetchPut).toHaveBeenCalledWith('/gtm/mcp/spaces', {
        ...DIGEST,
        space_ids: ['space_b'],
      })
    );
  });

  it('waits for the Spaces to load before offering ticks', async () => {
    spaces.loaded = false;
    render(<GtmMcpSettings />);
    await turnOn();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(
      screen.queryByText("No Space ticked. Agents can't see any records.")
    ).toBeNull();
  });

  it("checks the daily limit and shows today's count", async () => {
    const user = userEvent.setup();
    render(<GtmMcpSettings />);
    expect(
      await screen.findByText('3 of 20 started today.')
    ).toBeInTheDocument();
    const limit = screen.getByRole('spinbutton', { name: 'Runs per day' });

    await user.clear(limit);
    await user.type(limit, '0');
    expect(
      screen.getByText('Enter a number from 1 to 500.')
    ).toBeInTheDocument();
    await user.clear(limit);
    await user.type(limit, '501');
    expect(
      screen.getByText('Enter a number from 1 to 500.')
    ).toBeInTheDocument();

    await user.clear(limit);
    await user.type(limit, '50');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(http.fetchPut).toHaveBeenCalledWith('/gtm/mcp', {
      ...DIGEST,
      enabled: false,
      port: 5100,
      daily_limit: 50,
    });
    expect(
      await screen.findByText('3 of 50 started today.')
    ).toBeInTheDocument();
  });

  it('says why a save failed', async () => {
    const user = userEvent.setup();
    http.fetchPut.mockRejectedValueOnce(
      brainError('daily_limit: Input should be less than or equal to 500', 422)
    );
    render(<GtmMcpSettings />);
    const limit = await screen.findByRole('spinbutton', {
      name: 'Runs per day',
    });
    await user.clear(limit);
    await user.type(limit, '30');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText(
        "Couldn't save: daily_limit: Input should be less than or equal to 500"
      )
    ).toBeInTheDocument();
  });
});

describe('Settings > MCP server > Calls', () => {
  it('lists time, tool, Space and result, the word first', async () => {
    calls = [
      call({ id: 'c1' }),
      call({
        id: 'c2',
        tool: 'get_run',
        space_id: null,
        result: 'refused',
        reason: 'Space not found.',
      }),
      call({
        id: 'c3',
        tool: 'start_battlecard',
        space_id: 'space_gone',
        result: 'failed',
        reason: 'Too many runs in progress.',
      }),
    ];
    render(<GtmMcpSettings />);
    const table = await screen.findByRole('table', { name: 'Calls' });
    const rows = within(table).getAllByRole('row');
    expect(
      within(rows[0])
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent)
    ).toEqual(['When', 'Tool', 'Space', 'Result']);
    expect(within(rows[1]).getByText('list_accounts')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Fintech EU')).toBeInTheDocument();
    expect(within(rows[1]).getByText('OK')).toBeInTheDocument();
    expect(within(rows[2]).getByText('—')).toBeInTheDocument();
    expect(
      within(rows[2]).getByText('Refused: Space not found.')
    ).toBeInTheDocument();
    expect(within(rows[3]).getByText('—')).toBeInTheDocument();
    expect(
      within(rows[3]).getByText('Failed: Too many runs in progress.')
    ).toBeInTheDocument();
    expect(http.fetchGet).toHaveBeenCalledWith('/gtm/mcp/calls', {
      ...DIGEST,
      limit: 100,
    });
  });

  it('opens the run page of a run an agent started', async () => {
    const user = userEvent.setup();
    calls = [
      call({ tool: 'start_launch_kit', run_id: 'run-1', space_id: 'space_a' }),
    ];
    const base = http.fetchGet.getMockImplementation()!;
    http.fetchGet.mockImplementation(async (path: string, params: unknown) =>
      path === '/gtm/playbook-runs/run-1'
        ? { id: 'run-1', playbook_id: 'launch-kit', space_id: 'space_a' }
        : base(path, params)
    );
    render(<GtmMcpSettings />);
    expect(await screen.findByText('OK, run started')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open run' }));
    await waitFor(() =>
      expect(nav.open).toHaveBeenCalledWith(
        'space_a',
        '/gtm?view=playbooks&playbook=launch-kit&run=run-1'
      )
    );
  });

  it('opens the campaign page of a campaign run', async () => {
    const user = userEvent.setup();
    calls = [
      call({
        tool: 'start_campaign_run',
        space_id: 'space_b',
        campaign_run_id: 'cr-1',
        campaign_id: 'cmp-1',
      }),
    ];
    render(<GtmMcpSettings />);
    await user.click(await screen.findByRole('button', { name: 'Open run' }));
    await waitFor(() =>
      expect(nav.open).toHaveBeenCalledWith(
        'space_b',
        '/gtm?view=campaigns&campaign=cmp-1'
      )
    );
  });

  it('says when the run is gone', async () => {
    const user = userEvent.setup();
    calls = [call({ tool: 'start_launch_kit', run_id: 'run-gone' })];
    const base = http.fetchGet.getMockImplementation()!;
    http.fetchGet.mockImplementation(async (path: string, params: unknown) => {
      if (path === '/gtm/playbook-runs/run-gone') {
        throw brainError('Run not found', 404);
      }
      return base(path, params);
    });
    render(<GtmMcpSettings />);
    await user.click(await screen.findByRole('button', { name: 'Open run' }));
    expect(
      await screen.findByText("Couldn't open the run: Run not found")
    ).toBeInTheDocument();
    expect(nav.open).not.toHaveBeenCalled();
  });

  it('says when there are no calls yet', async () => {
    render(<GtmMcpSettings />);
    expect(await screen.findByText('No calls yet.')).toBeInTheDocument();
  });

  it('says why the log could not load, and reads it again on Retry', async () => {
    const user = userEvent.setup();
    const base = http.fetchGet.getMockImplementation()!;
    http.fetchGet.mockImplementation(async (path: string, params: unknown) => {
      if (path === '/gtm/mcp/calls') throw brainError('Brain is unreachable');
      return base(path, params);
    });
    render(<GtmMcpSettings />);
    expect(
      await screen.findByText("Couldn't load calls: Brain is unreachable")
    ).toBeInTheDocument();
    http.fetchGet.mockImplementation(base);
    calls = [call()];
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('table', { name: 'Calls' })
    ).toBeInTheDocument();
  });

  it('shows 100 calls, then as many more as Show more adds', async () => {
    const user = userEvent.setup();
    const all = Array.from({ length: 105 }, (_, index) =>
      call({ id: `c${index}`, tool: `tool_${index}` })
    );
    const base = http.fetchGet.getMockImplementation()!;
    http.fetchGet.mockImplementation(
      async (
        path: string,
        params: { after?: string; limit: number } & Record<string, unknown>
      ) => {
        if (path !== '/gtm/mcp/calls') return base(path, params);
        const start = params.after ? Number(params.after) : 0;
        const end = Math.min(all.length, start + params.limit);
        return {
          calls: all.slice(start, end),
          next_after: end < all.length ? String(end) : null,
        };
      }
    );
    render(<GtmMcpSettings />);
    const table = await screen.findByRole('table', { name: 'Calls' });
    expect(within(table).getAllByRole('row')).toHaveLength(101);
    await user.click(screen.getByRole('button', { name: 'Show 5 more calls' }));
    await waitFor(() =>
      expect(
        within(screen.getByRole('table', { name: 'Calls' })).getAllByRole('row')
      ).toHaveLength(106)
    );
    expect(screen.queryByRole('button', { name: /^Show \d+ more/ })).toBeNull();
  });

  it('reads the log again every 15 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<GtmMcpSettings />);
    expect(await screen.findByText('No calls yet.')).toBeInTheDocument();
    calls = [call()];
    await vi.advanceTimersByTimeAsync(15000);
    expect(
      await screen.findByRole('table', { name: 'Calls' })
    ).toBeInTheDocument();
  });
});
