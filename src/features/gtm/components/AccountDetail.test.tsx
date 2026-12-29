// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { fetchGet } from '@/api/http';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountSession } from '../accountSessions';
import { GtmApiError } from '../api';
import {
  sampleImportedAccount,
  sampleReviewView,
  sampleRun,
} from '../mocks/fixtures';
import type {
  ResearchBrief,
  ReviewItemView,
  RunRecord,
  Signal,
  Source,
} from '../types';
import AccountDetail from './AccountDetail';
import { isSafeHttpUrl } from './Evidence';

const mocks = vi.hoisted(() => ({
  sessions: [] as AccountSession[],
  openLinkedSession: vi.fn(),
}));

// The local Brain is not running in tests.
vi.mock('@/api/http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/http')>()),
  fetchGet: vi.fn(async () => []),
}));
vi.mock('../accountSessions', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../accountSessions')>()),
  useAccountSessions: () => mocks.sessions,
  useOpenLinkedSession: () => mocks.openLinkedSession,
}));

// The dialog has its own tests; here, what each control asks it to delete.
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

beforeEach(() => {
  mocks.sessions = [];
  mocks.openLinkedSession.mockReset();
  vi.mocked(fetchGet).mockReset();
  vi.mocked(fetchGet).mockResolvedValue([]);
});

function setup(props: Partial<Parameters<typeof AccountDetail>[0]> = {}) {
  const onRetry = vi.fn();
  render(
    <AccountDetail
      domain="acme.example"
      runs={[]}
      loading={false}
      error={null}
      onRetry={onRetry}
      onBack={vi.fn()}
      onOpenReview={vi.fn()}
      {...props}
    />
  );
  return { onRetry };
}

