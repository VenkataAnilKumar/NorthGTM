// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { fetchGet } from '@/api/http';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GtmRunsState } from '../hooks';
import { sampleBrief, sampleRun } from '../mocks/fixtures';
import type { Playbook, RunRecord } from '../types';
import PlaybooksView from './PlaybooksView';

const mocks = vi.hoisted(() => ({ searchConfigured: true as boolean | null }));

vi.mock('@/api/http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/http')>()),
  fetchGet: vi.fn(async () => []),
}));
vi.mock('@/client/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/client/platform')>()),
  isDesktop: () => true,
}));
vi.mock('../searchSettings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../searchSettings')>()),
  useSearchConfigured: () => mocks.searchConfigured,
}));

// The delete dialog has its own tests; here, what the run page asks it to
// delete.
vi.mock('./DeleteRecordsDialog', () => ({
  default: ({
    target,
    title,
    onDeleted,
  }: {
    target: unknown;
    title: string;
    onDeleted: (counts: unknown) => void;
  }) =>
    target ? (
      <div role="dialog" aria-label={title}>
        <span data-testid="delete-target">{JSON.stringify(target)}</span>
        <button type="button" onClick={() => onDeleted({})}>
          Confirm delete
        </button>
      </div>
    ) : null,
}));

function playbook(overrides: Partial<Playbook>): Playbook {
  return {
    id: 'competitive-battlecard',
    name: 'Competitive battlecard',
    description: 'Researches a competitor and writes a battlecard.',
    version: 1,
    inputs: [
      {
        name: 'competitor_domain',
        label: 'Competitor website',
        type: 'text',
        required: true,
        options: [],
      },
      {
        name: 'persona',
        label: 'Buyer it is for',
        type: 'text',
        required: false,
        options: [],
      },
    ],
    outputs: [
      { name: 'brief', kind: 'research_brief' },
      { name: 'card', kind: 'battlecard' },
    ],
    requires: ['web_fetch'],
    uses: ['search', 'browser'],
    ...overrides,
  };
}

const SEQUENCE = playbook({
  id: 'outbound-sequence',
  name: 'Outbound sequence',
  description: 'Researches an account and writes 3 emails.',
  inputs: [],
  outputs: [{ name: 'emails', kind: 'sequence' }],
});
const BATTLECARD = playbook({});
const NEEDS_SEARCH = playbook({
  id: 'market-scan',
  name: 'Market scan',
  requires: ['web_fetch', 'search'],
});

function battlecardRun(overrides: Partial<RunRecord> = {}): RunRecord {
  const base = sampleRun({ id: 'run-b1', domain: 'rival.example' });
  return {
    ...base,
    playbook_id: 'competitive-battlecard',
    request: {
      ...base.request,
      playbook_id: 'competitive-battlecard',
      inputs: { competitor_domain: 'rival.example' },
      contact: undefined,
    },
    result: {
      ...base.result!,
      draft: null,
      brief: sampleBrief('rival.example'),
      battlecard: {
        id: 'run-b1:battlecard',
        account_id: 'rival.example',
        overview: ['c1'],
        products_and_pricing: [],
        who_they_sell_to: [],
        positioning: [],
        objections: [],
        offer: '',
        positioning_in_offer: [],
        objections_in_offer: [],
      },
    },
    ...overrides,
  };
}

/**
 * Serves playbooks, and runs a page at a time, the cursor a row index;
 * `older` runs only by id.
 */
function serve(
  playbooks: Playbook[],
  runs: RunRecord[] = [],
  older: RunRecord[] = []
) {
  vi.mocked(fetchGet).mockImplementation(async (url: string, params) => {
    if (url === '/gtm/playbooks') return playbooks;
    const byId = [...runs, ...older].find(
      (run) => url === `/gtm/playbook-runs/${run.id}`
    );
    if (byId) return byId;
    if (url.startsWith('/gtm/playbook-runs/run-')) {
      throw new Error('run not found');
    }
    if (url === '/gtm/playbook-runs/page') {
      const { after, limit } = params as { after?: string; limit: number };
      const start = after ? Number(after) : 0;
      const end = Math.min(start + limit, runs.length);
      return {
        runs: runs.slice(start, end),
        total: runs.length,
        next_after: end < runs.length ? String(end) : null,
      };
    }
    return [];
  });
}

