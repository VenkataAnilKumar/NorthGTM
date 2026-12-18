// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import type { GtmRunsState } from '../hooks';
import { sampleDealExport } from '../mocks/fixtures';
import type { DealExport, DealLoad, Playbook } from '../types';
import DealStagesDialog from './DealStagesDialog';
import DealsView from './DealsView';
import LoadDealsCsvDialog from './LoadDealsCsvDialog';
import LoadDealsHubSpotDialog from './LoadDealsHubSpotDialog';

// Radix Select reads these; jsdom doesn't have them.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.scrollIntoView ??= () => undefined;

const api = vi.hoisted(() => ({
  listDealExports: vi.fn(),
  deleteDealExport: vi.fn(),
  readDealCsvHeader: vi.fn(),
  loadDealCsv: vi.fn(),
  getDealStages: vi.fn(),
  saveDealStages: vi.fn(),
  getDealLoad: vi.fn(),
  startDealLoad: vi.fn(),
  cancelDealLoad: vi.fn(),
  getHubSpot: vi.fn(),
  listPlaybooks: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));
// Schedules come from the local server; none in these tests.
vi.mock('@/service/triggerApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/service/triggerApi')>()),
  proxyFetchSpaceTriggers: vi.fn(async () => ({ items: [] })),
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

const CONNECTED = {
  connection: {
    space_id: 'space_a',
    secret_ref: 'wsvault_a',
    account_scope_digest: 'a'.repeat(64),
    updated_at: '2026-12-15T00:00:00Z',
  },
  key_state: 'available',
  last_import: null,
};
const NOT_CONNECTED = { connection: null, key_state: null, last_import: null };

const WEEK_2 = sampleDealExport();
const HUBSPOT = sampleDealExport({
  id: 'export-h',
  source: 'hubspot',
  name: 'HubSpot',
  loaded_at: '2026-12-10T09:00:00Z',
  deal_count: 104,
  pipeline_count: 2,
});
const WEEK_1 = sampleDealExport({
  id: 'export-1',
  name: 'week-1.csv',
  loaded_at: '2026-12-07T09:00:00Z',
  deal_count: 2,
});

function exportsPage(exports: DealExport[], next: string | null = null) {
  return { exports, next_cursor: next };
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  api.listDealExports.mockResolvedValue(exportsPage([WEEK_2, HUBSPOT, WEEK_1]));
  api.getHubSpot.mockResolvedValue(CONNECTED);
  api.listPlaybooks.mockResolvedValue([DIGEST_PLAYBOOK]);
  api.getDealLoad.mockResolvedValue(null);
});

function renderView(props: { readOnly?: boolean } = {}) {
  const runs = {
    data: [],
    startPlaybook: vi.fn(),
  } as unknown as GtmRunsState;
  const onOpenRun = vi.fn();
  render(
    <DealsView
      spaceId="space_a"
      readOnly={props.readOnly ?? false}
      runs={runs}
      onOpenRun={onOpenRun}
      onOpenReview={vi.fn()}
    />
  );
  return { runs, onOpenRun };
}

async function table() {
  return screen.findByRole('table', { name: 'Deals' });
}