describe('AccountDetail load states', () => {
  it('shows a loading state, not "not found", while runs load', () => {
    setup({ loading: true });
    expect(
      screen.getByRole('status', { name: 'Loading accounts' })
    ).toBeTruthy();
    expect(screen.queryByText(/No research found/)).toBeNull();
  });

  it('shows the error with Try again instead of "not found" after a failed load', async () => {
    const user = userEvent.setup();
    const { onRetry } = setup({ error: new GtmApiError('request', 'down') });
    expect(screen.getByText(/down/)).toBeTruthy();
    expect(screen.queryByText(/No research found/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('says not found only after a successful load with no matching run', () => {
    setup();
    expect(
      screen.getByRole('heading', { name: /No research found/ })
    ).toBeTruthy();
  });

  it('offers to research the account from its empty state', async () => {
    const user = userEvent.setup();
    setup({ onResearch: vi.fn(async () => undefined) });
    await user.click(screen.getByRole('button', { name: 'Research account' }));
    const dialog = await screen.findByRole('dialog');
    // The company is filled in from the account page.
    expect(within(dialog).getByLabelText(/Company website/)).toHaveValue(
      'acme.example'
    );
  });

  it('shows the research once the run is there', () => {
    setup({ runs: [sampleRun()] });
    expect(screen.getByText('Acme sells logistics software.')).toBeTruthy();
  });

  it('shows the edited draft and who edited it', () => {
    const run = sampleRun();
    const result = run.result!;
    run.result = {
      ...result,
      edit: {
        draft: { ...result.draft!, body: 'Edited body.' },
        sequence: null,
        battlecard: null,
        launch_kit: null,
        editor: 'Dana',
        edited_at: '2026-12-15T10:00:00Z',
      },
    };
    setup({ runs: [run] });
    expect(screen.getByText('Edited body.')).toBeInTheDocument();
    expect(screen.getByText(/^Edited by Dana, /)).toBeInTheDocument();
    expect(
      screen.queryByText(
        'Hi Dana, Acme sells logistics software. Worth a short chat?'
      )
    ).toBeNull();
  });
});

describe('source links', () => {
  const baseSource: Source = {
    id: 's9',
    origin: 'web',
    title: 'Odd page',
    url: 'https://acme.example/',
    retrieved_at: '2026-12-01T09:30:00Z',
  } as Source;

  it('allows only http and https', () => {
    expect(isSafeHttpUrl('https://acme.example/a')).toBe(true);
    expect(isSafeHttpUrl('http://acme.example')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>1</script>')).toBe(false);
    expect(isSafeHttpUrl('not a url')).toBe(false);
  });

  it.each(['javascript:alert(1)', 'data:text/html,<b>x</b>'])(
    'renders %s as plain text, never a link',
    (url) => {
      const run = sampleRun();
      const [first] = run.result!.brief!.sources;
      run.result!.brief!.sources[0] = { ...baseSource, id: first.id, url };
      setup({ runs: [run] });
      expect(screen.getByText(url)).toBeTruthy();
      expect(document.querySelector(`a[href="${url}"]`)).toBeNull();
    }
  );

  it('renders an https source as a link', () => {
    setup({ runs: [sampleRun()] });
    expect(
      document.querySelector('a[href="https://acme.example/"]')
    ).toBeTruthy();
  });
});

describe('AccountDetail Session action', () => {
  it('shows the Session action in the header row', () => {
    setup({
      runs: [sampleRun()],
      sessionAction: <button type="button">New session</button>,
    });
    expect(screen.getByRole('button', { name: 'New session' })).toBeTruthy();
  });
});

describe('AccountDetail activity', () => {
  const run = sampleRun({ created_at: '2026-12-01T09:30:00Z' });
  const older = sampleRun({
    id: 'run-older',
    state: 'failed',
    result: null,
    error: 'The website could not be fetched.',
    created_at: '2026-11-20T09:30:00Z',
  });
  const approved: ReviewItemView = sampleReviewView(undefined, {
    status: 'approved',
    decided_by: 'Sam Reviewer',
    decided_at: '2026-12-02T10:00:00Z',
  });

  const activityRows = () =>
    within(screen.getByRole('list', { name: 'Activity' })).getAllByRole(
      'listitem'
    );

  it('lists runs, Sessions and decisions together, newest first', async () => {
    const user = userEvent.setup();
    mocks.sessions = [
      {
        link: {
          space_id: 'space-1',
          project_id: 'session-1',
          kind: 'account',
          ref: 'acme.example',
          created_at: '2026-12-01T12:00:00Z',
        },
        name: 'Call prep',
      },
    ];
    mocks.openLinkedSession.mockResolvedValue('opened');
    render(
      <MemoryRouter>
        <AccountDetail
          domain="acme.example"
          runs={[run, older]}
          loading={false}
          error={null}
          onRetry={vi.fn()}
          onCancel={vi.fn()}
          onBack={vi.fn()}
          onOpenReview={vi.fn()}
          reviewDecisions={[approved]}
        />
      </MemoryRouter>
    );

    const rows = activityRows();
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Draft approved by Sam Reviewer'),
      expect.stringContaining('Call prep'),
      expect.stringContaining('Research for Dana Lee'),
      expect.stringContaining('Research for Dana Lee'),
    ]);
    expect(within(rows[2]).getByText('Completed')).toBeInTheDocument();
    expect(within(rows[3]).getByText('Failed')).toBeInTheDocument();
    // The draft's tag follows the decision, not the item as it was queued.
    const draft = screen.getByRole('region', { name: 'Draft' });
    expect(within(draft).getByText('Approved')).toBeInTheDocument();

    await user.click(
      within(rows[1]).getByRole('button', { name: 'Open session Call prep' })
    );
    expect(mocks.openLinkedSession).toHaveBeenCalledWith(
      mocks.sessions[0].link
    );
  });

  it("loads the decided items of the account's runs, by run id", async () => {
    const inSpace = { ...run, space_id: 'space-1' };
    const rejected = sampleReviewView(undefined, {
      id: 'item-2',
      status: 'rejected',
      decided_by: 'Sam Reviewer',
      decided_at: '2026-12-03T10:00:00Z',
      reason: 'Too long.',
    });
    const otherRun: ReviewItemView = {
      ...sampleReviewView(undefined, {
        id: 'item-3',
        status: 'approved',
        decided_by: 'Someone',
        decided_at: '2026-12-04T10:00:00Z',
      }),
      run_id: 'run-other',
    };
    const pending = sampleReviewView(undefined, { id: 'item-4' });
    vi.mocked(fetchGet).mockResolvedValue([rejected, otherRun, pending]);
    setup({ runs: [inSpace] });

    expect(
      await screen.findByText('Draft rejected by Sam Reviewer')
    ).toBeInTheDocument();
    expect(screen.getByText('Reason: Too long.')).toBeInTheDocument();
    // Another account's decision is not listed.
    expect(screen.queryByText(/by Someone/)).toBeNull();
    expect(activityRows()).toHaveLength(2);
    expect(fetchGet).toHaveBeenCalledTimes(1);
    expect(fetchGet).toHaveBeenCalledWith('/gtm/review-items', {
      run_id: [inSpace.id],
    });
  });

  it('asks for decisions 100 runs at a time', async () => {
    const many = Array.from({ length: 150 }, (_, i) =>
      sampleRun({ id: `run-${i}` })
    );
    setup({ runs: many });
    await waitFor(() => expect(fetchGet).toHaveBeenCalledTimes(2));
    const asked = vi
      .mocked(fetchGet)
      .mock.calls.map(([, params]) => (params as { run_id: string[] }).run_id);
    expect(asked.map((ids) => ids.length)).toEqual([100, 50]);
    expect(asked.flat()).toEqual(many.map((item) => item.id));
  });

  it('adds older runs with Show more and moves focus to the first one', async () => {
    const user = userEvent.setup();
    const first = Array.from({ length: 100 }, (_, i) =>
      sampleRun({
        id: `run-${i}`,
        created_at: new Date(Date.UTC(2026, 11, 1) - i * 60_000).toISOString(),
      })
    );
    const older = sampleRun({
      id: 'run-100',
      created_at: '2026-11-01T00:00:00Z',
    });
    const onShowMore = vi.fn();
    const props = {
      domain: 'acme.example',
      loading: false,
      error: null,
      onRetry: vi.fn(),
      onCancel: vi.fn(),
      onBack: vi.fn(),
      onOpenReview: vi.fn(),
      onShowMore,
    };
    const { rerender } = render(
      <MemoryRouter>
        <AccountDetail {...props} runs={first} moreCount={1} />
      </MemoryRouter>
    );
    expect(activityRows()).toHaveLength(100);
    await user.click(screen.getByRole('button', { name: 'Show 1 more run' }));
    expect(onShowMore).toHaveBeenCalledTimes(1);

    rerender(
      <MemoryRouter>
        <AccountDetail {...props} runs={[...first, older]} moreCount={0} />
      </MemoryRouter>
    );
    const rows = activityRows();
    expect(rows).toHaveLength(101);
    await waitFor(() => expect(rows[100]).toHaveFocus());
    expect(
      screen.queryByRole('button', { name: /Show .* more run/ })
    ).toBeNull();
  });

  it('keeps the runs shown when loading more fails', () => {
    setup({
      runs: [run],
      moreCount: 5,
      onShowMore: vi.fn(),
      error: new GtmApiError('request', 'Brain down'),
    });
    expect(activityRows()).toHaveLength(1);
    expect(screen.getByText(/Brain down/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Show 5 more runs' })
    ).toBeInTheDocument();
  });

  it('keeps the runs listed when decisions fail to load, with Try again', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchGet).mockRejectedValue(new Error('Brain down'));
    setup({ runs: [run] });
    expect(
      await screen.findByText(/Review decisions could not be loaded/)
    ).toBeInTheDocument();
    expect(activityRows()).toHaveLength(1);

    vi.mocked(fetchGet).mockResolvedValue([approved]);
    const section = screen.getByRole('region', { name: 'Activity' });
    await user.click(
      within(section).getByRole('button', { name: 'Try again' })
    );
    await waitFor(() => expect(activityRows()).toHaveLength(2));
  });

  it('shows no activity before the account has a run', () => {
    setup();
    expect(screen.queryByRole('region', { name: 'Activity' })).toBeNull();
  });
});

describe('AccountDetail imported account', () => {
  const imported = sampleImportedAccount({ domain: 'acme.example' });

  it('shows it as not researched, with Research account prefilled', async () => {
    const user = userEvent.setup();
    setup({ imported, onResearch: vi.fn(async () => undefined) });
    expect(screen.getByText('Not researched')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Not researched yet' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /^Imported .+\. Research it to get a brief with cited sources and a draft for review\.$/
      )
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Research account' }));
    expect(
      await screen.findByRole('textbox', { name: 'Company website' })
    ).toHaveValue('acme.example');
  });

  it('removes it after confirming and leaves the page', async () => {
    const user = userEvent.setup();
    const onRemoveAccount = vi.fn(async () => undefined);
    const onAccountRemoved = vi.fn();
    setup({ imported, onRemoveAccount, onAccountRemoved });
    await user.click(screen.getByRole('button', { name: 'Remove account' }));
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Remove acme.example?',
    });
    await user.click(within(confirm).getByRole('button', { name: 'Remove' }));
    expect(onRemoveAccount).toHaveBeenCalledWith(imported.id);
    await waitFor(() => expect(onAccountRemoved).toHaveBeenCalled());
  });

  it('stays and says why when the removal fails', async () => {
    const user = userEvent.setup();
    const onAccountRemoved = vi.fn();
    setup({
      imported,
      onRemoveAccount: vi.fn(async () => {
        throw new GtmApiError('conflict', 'The account has runs');
      }),
      onAccountRemoved,
    });
    await user.click(screen.getByRole('button', { name: 'Remove account' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Remove',
      })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t remove acme.example: The account has runs'
    );
    expect(onAccountRemoved).not.toHaveBeenCalled();
  });

  it('shows the research instead once the account has a run', () => {
    setup({ imported, runs: [sampleRun()] });
    expect(screen.queryByText('Not researched')).toBeNull();
    expect(screen.getByText('Acme sells logistics software.')).toBeVisible();
  });
});