function setup(
  props: Partial<Parameters<typeof PlaybooksView>[0]> = {},
  runs: RunRecord[] = []
) {
  const state = {
    data: runs,
    research: vi.fn(async () => runs[0]),
    startPlaybook: vi.fn(async () => battlecardRun()),
    cancel: vi.fn(async () => runs[0]),
  } as unknown as GtmRunsState;
  const handlers = {
    onOpenPlaybook: vi.fn(),
    onOpenRun: vi.fn(),
    onOpenAccount: vi.fn(),
    onOpenReview: vi.fn(),
  };
  render(
    <PlaybooksView
      spaceId="s1"
      runs={state}
      playbookId={null}
      runId={null}
      researchDefaults={{ persona: 'Head of Finance', angle: 'Faster close' }}
      {...handlers}
      {...props}
    />
  );
  return { state, ...handlers };
}

beforeEach(() => {
  mocks.searchConfigured = true;
  vi.mocked(fetchGet).mockReset();
});

describe('PlaybooksView', () => {
  it('lists each playbook with its inputs, outputs and Start', async () => {
    serve([SEQUENCE, BATTLECARD]);
    setup();
    const card = (
      await screen.findByRole('heading', { name: 'Competitive battlecard' })
    ).closest('div')!;
    expect(
      within(card).getByText(
        'Inputs: Competitor website, Buyer it is for (optional)'
      )
    ).toBeInTheDocument();
    expect(
      within(card).getByText('Produces: Research brief, Battlecard')
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Start' })).toHaveLength(2);
  });

  it('says why a playbook that needs search cannot start', async () => {
    mocks.searchConfigured = false;
    serve([NEEDS_SEARCH]);
    setup();
    expect(
      await screen.findByText(
        'Needs web search. Set it up in Settings > Connectors > Web search.'
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
  });

  it('starts the outbound sequence from Research account and opens the account', async () => {
    serve([SEQUENCE]);
    const user = userEvent.setup();
    const { state, onOpenAccount } = setup();
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(
        'The agent reads the company’s public website and writes a cited brief and 3 emails. They go to Review. Nothing is sent.'
      )
    ).toBeInTheDocument();
    vi.mocked(state.research).mockResolvedValue({
      ...battlecardRun(),
      id: 'run-s1',
      playbook_id: 'outbound-sequence',
      request: {
        ...battlecardRun().request,
        playbook_id: 'outbound-sequence',
        inputs: { company_domain: 'acme.example', persona: 'Head of Finance' },
      },
    });
    await user.type(
      within(dialog).getByRole('textbox', { name: 'Company website' }),
      'acme.example'
    );
    await user.type(
      within(dialog).getByRole('textbox', { name: 'Contact name' }),
      'Ana Silva'
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Start research' })
    );
    await waitFor(() =>
      expect(onOpenAccount).toHaveBeenCalledWith('acme.example')
    );
    expect(vi.mocked(state.research).mock.calls[0][0].playbookId).toBe(
      'outbound-sequence'
    );
  });

  it('asks for a missing required input, then starts and opens the run', async () => {
    serve([BATTLECARD]);
    const user = userEvent.setup();
    const { state, onOpenRun } = setup();
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    const dialog = await screen.findByRole('dialog');
    // The Space's persona fills the matching input.
    expect(
      within(dialog).getByRole('textbox', { name: 'Buyer it is for' })
    ).toHaveValue('Head of Finance');
    await user.click(within(dialog).getByRole('button', { name: 'Start' }));
    expect(
      within(dialog).getByText('Enter Competitor website.')
    ).toBeInTheDocument();
    const competitor = within(dialog).getByRole('textbox', {
      name: 'Competitor website',
    });
    expect(competitor).toHaveFocus();
    await user.type(competitor, 'rival.example');
    await user.click(within(dialog).getByRole('button', { name: 'Start' }));
    expect(state.startPlaybook).toHaveBeenCalledWith('competitive-battlecard', {
      competitor_domain: 'rival.example',
      persona: 'Head of Finance',
    });
    await waitFor(() =>
      expect(onOpenRun).toHaveBeenCalledWith('competitive-battlecard', 'run-b1')
    );
  });

  it('lists a playbook’s runs, each linking to its run page', async () => {
    const run = battlecardRun();
    serve([BATTLECARD], [run]);
    const user = userEvent.setup();
    const { onOpenRun } = setup({ playbookId: 'competitive-battlecard' }, [
      run,
    ]);
    const table = await screen.findByRole('table', {
      name: 'Competitive battlecard',
    });
    await user.click(
      await within(table).findByRole('button', { name: 'rival.example' })
    );
    expect(onOpenRun).toHaveBeenCalledWith('competitive-battlecard', 'run-b1');
    expect(
      vi
        .mocked(fetchGet)
        .mock.calls.some(
          ([url, params]) =>
            url === '/gtm/playbook-runs/page' &&
            (params as Record<string, unknown>).playbook_id ===
              'competitive-battlecard' &&
            (params as Record<string, unknown>).space_id === 's1'
        )
    ).toBe(true);
  });

  it('shows 100 runs, then adds more with Show more and focuses the first', async () => {
    const many = Array.from({ length: 150 }, (_, i) =>
      battlecardRun({
        id: `run-b${i}`,
        request: {
          ...battlecardRun().request,
          inputs: { competitor_domain: `rival${i}.example` },
        },
      })
    );
    serve([BATTLECARD], many);
    const user = userEvent.setup();
    setup({ playbookId: 'competitive-battlecard' });
    const table = await screen.findByRole('table', {
      name: 'Competitive battlecard',
    });
    // The header row and 100 runs.
    expect(within(table).getAllByRole('row')).toHaveLength(101);

    await user.click(screen.getByRole('button', { name: 'Show 50 more runs' }));
    await waitFor(() =>
      expect(within(table).getAllByRole('row')).toHaveLength(151)
    );
    expect(
      within(table).getByRole('button', { name: 'rival100.example' })
    ).toHaveFocus();
    expect(screen.queryByRole('button', { name: /more runs?$/ })).toBeNull();
  });

  it('shows a battlecard run’s output, checks and brief', async () => {
    const run = battlecardRun();
    serve([BATTLECARD], [run]);
    setup({ playbookId: 'competitive-battlecard', runId: 'run-b1' }, [run]);
    expect(
      await screen.findByRole('button', {
        name: 'Back to Competitive battlecard',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Battlecard' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Add an Offer in this Space's GTM settings to get positioning and objections."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Research brief' })
    ).toBeInTheDocument();
  });

  it('deletes a run from its page and returns to the playbook (D-3)', async () => {
    const user = userEvent.setup();
    const run = battlecardRun();
    serve([BATTLECARD], [run]);
    const { onOpenPlaybook } = setup(
      {
        playbookId: 'competitive-battlecard',
        runId: 'run-b1',
        canDelete: true,
      },
      [run]
    );

    await user.click(await screen.findByRole('button', { name: 'Delete run' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete this run?',
    });
    expect(within(dialog).getByTestId('delete-target')).toHaveTextContent(
      JSON.stringify({ run_id: 'run-b1' })
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirm delete' })
    );
    expect(onOpenPlaybook).toHaveBeenCalledWith('competitive-battlecard');
    expect(await screen.findByText('Run deleted')).toBeInTheDocument();
  });

  it('offers no Delete run in a read-only Space (D-13)', async () => {
    const run = battlecardRun();
    serve([BATTLECARD], [run]);
    setup({ playbookId: 'competitive-battlecard', runId: 'run-b1' }, [run]);
    await screen.findByRole('button', {
      name: 'Back to Competitive battlecard',
    });
    expect(screen.queryByRole('button', { name: 'Delete run' })).toBeNull();
  });

  it('reads an older run by id, in this Space only', async () => {
    const older = battlecardRun({ id: 'run-old', space_id: 's1' });
    const other = battlecardRun({ id: 'run-other', space_id: 's2' });
    serve([BATTLECARD], [], [older, other]);
    setup({ playbookId: 'competitive-battlecard', runId: 'run-old' });
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Battlecard' })
    ).toBeInTheDocument();
  });

  it('says a run from another Space is not found', async () => {
    const other = battlecardRun({ id: 'run-other', space_id: 's2' });
    serve([BATTLECARD], [], [other]);
    setup({ playbookId: 'competitive-battlecard', runId: 'run-other' });
    expect(
      await screen.findByText("This run isn't in the current Space.")
    ).toBeInTheDocument();
    expect(fetchGet).toHaveBeenCalledWith('/gtm/playbook-runs/run-other');
  });
});
