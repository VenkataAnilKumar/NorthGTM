// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

// Load the HTTP client first, as the app does at boot, so the auth store
// and i18n settle their import cycle in the same order.
import '@/api/http';

import { fetchGetBlob } from '@/api/http';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runTarget } from '../accounts';
import { untracedNumbers } from '../deals';
import {
  DIGEST_CHECKS,
  sampleDealExport,
  sampleDigest,
  sampleDigestReviewView,
  sampleDigestRun,
} from '../mocks/fixtures';
import { useReviewerStore } from '../reviewerStore';
import { runNotice } from '../runNotifications';
import type { Playbook, ReviewItemView } from '../types';
import ApprovedActions from './ApprovedActions';
import DigestView from './DigestView';
import ReviewView from './ReviewView';
import { RunStateCard, useRunCancel } from './RunActivity';
import StartPlaybookDialog from './StartPlaybookDialog';

// Radix Select reads these; jsdom doesn't have them.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.scrollIntoView ??= () => undefined;

const api = vi.hoisted(() => ({
  listFigureDeals: vi.fn(),
  listDealExports: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));
vi.mock('@/api/http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/http')>()),
  fetchGetBlob: vi.fn(),
}));
vi.mock('../onboarding', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../onboarding')>()),
  useGtmModel: () => ({
    loading: false,
    error: false,
    provider: { id: 1 },
    invalidOnly: false,
    label: 'OpenAI · gpt-test',
    refresh: async () => undefined,
  }),
}));

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  vi.mocked(fetchGetBlob).mockReset();
  localStorage.clear();
  useReviewerStore.setState({ reviewer: 'Sam', rememberedName: '' });
});

const NORTHWIND = sampleDigest().figures[0].top_deals[0];

describe('DigestView on the run page', () => {
  it('shows the comparison, the summary and a table per scope', () => {
    render(
      <DigestView runId="run-digest" digest={sampleDigest()} placement="run" />
    );
    expect(
      screen.getByText(
        /^week-2\.csv \(.+\) compared with week-1\.csv \(.+\)\.$/
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Summary · Analyst' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'One deal is open, worth USD 1,240,000. It moved to Proposal.'
      )
    ).toBeInTheDocument();
    const [all, sales] = screen.getAllByRole('table');
    expect(
      screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)
    ).toEqual(['Summary · Analyst', 'All pipelines', 'Sales']);
    const rows = within(all).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Open deals1USD 1,240,000');
    // A figure with no deals has no Show deals button (A-9).
    expect(rows[2]).toHaveTextContent('Won0');
    expect(within(rows[2]).queryByRole('button')).toBeNull();
    // A change figure shows its count only; its deals show old and new.
    expect(rows[3]).toHaveTextContent(/^Stage changed1Show deals$/);
    expect(within(sales).getByText('Open in Proposal')).toBeInTheDocument();
    expect(screen.getByText('1 deal has no close date.')).toBeInTheDocument();
  });

  it('says when there is no earlier export', () => {
    render(
      <DigestView
        runId="run-digest"
        digest={sampleDigest({ previous: null })}
        placement="run"
      />
    );
    expect(
      screen.getByText('No earlier export to compare with.')
    ).toBeInTheDocument();
  });

  it('shows a figure’s deals 100 at a time and returns focus', async () => {
    api.listFigureDeals
      .mockResolvedValueOnce({ deals: [NORTHWIND], next_cursor: 100 })
      .mockResolvedValueOnce({
        deals: [{ ...NORTHWIND, deal_id: 'D-2', name: 'Contoso' }],
        next_cursor: null,
      });
    const digest = sampleDigest();
    digest.figures[0].count = 150;
    const user = userEvent.setup();
    render(<DigestView runId="run-digest" digest={digest} placement="run" />);
    const open = screen.getByRole('button', {
      name: 'Show the 150 deals in Open deals',
    });
    await user.click(open);
    const dialog = await screen.findByRole('dialog', { name: /Open deals/ });
    expect(api.listFigureDeals).toHaveBeenCalledWith('run-digest', 0, null);
    const table = await within(dialog).findByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent)
    ).toEqual(['Deal ID', 'Deal', 'Stage', 'Amount', 'Close date', 'Row']);
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent(
      /D-1Northwind renewalProposal in SalesUSD 1,240,000.+2/
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Show 100 more deals' })
    );
    expect(api.listFigureDeals).toHaveBeenLastCalledWith('run-digest', 0, 100);
    expect(await within(dialog).findByText('Contoso')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(open).toHaveFocus());
  });

  it('shows the value before a change', async () => {
    api.listFigureDeals.mockResolvedValue({
      deals: sampleDigest().figures[2].top_deals,
      next_cursor: null,
    });
    const user = userEvent.setup();
    render(
      <DigestView runId="run-digest" digest={sampleDigest()} placement="run" />
    );
    await user.click(
      screen.getByRole('button', { name: 'Show the 1 deal in Stage changed' })
    );
    const dialog = await screen.findByRole('dialog');
    expect(api.listFigureDeals).toHaveBeenCalledWith('run-digest', 2, null);
    const table = await within(dialog).findByRole('table');
    expect(within(table).getAllByRole('columnheader').at(-1)).toHaveTextContent(
      'Before'
    );
    expect(table).toHaveTextContent('Qualified → Proposal');
  });

  it('formats an amount without a currency as the number alone', () => {
    const digest = sampleDigest();
    digest.export.currency = null;
    render(<DigestView runId="run-digest" digest={digest} placement="run" />);
    expect(screen.getAllByRole('row')[1]).toHaveTextContent(
      /^Open deals11,240,000/
    );
  });

  it('keeps the decimals the export wrote', () => {
    const digest = sampleDigest();
    digest.figures[0].amount = '30000.50';
    render(<DigestView runId="run-digest" digest={digest} placement="run" />);
    expect(screen.getAllByRole('row')[1]).toHaveTextContent(
      'Open deals1USD 30,000.50'
    );
  });
});