describe('AccountDetail signals', () => {
  const signal = (overrides: Partial<Signal>): Signal => ({
    id: 'g1',
    kind: 'funding',
    summary: 'Raised a Series B.',
    occurred_on: null,
    source_ids: ['s1'],
    ...overrides,
  });
  const withSignals = (signals: Signal[] | undefined): RunRecord => {
    const run = sampleRun();
    const brief = { ...run.result!.brief!, signals };
    return { ...run, result: { ...run.result!, brief } };
  };

  it('lists signals between claims without a source and unknowns, with kind, date and sources', () => {
    setup({
      runs: [
        withSignals([
          signal({ occurred_on: '2026-03-04' }),
          signal({
            id: 'g2',
            kind: 'leadership_change',
            summary: 'New CFO.',
            occurred_on: '2026-03',
          }),
          signal({
            id: 'g3',
            kind: 'pricing_change',
            summary: 'New plans.',
            occurred_on: '2025',
          }),
          signal({ id: 'g4', kind: 'hiring', summary: 'Open sales roles.' }),
        ]),
      ],
    });
    const titles = screen
      .getAllByRole('heading', { level: 4 })
      .map((heading) => heading.textContent);
    expect(titles.slice(0, 3)).toEqual([
      'No source (1)',
      'Signals',
      'Unknowns',
    ]);

    const card = screen.getByRole('heading', {
      name: 'Signals',
    }).parentElement!;
    const items = within(card).getAllByText(/^(Raised|New|Open sales)/);
    expect(items.map((item) => item.textContent)).toEqual([
      'Raised a Series B.',
      'New CFO.',
      'New plans.',
      'Open sales roles.',
    ]);
    expect(within(card).getByText('Hiring')).toBeInTheDocument();
    expect(within(card).getByText('Funding')).toBeInTheDocument();
    expect(within(card).getByText('Leadership change')).toBeInTheDocument();
    expect(within(card).getByText('Pricing change')).toBeInTheDocument();
    // The date at the precision the page gave.
    expect(within(card).getByText('Mar 4, 2026')).toBeInTheDocument();
    expect(within(card).getByText('March 2026')).toBeInTheDocument();
    expect(within(card).getByText('2025')).toBeInTheDocument();
    expect(within(card).getByText('Date not stated')).toBeInTheDocument();
    // Each signal lists its sources as claims do.
    expect(
      within(card).getAllByRole('link', { name: 'Open source: Acme home page' })
    ).toHaveLength(4);
  });

  it('says when no signals were found, also for briefs from before signals', () => {
    setup({ runs: [withSignals(undefined)] });
    expect(screen.getByText('No signals were found.')).toBeInTheDocument();
  });
});