describe('DealsView', () => {
  it('lists the exports with their counts, the HubSpot one by source', async () => {
    renderView();
    const rows = within(await table()).getAllByRole('row');
    expect(rows).toHaveLength(4);
    expect(
      within(rows[0])
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent)
    ).toEqual([
      'Export',
      'Loaded',
      'Deals',
      'Pipelines',
      'Digest',
      'Delete export',
    ]);
    expect(rows[1]).toHaveTextContent('week-2.csv');
    expect(rows[2]).toHaveTextContent('HubSpot');
    expect(rows[2]).toHaveTextContent('104');
    expect(
      within(rows[1]).getByRole('button', { name: 'Run digest' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: /^Delete week-2\.csv \(Dec 1\d, 2026/,
      })
    ).toBeInTheDocument();
    expect(api.listDealExports).toHaveBeenCalledWith('space_a');
  });

  it('shows a digest run by its state and opens its run page', async () => {
    api.listDealExports.mockResolvedValue(
      exportsPage([
        sampleDealExport({
          latest_digest: { run_id: 'run-9', state: 'completed' },
        }),
      ])
    );
    const { onOpenRun } = renderView();
    await table();
    await userEvent.click(screen.getByRole('button', { name: 'Completed' }));
    expect(onOpenRun).toHaveBeenCalledWith('pipeline-digest', 'run-9');
  });

  it('disables Load from HubSpot without a connection, with the hint', async () => {
    api.getHubSpot.mockResolvedValue(NOT_CONNECTED);
    renderView();
    await table();
    const button = screen.getByRole('button', { name: 'Load from HubSpot' });
    await waitFor(() =>
      expect(button).toHaveAccessibleDescription(
        'Connect HubSpot in Space settings first.'
      )
    );
    expect(button).toBeDisabled();
  });

  it('disables Stages until a CSV export exists', async () => {
    api.listDealExports.mockResolvedValue(exportsPage([HUBSPOT]));
    renderView();
    await table();
    expect(screen.getByRole('button', { name: 'Stages' })).toBeDisabled();
  });

  it('offers no changes in a read-only Space', async () => {
    renderView({ readOnly: true });
    await table();
    expect(
      screen.getByText(
        "This Space is read-only, so its deal exports can't be changed."
      )
    ).toBeInTheDocument();
    for (const name of ['Load CSV', 'Run digest', /^Delete week-2\.csv/])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  });

  it('shows the empty state with Load CSV', async () => {
    api.listDealExports.mockResolvedValue(exportsPage([]));
    renderView();
    expect(
      await screen.findByRole('heading', { name: 'No deal exports yet' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Load a CSV export of your deals, or load them from HubSpot.'
      )
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Load CSV' })
    ).not.toHaveLength(0);
  });

  it('shows a load error with Try again', async () => {
    api.listDealExports.mockRejectedValueOnce(
      new GtmApiError('request', 'Brain is unreachable')
    );
    renderView();
    expect(
      await screen.findByText(
        "Couldn't load deal exports: Brain is unreachable"
      )
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await table()).toBeInTheDocument();
  });

  it('pages exports 100 at a time', async () => {
    api.listDealExports
      .mockResolvedValueOnce(exportsPage([WEEK_2], 'c1'))
      .mockResolvedValueOnce(exportsPage([WEEK_1]));
    renderView();
    await table();
    await userEvent.click(
      screen.getByRole('button', { name: 'Show more exports' })
    );
    expect(await screen.findByText('week-1.csv')).toBeInTheDocument();
    expect(api.listDealExports).toHaveBeenLastCalledWith('space_a', 'c1');
    expect(
      screen.queryByRole('button', { name: 'Show more exports' })
    ).not.toBeInTheDocument();
  });

  it('deletes an export after confirming and focuses the next delete button', async () => {
    api.deleteDealExport.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderView();
    await table();
    await user.click(
      screen.getByRole('button', {
        name: /^Delete week-2\.csv \(Dec 1\d, 2026/,
      })
    );
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Delete this export?');
    expect(dialog).toHaveTextContent(
      'Its 3 deals are deleted from NorthGTM. Digests made from it keep their figures.'
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Delete export' })
    );
    expect(api.deleteDealExport).toHaveBeenCalledWith('export-2');
    await waitFor(() =>
      expect(screen.queryByText('week-2.csv')).not.toBeInTheDocument()
    );
    expect(screen.getByText('Export deleted.')).toBeInTheDocument();
    await waitFor(() =>
      expect(document.activeElement).toHaveAccessibleName(/^Delete HubSpot \(/)
    );
  });

  it('opens the start dialog with the row’s export chosen', async () => {
    const user = userEvent.setup();
    renderView();
    const rows = within(await table()).getAllByRole('row');
    await user.click(
      within(rows[3]).getByRole('button', { name: 'Run digest' })
    );
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByRole('combobox')).toHaveTextContent(
        /week-1\.csv · .* · 2 deals/
      )
    );
    expect(dialog).toHaveTextContent(
      'No earlier export from this source to compare with.'
    );
  });
});

function csvFile(content: string, name = 'week-2.csv'): File {
  const bytes = new TextEncoder().encode(content);
  const file = new File([bytes], name, { type: 'text/csv' });
  Object.defineProperty(file, 'arrayBuffer', {
    value: async () => bytes.slice().buffer,
  });
  return file;
}

const HEADER = {
  headers: ['Record ID', 'Deal Name', 'Deal Stage', 'Amount', 'Close Date'],
  rows: 3,
  proposed: {
    deal_id: 'Record ID',
    name: 'Deal Name',
    stage: 'Deal Stage',
    amount: 'Amount',
    close_date: 'Close Date',
  },
  date_order_columns: [] as string[],
};

function CsvHarness({
  onLoaded = vi.fn(),
  onMarkStages = vi.fn(),
}: {
  onLoaded?: () => void;
  onMarkStages?: () => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <LoadDealsCsvDialog
      open={open}
      onOpenChange={setOpen}
      spaceId="space_a"
      onLoaded={onLoaded}
      onMarkStages={onMarkStages}
    />
  );
}

async function toColumns(header = HEADER) {
  api.readDealCsvHeader.mockResolvedValue(header);
  const user = userEvent.setup();
  render(<CsvHarness />);
  const dialog = screen.getByRole('dialog', {
    name: 'Load deals from a CSV file',
  });
  expect(dialog).toHaveTextContent(
    'A CSV export of your deals with a header row: at most 2 MB and 5,000 rows.'
  );
  await user.upload(
    dialog.querySelector('input[type="file"]') as HTMLInputElement,
    csvFile('Record ID,Deal Name\n')
  );
  await user.click(within(dialog).getByRole('button', { name: 'Next' }));
  await within(dialog).findByRole('combobox', { name: 'Deal ID' });
  return { user, dialog };
}

describe('LoadDealsCsvDialog', () => {
  it('reads the header, proposes columns and loads the file', async () => {
    api.loadDealCsv.mockResolvedValue({
      export: WEEK_2,
      skipped: [{ row: 4, reason: 'repeat', value: null, repeats_row: 2 }],
      new_stages: 2,
    });
    const { user, dialog } = await toColumns();
    expect(api.readDealCsvHeader).toHaveBeenCalledWith(
      'space_a',
      'Record ID,Deal Name\n'
    );
    expect(
      within(dialog).getByRole('combobox', { name: 'Close date' })
    ).toHaveTextContent('Close Date');
    expect(
      within(dialog).getByRole('combobox', { name: 'Pipeline (optional)' })
    ).toHaveTextContent('None');
    expect(
      within(dialog).queryByRole('combobox', { name: 'Date order' })
    ).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Load' }));
    expect(api.loadDealCsv).toHaveBeenCalledWith('space_a', {
      text: 'Record ID,Deal Name\n',
      file_name: 'week-2.csv',
      loaded_by: 'local-user',
      mapping: {
        ...HEADER.proposed,
        pipeline: null,
        currency: null,
        date_order: null,
      },
    });
    expect(
      await within(dialog).findByText('Loaded 3 deals in 1 pipeline.')
    ).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Skipped 1 row.');
    expect(dialog).toHaveTextContent('Row 4: Same deal ID as row 2');
    expect(dialog).toHaveTextContent(
      'Found 2 stages not marked yet. Until you mark them, they count as open.'
    );
    expect(
      within(dialog).getByRole('button', { name: 'Mark stages' })
    ).toBeInTheDocument();
  });

  it('asks for the date order only when the close dates read both ways', async () => {
    api.loadDealCsv.mockResolvedValue({
      export: WEEK_2,
      skipped: [],
      new_stages: 0,
    });
    const { user, dialog } = await toColumns({
      ...HEADER,
      date_order_columns: ['Close Date'],
    });
    const order = within(dialog).getByRole('combobox', { name: 'Date order' });
    expect(order).toHaveAccessibleDescription(
      'Every date in this file could be read either way.'
    );
    await user.click(within(dialog).getByRole('button', { name: 'Load' }));
    expect(api.loadDealCsv).not.toHaveBeenCalled();
    expect(dialog).toHaveTextContent('Choose the date order.');
    expect(order).toHaveFocus();
    await user.click(order);
    await user.click(
      await screen.findByRole('option', { name: 'Day first (31/12/2026)' })
    );
    await user.click(within(dialog).getByRole('button', { name: 'Load' }));
    expect(api.loadDealCsv.mock.calls[0][1].mapping.date_order).toBe(
      'day_first'
    );
  });

  it('refuses an empty field and a column used twice', async () => {
    const { user, dialog } = await toColumns({
      ...HEADER,
      proposed: { ...HEADER.proposed, amount: undefined } as never,
    });
    await user.click(within(dialog).getByRole('button', { name: 'Load' }));
    expect(dialog).toHaveTextContent('Choose the column for Amount.');
    const amount = within(dialog).getByRole('combobox', { name: 'Amount' });
    expect(amount).toHaveFocus();
    await user.click(amount);
    await user.click(await screen.findByRole('option', { name: 'Deal Name' }));
    await user.click(within(dialog).getByRole('button', { name: 'Load' }));
    expect(dialog).toHaveTextContent(
      'Deal Name is already used for Deal name.'
    );
    expect(api.loadDealCsv).not.toHaveBeenCalled();
  });

  it('says why a file was refused', async () => {
    api.readDealCsvHeader.mockRejectedValue(
      new GtmApiError('validation', 'too many rows', {
        status: 422,
        code: 'deal_csv_too_many_rows',
        rows: 6200,
      })
    );
    const user = userEvent.setup();
    render(<CsvHarness />);
    const dialog = screen.getByRole('dialog');
    await user.upload(
      dialog.querySelector('input[type="file"]') as HTMLInputElement,
      csvFile('a\n')
    );
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    expect(
      await within(dialog).findByText(
        'This file has 6200 rows. A deals export can have at most 5,000.'
      )
    ).toBeInTheDocument();
  });

  it('names the currencies of a mixed-currency file', async () => {
    api.loadDealCsv.mockRejectedValue(
      new GtmApiError('validation', 'mixed', {
        status: 422,
        code: 'mixed_currency',
        currencies: ['EUR', 'USD'],
      })
    );
    const { user, dialog } = await toColumns();
    await user.click(within(dialog).getByRole('button', { name: 'Load' }));
    expect(
      await within(dialog).findByText(
        'This file has amounts in 2 currencies: EUR, USD. Export one currency at a time.'
      )
    ).toBeInTheDocument();
  });
});

function aLoad(overrides: Partial<DealLoad> = {}): DealLoad {
  return {
    state: 'running',
    deals_read: 40,
    export: null,
    skipped: [],
    code: null,
    message: null,
    scope: null,
    currencies: [],
    ...overrides,
  };
}

function HubSpotHarness({ initial = null }: { initial?: DealLoad | null }) {
  const [load, setLoad] = useState<DealLoad | null>(initial);
  return (
    <LoadDealsHubSpotDialog
      open
      onOpenChange={() => undefined}
      spaceId="space_a"
      load={load}
      onFollow={setLoad}
      followError={null}
      lost={false}
    />
  );
}

describe('LoadDealsHubSpotDialog', () => {
  it('starts a load and shows its progress with Cancel', async () => {
    api.startDealLoad.mockResolvedValue(aLoad());
    api.cancelDealLoad.mockResolvedValue(aLoad({ state: 'cancelled' }));
    const user = userEvent.setup();
    render(<HubSpotHarness />);
    const dialog = screen.getByRole('dialog', {
      name: 'Load deals from HubSpot',
    });
    expect(dialog).toHaveTextContent(
      'Reads every deal in HubSpot: ID, name, pipeline, stage, amount, currency and close date. Nothing is written to HubSpot.'
    );
    await user.click(within(dialog).getByRole('button', { name: 'Load' }));
    expect(api.startDealLoad).toHaveBeenCalledWith('space_a', 'local-user');
    expect(
      await within(dialog).findByText('Reading deals… 40 so far')
    ).toBeInTheDocument();
    // Focus follows the swapped buttons instead of falling to the page.
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    expect(cancel).toHaveFocus();
    await user.click(cancel);
    expect(api.cancelDealLoad).toHaveBeenCalledWith('space_a');
    const load = await within(dialog).findByRole('button', { name: 'Load' });
    expect(load).toHaveFocus();
  });

  it('shows the finished load without a stage line', async () => {
    render(
      <HubSpotHarness
        initial={aLoad({ state: 'finished', deals_read: 104, export: HUBSPOT })}
      />
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Loaded 104 deals in 2 pipelines.');
    expect(dialog).not.toHaveTextContent('not marked yet');
  });

  it.each([
    [
      aLoad({
        state: 'failed',
        code: 'missing_scope',
        scope: 'crm.objects.deals.read',
      }),
      "The HubSpot key doesn't have the crm.objects.deals.read scope. Add it to the private app in HubSpot, then try again.",
    ],
    [
      aLoad({ state: 'failed', code: 'too_many_deals' }),
      'HubSpot has more than 5,000 deals. NorthGTM loads at most 5,000.',
    ],
    [
      aLoad({
        state: 'failed',
        code: 'mixed_currency',
        currencies: ['EUR', 'USD'],
      }),
      'HubSpot has deals in 2 currencies: EUR, USD. NorthGTM compares one currency; load a CSV export of one currency instead.',
    ],
  ])('says why a load failed', (load, text) => {
    render(<HubSpotHarness initial={load} />);
    expect(screen.getByRole('dialog')).toHaveTextContent(text);
  });
});

describe('DealStagesDialog', () => {
  const STAGES = {
    revision: 3,
    stages: [
      { pipeline: 'Sales', stage: 'Closed won', mark: 'won', marked: true },
      { pipeline: 'Sales', stage: 'Pilot', mark: 'open', marked: false },
      { pipeline: '', stage: 'Signed', mark: 'open', marked: false },
    ],
  };

  function renderStages(focusUnmarked = false) {
    const onSaved = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <DealStagesDialog
        open
        onOpenChange={onOpenChange}
        spaceId="space_a"
        focusUnmarked={focusUnmarked}
        onSaved={onSaved}
      />
    );
    return { onSaved, onOpenChange };
  }

  it('lists stages not marked yet first and focuses the first after Mark stages', async () => {
    api.getDealStages.mockResolvedValue(STAGES);
    renderStages(true);
    const dialog = await screen.findByRole('dialog', {
      name: 'Mark won and lost stages',
    });
    const pilot = await within(dialog).findByRole('combobox', {
      name: 'Pilot in Sales',
    });
    const selects = within(dialog).getAllByRole('combobox');
    expect(selects.map((select) => select.getAttribute('aria-label'))).toEqual([
      'Pilot in Sales',
      'Signed',
      'Closed won in Sales',
    ]);
    expect(dialog).toHaveTextContent('Not marked yet');
    await waitFor(() => expect(pilot).toHaveFocus());
  });

  it('saves every mark with the revision it read', async () => {
    api.getDealStages.mockResolvedValue(STAGES);
    api.saveDealStages.mockResolvedValue({ ...STAGES, revision: 4 });
    const user = userEvent.setup();
    const { onSaved, onOpenChange } = renderStages();
    const dialog = await screen.findByRole('dialog');
    await user.click(
      await within(dialog).findByRole('combobox', { name: 'Pilot in Sales' })
    );
    await user.click(await screen.findByRole('option', { name: 'Lost' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(api.saveDealStages).toHaveBeenCalledWith('space_a', 3, [
      { pipeline: 'Sales', stage: 'Closed won', mark: 'won' },
      { pipeline: 'Sales', stage: 'Pilot', mark: 'lost' },
      { pipeline: '', stage: 'Signed', mark: 'open' },
    ]);
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('asks to reload when the stages changed since they were read', async () => {
    api.getDealStages.mockResolvedValue(STAGES);
    api.saveDealStages.mockRejectedValue(
      new GtmApiError('conflict', 'changed', {
        status: 409,
        code: 'revision_conflict',
      })
    );
    const user = userEvent.setup();
    renderStages();
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('combobox', { name: 'Signed' });
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(
      await within(dialog).findByText(
        'The stages changed after you opened them. Reload to see the current marks.'
      )
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Reload' }));
    await waitFor(() => expect(api.getDealStages).toHaveBeenCalledTimes(2));
  });
});