function setupReview(view: ReviewItemView) {
  const props = {
    onApprove: vi.fn(async () => undefined),
    onReject: vi.fn(async () => undefined),
    onSaveEdit: vi.fn(async () => undefined),
    onDiscardEdit: vi.fn(async () => undefined),
    onRetry: vi.fn(),
  };
  render(
    <ReviewView
      status="pending"
      onStatusChange={vi.fn()}
      items={[view]}
      loading={false}
      error={null}
      {...props}
    />
  );
  return props;
}

describe('Review digest card', () => {
  it('names the kind and export, with the figures collapsed', async () => {
    const user = userEvent.setup();
    setupReview(sampleDigestReviewView());
    expect(
      screen.getByRole('heading', { name: 'week-2.csv' })
    ).toBeInTheDocument();
    expect(screen.getByText('Pipeline digest')).toBeInTheDocument();
    expect(screen.getByText('Figures traced')).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Show figures' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('table')).toBeNull();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveTextContent('Hide figures');
    expect(screen.getAllByRole('table')).toHaveLength(2);
  });

  it('edits the summary only', async () => {
    const user = userEvent.setup();
    const { onSaveEdit } = setupReview(sampleDigestReviewView());
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const summary = screen.getByRole('textbox', { name: 'Summary' });
    expect(summary).toHaveFocus();
    await user.clear(summary);
    await user.type(summary, 'One deal is open.');
    await user.click(screen.getByRole('button', { name: 'Save edit' }));
    await waitFor(() =>
      expect(onSaveEdit).toHaveBeenCalledWith('item-digest', 'Sam', 0, {
        digest: { summary: 'One deal is open.' },
      })
    );
  });

  it.each([
    [
      'not a figure or a deal value: 23, 1.2',
      "23, 1.2 isn't a figure or a value of the deals sent to the model.",
    ],
    [
      'not a figure or a deal value: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, and 4 more',
      "1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 4 more isn't a figure or a value of the deals sent to the model.",
    ],
  ])('words a failing Figures traced check', (detail, text) => {
    setupReview(
      sampleDigestReviewView([
        { name: 'figures_traced', passed: false, detail },
        ...DIGEST_CHECKS.slice(1),
      ])
    );
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
  });
});

describe('untracedNumbers', () => {
  it('reads the numbers and the count left out', () => {
    expect(untracedNumbers('not a figure or a deal value: 23')).toEqual({
      numbers: ['23'],
      more: 0,
    });
    expect(
      untracedNumbers('not a figure or a deal value: 23, 1.2, and 9 more')
    ).toEqual({ numbers: ['23', '1.2'], more: 9 });
    expect(untracedNumbers('62 words (limit 90).')).toBeNull();
  });
});

describe('approved digest', () => {
  it('copies the Markdown and downloads it by the export’s day', async () => {
    const markdown = '# Pipeline digest\n';
    // jsdom's Blob has no text(); the app's Chromium does.
    const blob = new Blob([markdown]);
    Object.assign(blob, { text: async () => markdown });
    vi.mocked(fetchGetBlob).mockResolvedValue(blob);
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:x'),
      revokeObjectURL: vi.fn(),
    });
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    render(
      <ApprovedActions
        view={sampleDigestReviewView(DIGEST_CHECKS, {
          status: 'approved',
          decided_by: 'Sam',
          decided_at: '2026-12-15T10:00:00Z',
        })}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith(markdown);
    await user.click(screen.getByRole('button', { name: 'Download' }));
    expect(fetchGetBlob).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/gtm\/review-items\/item-digest\/export$/),
      { format: 'md' }
    );
    const anchor = click.mock.contexts.at(-1) as HTMLAnchorElement;
    expect(anchor.download).toBe('pipeline-digest-2026-12-14.md');
  });
});