describe('AccountDetail quotes', () => {
  const withBrief = (
    edit: (brief: ResearchBrief) => ResearchBrief
  ): RunRecord => {
    const run = sampleRun();
    return {
      ...run,
      result: { ...run.result!, brief: edit(run.result!.brief!) },
    };
  };
  const second: Source = {
    id: 's2',
    title: 'Acme careers',
    origin: 'web',
    url: 'https://acme.example/careers',
    retrieved_at: '2026-12-01T09:30:00Z',
  };

  it('puts the page the quote is on first', () => {
    setup({
      runs: [
        withBrief((brief) => ({
          ...brief,
          sources: [...brief.sources, second],
          claims: [
            {
              id: 'c1',
              text: 'Acme sells logistics software.',
              source_ids: ['s1', 's2'],
              quote: 'Logistics software for mid-size carriers',
              quote_source_id: 's2',
            },
          ],
          signals: [
            {
              id: 'g1',
              kind: 'hiring',
              summary: 'Open sales roles.',
              occurred_on: null,
              source_ids: ['s2'],
              quote: 'We are hiring 6 account executives',
              quote_source_id: 's2',
            },
          ],
        })),
      ],
    });
    const quote = screen.getByText(
      '“Logistics software for mid-size carriers”'
    );
    expect(quote.closest('blockquote')).not.toBeNull();
    expect(
      within(quote.closest('li')!)
        .getAllByRole('link')
        .map((link) => link.getAttribute('aria-label'))
    ).toEqual(['Open source: Acme careers', 'Open source: Acme home page']);
    expect(
      screen.getByText('“We are hiring 6 account executives”')
    ).toBeInTheDocument();
  });

  it('leaves out No source when every claim has one', () => {
    setup({
      runs: [withBrief((brief) => ({ ...brief, claims: [brief.claims[0]] }))],
    });
    expect(screen.getByText('Supported')).toBeInTheDocument();
    expect(screen.queryByText(/^No source/)).toBeNull();
  });

  it('shows no quote for briefs written before quotes', () => {
    setup({ runs: [sampleRun()] });
    expect(document.querySelector('blockquote')).toBeNull();
  });
});