const DIGEST_PLAYBOOK: Playbook = {
  id: 'pipeline-digest',
  name: 'Pipeline digest',
  description: 'Compares a deals export with the one before it.',
  version: 1,
  inputs: [
    {
      name: 'export',
      label: 'Export',
      type: 'export',
      required: true,
      options: [],
    },
  ],
  outputs: [{ name: 'digest', kind: 'pipeline_digest' }],
  requires: [],
  uses: [],
};

function renderStart() {
  const props = {
    onOpenChange: vi.fn(),
    onSubmit: vi.fn(async () => sampleDigestRun()),
    onStarted: vi.fn(),
    onOpenDeals: vi.fn(),
  };
  render(
    <StartPlaybookDialog
      playbook={DIGEST_PLAYBOOK}
      spaceId="space_a"
      {...props}
    />
  );
  return props;
}

describe('start dialog export input', () => {
  it('chooses the newest export and names what it is compared with', async () => {
    api.listDealExports.mockResolvedValue({
      exports: [
        sampleDealExport(),
        sampleDealExport({
          id: 'export-h',
          source: 'hubspot',
          name: 'HubSpot',
          loaded_at: '2026-12-10T09:00:00Z',
        }),
        sampleDealExport({
          id: 'export-1',
          name: 'week-1.csv',
          loaded_at: '2026-12-07T09:00:00Z',
          deal_count: 1,
        }),
      ],
      next_cursor: null,
    });
    const user = userEvent.setup();
    const { onSubmit } = renderStart();
    const dialog = screen.getByRole('dialog');
    const select = await within(dialog).findByRole('combobox', {
      name: 'Export',
    });
    expect(select).toHaveTextContent(/^week-2\.csv · .+ · 3 deals$/);
    expect(dialog).toHaveTextContent(/Compared with week-1\.csv · .+\./);
    expect(dialog).toHaveTextContent(
      'The figures and up to 10 deals per figure (names, stages, amounts, dates) are sent to OpenAI · gpt-test.'
    );
    await user.click(select);
    expect(
      await screen.findByRole('option', { name: /^week-1\.csv · .+ · 1 deal$/ })
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(within(dialog).getByRole('button', { name: 'Start' }));
    expect(onSubmit).toHaveBeenCalledWith('pipeline-digest', {
      export: 'export-2',
    });
  });

  it('sends the person to Deals when there is no export', async () => {
    api.listDealExports.mockResolvedValue({ exports: [], next_cursor: null });
    const user = userEvent.setup();
    const { onOpenDeals } = renderStart();
    const dialog = screen.getByRole('dialog');
    expect(
      await within(dialog).findByText('Load a deals export on Deals first.')
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Start' })
    ).toBeDisabled();
    await user.click(
      within(dialog).getByRole('button', { name: 'Open Deals' })
    );
    expect(onOpenDeals).toHaveBeenCalled();
  });
});

function DigestStateCard({
  run = sampleDigestRun({ state: 'running', result: null }),
}: {
  run?: ReturnType<typeof sampleDigestRun>;
}) {
  const cancellation = useRunCancel(async () => undefined);
  return (
    <RunStateCard
      run={run}
      cancellation={cancellation}
      cancelledHeading={createRef()}
    />
  );
}

describe('digest runs elsewhere', () => {
  it('says the Analyst is writing while a digest runs', () => {
    render(<DigestStateCard />);
    expect(
      screen.getByRole('heading', { name: 'Writing the digest' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'The figures are ready. The Analyst is writing the summary.'
      )
    ).toBeInTheDocument();
  });

  it('names the digest, not research, on its cancel button and end states', () => {
    const { unmount } = render(<DigestStateCard />);
    expect(
      screen.getByRole('button', { name: 'Cancel digest' })
    ).toBeInTheDocument();
    unmount();
    const cancelled = render(
      <DigestStateCard
        run={sampleDigestRun({ state: 'cancelled', result: null })}
      />
    );
    expect(
      screen.getByRole('heading', { name: 'Digest cancelled' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'This digest stopped before the summary was written. Run it again to start over.'
      )
    ).toBeInTheDocument();
    cancelled.unmount();
    render(
      <DigestStateCard
        run={sampleDigestRun({
          state: 'failed',
          result: null,
          error: 'Model offline',
        })}
      />
    );
    expect(screen.getByText('The digest didn’t finish')).toBeInTheDocument();
  });

  it('names a digest run by its export, in the runs table and notices', () => {
    const run = sampleDigestRun();
    expect(runTarget(run)).toBe('week-2.csv');
    expect(runNotice(run)).toMatchObject({
      kind: 'draft-ready',
      domain: 'week-2.csv',
      opensRunPage: true,
    });
  });
});