describe('AccountDetail delete (D-1, D-3, D-13)', () => {
  it('deletes the account from Account actions and leaves the page', async () => {
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    setup({
      runs: [sampleRun()],
      spaceId: 'space_a',
      canDelete: true,
      onDeleted,
    });

    await user.click(screen.getByRole('button', { name: 'Account actions' }));
    await user.click(
      await screen.findByRole('menuitem', { name: 'Delete account' })
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete acme.example?',
    });
    expect(within(dialog).getByTestId('delete-target')).toHaveTextContent(
      JSON.stringify({ space_id: 'space_a', domains: ['acme.example'] })
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirm delete' })
    );
    expect(onDeleted).toHaveBeenCalledWith('acme.example deleted', true);
  });

  it('deletes a No Space account by its website', async () => {
    const user = userEvent.setup();
    setup({ runs: [sampleRun()], canDelete: true });
    await user.click(screen.getByRole('button', { name: 'Account actions' }));
    await user.click(
      await screen.findByRole('menuitem', { name: 'Delete account' })
    );
    expect(await screen.findByTestId('delete-target')).toHaveTextContent(
      JSON.stringify({ no_space: true, domains: ['acme.example'] })
    );
  });

  it('deletes a run from its Activity row and stays while runs remain', async () => {
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    const older = sampleRun({
      id: 'run-older',
      created_at: '2026-11-20T09:30:00Z',
    });
    setup({
      runs: [sampleRun({ created_at: '2026-12-01T09:30:00Z' }), older],
      spaceId: 'space_a',
      canDelete: true,
      onDeleted,
    });

    const buttons = screen.getAllByRole('button', {
      name: /^Delete run from /,
    });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[1]);
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete this run?',
    });
    expect(within(dialog).getByTestId('delete-target')).toHaveTextContent(
      JSON.stringify({ run_id: 'run-older' })
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Confirm delete' })
    );
    expect(onDeleted).toHaveBeenCalledWith('Run deleted', false);
  });

  it('leaves the page when its last run is deleted', async () => {
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    setup({
      runs: [sampleRun()],
      spaceId: 'space_a',
      canDelete: true,
      onDeleted,
    });
    await user.click(screen.getByRole('button', { name: /^Delete run from / }));
    await user.click(
      await screen.findByRole('button', { name: 'Confirm delete' })
    );
    expect(onDeleted).toHaveBeenCalledWith('Run deleted', true);
  });

  it('offers no delete in a read-only Space', () => {
    setup({ runs: [sampleRun()], spaceId: 'space_a', canDelete: false });
    expect(
      screen.queryByRole('button', { name: 'Account actions' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Delete run from / })
    ).not.toBeInTheDocument();
  });
});
