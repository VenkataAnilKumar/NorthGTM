// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { TriggerStatus, TriggerType, type Trigger } from '@/types';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api';
import { GtmApiError } from '../api';
import AccountsView from '../mocks/AccountsViewHarness';
import { sampleImportedAccount, sampleReviewView } from '../mocks/fixtures';
import type { Campaign, CampaignAccount, CampaignRun } from '../types';
import CampaignPage from './CampaignPage';
import CampaignRunDialog, { PREVIEW_DELAY_MS } from './CampaignRunDialog';
import CampaignsView from './CampaignsView';
import ReviewView from './ReviewView';

const toasts = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  message: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: toasts }));

// Accounts reads stored contacts and HubSpot imports; no Brain runs in tests.
vi.mock('@/api/http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/http')>()),
  fetchGet: vi.fn(async () => []),
}));

// Radix Select reads these; jsdom doesn't have them.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.scrollIntoView ??= () => undefined;

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api')>();
  return {
    ...actual,
    listCampaigns: vi.fn(),
    createCampaign: vi.fn(),
    countSpaceAccounts: vi.fn(),
    getCampaign: vi.fn(),
    renameCampaign: vi.fn(),
    deleteCampaign: vi.fn(),
    listCampaignAccounts: vi.fn(),
    addCampaignAccounts: vi.fn(),
    removeCampaignAccount: vi.fn(),
    previewCampaignRun: vi.fn(),
    startCampaignRun: vi.fn(),
    pauseCampaignRun: vi.fn(),
    resumeCampaignRun: vi.fn(),
    cancelCampaignRun: vi.fn(),
  };
});

// The delete dialog has its own tests; here, what the selection asks it to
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
        <button
          type="button"
          onClick={() =>
            onDeleted({
              accounts: 2,
              runs: 0,
              drafts: 0,
              contacts: 0,
              sessions: 0,
            })
          }
        >
          Confirm delete
        </button>
      </div>
    ) : null,
}));

// Schedules come from the local server; none unless a test adds them.
const triggerApi = vi.hoisted(() => ({
  proxyFetchSpaceTriggers: vi.fn(),
  proxyFetchExecutions: vi.fn(),
  proxyDeleteTrigger: vi.fn(),
}));
vi.mock('@/service/triggerApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/service/triggerApi')>()),
  ...triggerApi,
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

const MODEL = {
  model_platform: 'openai',
  model_type: 'gpt-test',
  api_key: 'k',
  api_url: '',
};
vi.mock('../modelSettings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../modelSettings')>()),
  resolveModelSettings: vi.fn(async () => MODEL),
}));
vi.mock('../searchSettings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../searchSettings')>()),
  resolveSearchSettings: vi.fn(async () => null),
  useSearchConfigured: () => true,
}));

const COUNTS = {
  waiting: 0,
  researching: 0,
  in_review: 0,
  approved: 0,
  rejected: 0,
  failed: 0,
  cancelled: 0,
  no_match: 0,
};

function campaignRun(overrides: Partial<CampaignRun> = {}): CampaignRun {
  return {
    id: 'crun-1',
    campaign_id: 'camp-1',
    campaign_name: 'Q1 logistics',
    space_id: 'space_a',
    playbook_id: 'account-outreach',
    state: 'running',
    paused_by: null,
    model_platform: 'openai',
    model_type: 'gpt-test',
    created_at: '2026-12-16T09:00:00Z',
    updated_at: '2026-12-16T09:00:00Z',
    ended_at: null,
    counts: { ...COUNTS },
    done: 0,
    total: 0,
    ...overrides,
  };
}

function campaign(overrides: Partial<Campaign> = {}): Campaign {
  return {
    id: 'camp-1',
    space_id: 'space_a',
    name: 'Q1 logistics',
    created_at: '2026-12-16T08:00:00Z',
    updated_at: '2026-12-16T08:00:00Z',
    accounts: 2,
    latest_run: null,
    ...overrides,
  };
}

function row(
  domain: string,
  overrides: Partial<CampaignAccount> = {}
): CampaignAccount {
  return {
    domain,
    added_at: '2026-12-16T08:00:00Z',
    state: 'not_run',
    contact: null,
    run_id: null,
    reason: null,
    ...overrides,
  };
}

beforeEach(() => {
  triggerApi.proxyFetchSpaceTriggers
    .mockReset()
    .mockResolvedValue({ items: [] });
  triggerApi.proxyFetchExecutions.mockReset().mockResolvedValue([]);
  triggerApi.proxyDeleteTrigger.mockReset().mockResolvedValue(undefined);
  vi.clearAllMocks();
  vi.mocked(api.listCampaigns).mockResolvedValue([]);
  vi.mocked(api.countSpaceAccounts).mockResolvedValue(3);
});

describe('CampaignsView', () => {
  const props = {
    spaceId: 'space_a',
    readOnly: false,
    loading: false,
    error: null,
    onRetry: vi.fn(),
    onCreated: vi.fn(),
    onOpenCampaign: vi.fn(),
    onOpenAccounts: vi.fn(),
  };

  it('lists campaigns with the state of their latest run', () => {
    render(
      <CampaignsView
        {...props}
        campaigns={[
          campaign({ id: 'a', name: 'Not yet' }),
          campaign({
            id: 'b',
            name: 'Going',
            latest_run: campaignRun({ done: 3, total: 10 }),
          }),
          campaign({
            id: 'c',
            name: 'Stopped',
            latest_run: campaignRun({ state: 'paused', paused_by: 'restart' }),
          }),
        ]}
      />
    );
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Not run');
    expect(rows[2]).toHaveTextContent('Running: 3 of 10');
    expect(rows[3]).toHaveTextContent('Paused: NorthGTM restarted.');
  });

  it('offers New campaign and Open Accounts when there are none', () => {
    render(<CampaignsView {...props} campaigns={[]} />);
    expect(
      screen.getByRole('heading', { name: 'No campaigns yet' })
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'New campaign' })
    ).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Open Accounts' })
    ).toBeInTheDocument();
  });

  it('says a read-only Space can’t change its campaigns and offers no New campaign', () => {
    render(<CampaignsView {...props} readOnly campaigns={[campaign()]} />);
    expect(
      screen.getByText(
        "This Space is read-only, so its campaigns can't be changed."
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New campaign' })).toBeNull();
  });

  it('creates a campaign, and says when the name is taken', async () => {
    const onCreated = vi.fn();
    vi.mocked(api.createCampaign)
      .mockRejectedValueOnce(
        new GtmApiError('conflict', 'taken', {
          status: 409,
          code: 'name_taken',
        })
      )
      .mockResolvedValueOnce({
        campaign: campaign({ name: 'Q2' }),
        added: 0,
        already: 0,
      });
    render(
      <CampaignsView
        {...props}
        campaigns={[campaign()]}
        onCreated={onCreated}
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'New campaign' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Create' })
    );
    expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByRole('textbox'), 'Q1 Logistics');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Create' })
    );
    expect(
      await within(dialog).findByText(
        'Q1 Logistics is already a campaign in this Space.'
      )
    ).toBeInTheDocument();
    await userEvent.clear(within(dialog).getByRole('textbox'));
    await userEvent.type(within(dialog).getByRole('textbox'), 'Q2');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Create' })
    );
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(api.createCampaign).toHaveBeenLastCalledWith('space_a', 'Q2');
  });
});

describe('AccountsView campaign ticks', () => {
  function accountsElement(overrides = {}) {
    return (
      <AccountsView
        runs={[]}
        importedAccounts={[
          sampleImportedAccount({ domain: 'a.example' }),
          sampleImportedAccount({ domain: 'b.example' }),
        ]}
        hasSpace
        spaceId="space_a"
        loading={false}
        error={null}
        onRetry={vi.fn()}
        onResearch={vi.fn(async () => undefined)}
        onCancel={vi.fn(async () => undefined)}
        onOpenAccount={vi.fn()}
        onImport={vi.fn()}
        onUndoImport={vi.fn()}
        onRemoveAccount={vi.fn(async () => undefined)}
        canAddToCampaign
        onOpenCampaign={vi.fn()}
        {...overrides}
      />
    );
  }
  function accounts(overrides = {}) {
    return render(accountsElement(overrides));
  }

  it('has no ticks without campaign rights', () => {
    accounts({ canAddToCampaign: false });
    expect(screen.queryByRole('checkbox')).toBeNull();
    // A read-only Space offers no delete either (D-13).
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('deletes the ticked accounts, then clears the selection (D-2)', async () => {
    accounts();
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Select a.example' })
    );
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Select b.example' })
    );
    const remove = screen.getByRole('button', { name: 'Delete' });
    // Delete comes before Add to campaign, the bar's primary action.
    expect(remove.nextElementSibling).toBe(
      screen.getByRole('button', { name: 'Add to campaign' })
    );
    await userEvent.click(remove);
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete 2 accounts?',
    });
    expect(within(dialog).getByTestId('delete-target')).toHaveTextContent(
      JSON.stringify({
        space_id: 'space_a',
        domains: ['a.example', 'b.example'],
      })
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Confirm delete' })
    );
    expect(await screen.findByText('2 accounts deleted')).toBeInTheDocument();
    expect(screen.queryByText('2 selected')).toBeNull();
  });

  it('deletes every account Select all chose, less the unticked ones', async () => {
    accounts();
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Select a.example' })
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Select all 3 accounts' })
    );
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Select a.example' })
    );
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete 2 accounts?',
    });
    expect(within(dialog).getByTestId('delete-target')).toHaveTextContent(
      JSON.stringify({
        space_id: 'space_a',
        all_in_space: true,
        except_domains: ['a.example'],
      })
    );
  });

  it('ticks rows, offers Select all with the Brain’s count, and adds them to a new campaign', async () => {
    vi.mocked(api.createCampaign).mockResolvedValue({
      campaign: campaign({ name: 'Q1' }),
      added: 2,
      already: 1,
    });
    accounts();
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Select a.example' })
    );
    expect(screen.getAllByText('1 selected').length).toBeGreaterThan(0);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Select all 3 accounts' })
    );
    expect(screen.getAllByText('3 selected').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('checkbox', { name: 'Select the 2 accounts shown' })
    ).toBeChecked();
    await userEvent.click(
      screen.getByRole('button', { name: 'Add to campaign' })
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Add 3 accounts to a campaign',
    });
    await userEvent.type(within(dialog).getByRole('textbox'), 'Q1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(api.createCampaign).toHaveBeenCalledWith('space_a', 'Q1', {
        all_in_space: true,
      })
    );
    expect(toasts.success).toHaveBeenCalledWith(
      'Added 2 accounts to Q1.',
      expect.objectContaining({ description: '1 was already in it.' })
    );
    expect(screen.queryByText('3 selected')).toBeNull();
  });

  it('leaves out a row unticked after Select all, keeping the rest of the Space', async () => {
    vi.mocked(api.createCampaign).mockResolvedValue({
      campaign: campaign({ name: 'Q1' }),
      added: 2,
      already: 0,
    });
    accounts();
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Select a.example' })
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Select all 3 accounts' })
    );
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Select a.example' })
    );
    // 3 in the Space, 2 shown: unticking one leaves 2, not 1.
    expect(screen.getAllByText('2 selected').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('checkbox', { name: 'Select a.example' })
    ).not.toBeChecked();
    expect(
      screen.getByRole('button', { name: 'Select all 3 accounts' })
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Add to campaign' })
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Add 2 accounts to a campaign',
    });
    await userEvent.type(within(dialog).getByRole('textbox'), 'Q1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(api.createCampaign).toHaveBeenCalledWith('space_a', 'Q1', {
        all_in_space: true,
        except_domains: ['a.example'],
      })
    );
  });

  it('selects every account the search found, and clears ticks when the search changes', async () => {
    vi.mocked(api.countSpaceAccounts).mockResolvedValue(2);
    vi.mocked(api.createCampaign).mockResolvedValue({
      campaign: campaign({ name: 'Q1' }),
      added: 2,
      already: 0,
    });
    const view = accounts({ query: 'example' });
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Select a.example' })
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Select all 2 found' })
    );
    expect(api.countSpaceAccounts).toHaveBeenLastCalledWith(
      'space_a',
      'example'
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Add to campaign' })
    );
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox'), 'Q1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(api.createCampaign).toHaveBeenCalledWith('space_a', 'Q1', {
        all_in_space: true,
        q: 'example',
      })
    );

    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Select b.example' })
    );
    expect(screen.getAllByText('1 selected').length).toBeGreaterThan(0);
    view.rerender(accountsElement({ query: 'b.ex' }));
    expect(screen.queryByText('1 selected')).toBeNull();
    expect(screen.getByText('Selection cleared')).toBeInTheDocument();
  });

  it('keeps Add off when the campaign would pass 1,000 accounts', async () => {
    vi.mocked(api.listCampaigns).mockResolvedValue([
      campaign({ name: 'Big', accounts: 999 }),
    ]);
    vi.mocked(api.addCampaignAccounts).mockRejectedValue(
      Object.assign(
        new GtmApiError('conflict', 'full', {
          status: 409,
          code: 'campaign_full',
        }),
        { full: { current: 999, adding: 2 } }
      )
    );
    accounts();
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Select the 2 accounts shown' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Add to campaign' })
    );
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(api.listCampaigns).toHaveBeenCalled());
    await userEvent.click(within(dialog).getByRole('combobox'));
    await userEvent.click(await screen.findByRole('option', { name: 'Big' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(
      await within(dialog).findByText(
        'A campaign holds at most 1000 accounts. Big has 999; adding 2 makes 1001.'
      )
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add' })).toBeDisabled();
  });

  it('says removing an account also takes it out of its campaigns', async () => {
    accounts({
      canAddToCampaign: false,
      importedAccounts: [
        sampleImportedAccount({ domain: 'a.example', campaigns: 2 }),
      ],
    });
    await userEvent.click(
      screen.getByRole('button', { name: /Remove a\.example/ })
    );
    expect(
      await screen.findByText(/It's also removed from 2 campaigns\./)
    ).toBeInTheDocument();
  });
});

describe('CampaignPage', () => {
  function page(overrides = {}) {
    const props = {
      campaignId: 'camp-1',
      readOnly: false,
      onBack: vi.fn(),
      onOpenAccount: vi.fn(),
      onOpenAccounts: vi.fn(),
      onOpenReview: vi.fn(),
      onDeleted: vi.fn(),
      onChanged: vi.fn(),
      ...overrides,
    };
    render(<CampaignPage {...props} />);
    return props;
  }

  it('shows the run summary, its eight counts and each account’s state', async () => {
    vi.mocked(api.getCampaign).mockResolvedValue(
      campaign({
        latest_run: campaignRun({
          counts: { ...COUNTS, in_review: 4, waiting: 2, failed: 1 },
        }),
      })
    );
    vi.mocked(api.listCampaignAccounts).mockResolvedValue({
      accounts: [
        row('a.example', {
          state: 'in_review',
          contact: { name: 'Dana Lee', title: 'Head of Ops' },
        }),
        row('b.example', { state: 'failed', reason: 'The site timed out.' }),
      ],
      total: 2,
      next_after: null,
    });
    const props = page();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Q1 logistics' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Waiting for a free run slot.')
    ).toBeInTheDocument();
    expect(screen.getByText('No matching contact')).toBeInTheDocument();
    expect(screen.getByText('Dana Lee · Head of Ops')).toBeInTheDocument();
    expect(screen.getByText('Failed: The site timed out.')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Open the 4 drafts in Review' })
    );
    expect(props.onOpenReview).toHaveBeenCalledWith('camp-1');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Run playbook' })).toBeNull();
  });

  it('removes an account without asking and moves focus to the next row', async () => {
    vi.mocked(api.getCampaign).mockResolvedValue(campaign());
    vi.mocked(api.listCampaignAccounts)
      .mockResolvedValueOnce({
        accounts: [row('a.example'), row('b.example')],
        total: 2,
        next_after: null,
      })
      .mockResolvedValue({
        accounts: [row('b.example')],
        total: 1,
        next_after: null,
      });
    vi.mocked(api.removeCampaignAccount).mockResolvedValue(undefined);
    page();
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Remove a.example from Q1 logistics',
      })
    );
    expect(api.removeCampaignAccount).toHaveBeenCalledWith(
      'camp-1',
      'a.example'
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', {
          name: 'Remove b.example from Q1 logistics',
        })
      ).toHaveFocus()
    );
    expect(
      screen.getByText('Removed a.example from Q1 logistics.')
    ).toBeInTheDocument();
  });

  it('asks before cancelling a run, says what stops and focuses the summary', async () => {
    vi.mocked(api.getCampaign)
      .mockResolvedValueOnce(
        campaign({
          latest_run: campaignRun({
            counts: { ...COUNTS, waiting: 5, researching: 1 },
          }),
        })
      )
      .mockResolvedValue(
        campaign({ latest_run: campaignRun({ state: 'cancelled' }) })
      );
    vi.mocked(api.listCampaignAccounts).mockResolvedValue({
      accounts: [],
      total: 0,
      next_after: null,
    });
    vi.mocked(api.cancelCampaignRun).mockResolvedValue(campaignRun());
    page();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cancel run' })
    );
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(
      "5 accounts waiting won't run. 1 run in progress is cancelled. Drafts already in Review stay."
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel run' })
    );
    await waitFor(() =>
      expect(api.cancelCampaignRun).toHaveBeenCalledWith('crun-1')
    );
    // The Cancel run button is gone once the run ends; focus goes to the summary.
    expect(
      await screen.findByText('Campaign run cancelled.')
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toHaveAttribute('tabindex', '-1')
    );
  });

  it('keeps focus on the Pause button when it becomes Resume', async () => {
    vi.mocked(api.getCampaign)
      .mockResolvedValueOnce(campaign({ latest_run: campaignRun() }))
      .mockResolvedValue(
        campaign({ latest_run: campaignRun({ state: 'paused' }) })
      );
    vi.mocked(api.listCampaignAccounts).mockResolvedValue({
      accounts: [],
      total: 0,
      next_after: null,
    });
    vi.mocked(api.pauseCampaignRun).mockResolvedValue(
      campaignRun({ state: 'paused' })
    );
    page();
    await userEvent.click(await screen.findByRole('button', { name: 'Pause' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Resume' })).toHaveFocus()
    );
    expect(screen.getByText('Campaign run paused.')).toBeInTheDocument();
  });

  it('after a restart, says Resume uses the model now selected and resumes with it', async () => {
    vi.mocked(api.getCampaign).mockResolvedValue(
      campaign({
        latest_run: campaignRun({ state: 'paused', paused_by: 'restart' }),
      })
    );
    vi.mocked(api.listCampaignAccounts).mockResolvedValue({
      accounts: [],
      total: 0,
      next_after: null,
    });
    vi.mocked(api.resumeCampaignRun).mockResolvedValue(campaignRun());
    page();
    expect(
      await screen.findByText(
        'NorthGTM restarted, so this run is paused. Resume uses the model now selected: OpenAI · gpt-test.'
      )
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await waitFor(() =>
      expect(api.resumeCampaignRun).toHaveBeenCalledWith('crun-1', MODEL, null)
    );
  });

  it('returns focus to Campaign actions after Rename closes', async () => {
    vi.mocked(api.getCampaign).mockResolvedValue(campaign());
    vi.mocked(api.listCampaignAccounts).mockResolvedValue({
      accounts: [],
      total: 0,
      next_after: null,
    });
    page();
    const actions = await screen.findByRole('button', {
      name: 'Campaign actions',
    });
    await userEvent.click(actions);
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Rename' })
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(actions).toHaveFocus());
  });

  it('returns focus to Campaign actions after Delete is cancelled', async () => {
    vi.mocked(api.getCampaign).mockResolvedValue(campaign());
    vi.mocked(api.listCampaignAccounts).mockResolvedValue({
      accounts: [],
      total: 0,
      next_after: null,
    });
    page();
    const actions = await screen.findByRole('button', {
      name: 'Campaign actions',
    });
    await userEvent.click(actions);
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Delete campaign' })
    );
    const confirm = await screen.findByRole('alertdialog');
    await userEvent.click(
      within(confirm).getByRole('button', { name: 'Cancel' })
    );
    await waitFor(() => expect(actions).toHaveFocus());
  });

  function scheduleOf(id: number, campaignId = 'camp-1'): Trigger {
    return {
      id,
      user_id: '1',
      name: `Weekly ${id}`,
      trigger_type: TriggerType.Schedule,
      status: TriggerStatus.Active,
      is_single_execution: false,
      custom_cron_expression: '0 9 * * 1',
      space_id: 'space_a',
      project_id: null,
      created_at: `2026-12-1${id}T08:00:00Z`,
      config: {
        timezone: 'UTC',
        max_failure_count: 3,
        gtm: {
          kind: 'campaign_run',
          campaign_id: campaignId,
          run: {
            playbook_id: 'account-outreach',
            persona: 'VP Sales',
            angle: '',
            title_words: 'sales',
            seniority: 'director',
            scope: 'without_draft',
          },
        },
      },
    };
  }

  async function confirmDelete() {
    await userEvent.click(
      await screen.findByRole('button', { name: 'Campaign actions' })
    );
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Delete campaign' })
    );
    return screen.findByRole('alertdialog');
  }

  it('deletes the campaign’s schedules first, and says so', async () => {
    vi.mocked(api.getCampaign).mockResolvedValue(campaign());
    vi.mocked(api.listCampaignAccounts).mockResolvedValue({
      accounts: [],
      total: 0,
      next_after: null,
    });
    vi.mocked(api.deleteCampaign).mockResolvedValue(undefined as never);
    triggerApi.proxyFetchSpaceTriggers.mockResolvedValue({
      items: [scheduleOf(1), scheduleOf(2), scheduleOf(3, 'camp-2')],
    });
    const props = page();
    await screen.findByRole('table', { name: 'Schedules' });

    const confirm = await confirmDelete();
    expect(
      within(confirm).getByText(/Its 2 schedules are deleted too\./)
    ).toBeInTheDocument();
    await userEvent.click(
      within(confirm).getByRole('button', { name: 'Delete campaign' })
    );

    await waitFor(() => expect(props.onDeleted).toHaveBeenCalled());
    expect(triggerApi.proxyDeleteTrigger.mock.calls).toEqual([[1], [2]]);
    expect(
      triggerApi.proxyDeleteTrigger.mock.invocationCallOrder[1]
    ).toBeLessThan(vi.mocked(api.deleteCampaign).mock.invocationCallOrder[0]);
  });

  it('keeps the campaign when a schedule can’t be deleted', async () => {
    vi.mocked(api.getCampaign).mockResolvedValue(campaign());
    vi.mocked(api.listCampaignAccounts).mockResolvedValue({
      accounts: [],
      total: 0,
      next_after: null,
    });
    triggerApi.proxyFetchSpaceTriggers.mockResolvedValue({
      items: [scheduleOf(1)],
    });
    triggerApi.proxyDeleteTrigger.mockRejectedValue(
      new Error('Server unavailable')
    );
    const props = page();
    await screen.findByRole('table', { name: 'Schedules' });

    const confirm = await confirmDelete();
    await userEvent.click(
      within(confirm).getByRole('button', { name: 'Delete campaign' })
    );

    expect(await screen.findByText(/Server unavailable/)).toBeInTheDocument();
    expect(api.deleteCampaign).not.toHaveBeenCalled();
    expect(props.onDeleted).not.toHaveBeenCalled();
  });

  it('shows no actions in a read-only Space', async () => {
    vi.mocked(api.getCampaign).mockResolvedValue(campaign());
    vi.mocked(api.listCampaignAccounts).mockResolvedValue({
      accounts: [row('a.example')],
      total: 1,
      next_after: null,
    });
    page({ readOnly: true });
    await screen.findByRole('heading', { level: 2, name: 'Q1 logistics' });
    expect(screen.queryByRole('button', { name: 'Run playbook' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Campaign actions' })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull();
  });
});

describe('CampaignRunDialog', () => {
  it('previews the matches after the title words change and starts the run', async () => {
    vi.mocked(api.previewCampaignRun).mockImplementation(async (_id, words) =>
      words.includes('Ops')
        ? {
            total: 3,
            matched: 2,
            unmatched: 1,
            researched_before: 1,
            without_draft: 3,
            slots: 1,
          }
        : {
            total: 3,
            matched: 0,
            unmatched: 3,
            researched_before: 1,
            without_draft: 3,
            slots: 1,
          }
    );
    vi.mocked(api.startCampaignRun).mockResolvedValue(campaignRun());
    const onStarted = vi.fn();
    render(
      <CampaignRunDialog
        open
        onOpenChange={vi.fn()}
        campaign={campaign({ accounts: 3 })}
        defaults={{ persona: 'Head of Operations', angle: '' }}
        onStarted={onStarted}
        onStartedClose={() => {}}
      />
    );
    const words = screen.getByRole('textbox', { name: 'Title words' });
    await userEvent.type(words, 'Sales');
    expect(
      await screen.findByText(
        'No account has a matching contact. Try other title words.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start 0 runs' })).toBeDisabled();
    await userEvent.clear(words);
    await userEvent.type(words, 'Ops, RevOps');
    expect(
      await screen.findByText('2 of 3 accounts have a matching contact.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('1 will be listed as No matching contact.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('1 was researched before; it gets a new run.')
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Starts 2 runs on OpenAI · gpt-test, 1 at a time. With a cloud model, each run is paid like one you start yourself.'
      )
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start 2 runs' }));
    await waitFor(() => expect(onStarted).toHaveBeenCalled());
    expect(api.startCampaignRun).toHaveBeenCalledWith('camp-1', {
      playbook_id: 'account-outreach',
      persona: 'Head of Operations',
      angle: '',
      title_words: 'Ops, RevOps',
      seniority: 'director',
      scope: 'all',
      model: MODEL,
    });
  });

  it('waits before asking for a preview', async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(api.previewCampaignRun).mockResolvedValue({
        total: 1,
        matched: 1,
        unmatched: 0,
        researched_before: 0,
        without_draft: 1,
        slots: 1,
      });
      render(
        <CampaignRunDialog
          open
          onOpenChange={vi.fn()}
          campaign={campaign()}
          onStarted={vi.fn()}
          onStartedClose={vi.fn()}
        />
      );
      expect(api.previewCampaignRun).not.toHaveBeenCalled();
      await act(async () => {
        vi.advanceTimersByTime(PREVIEW_DELAY_MS);
      });
      expect(api.previewCampaignRun).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('ReviewView campaigns', () => {
  const handlers = {
    onStatusChange: vi.fn(),
    loading: false,
    error: null,
    onRetry: vi.fn(),
    onApprove: vi.fn(),
    onReject: vi.fn(),
    onSaveEdit: vi.fn(),
    onDiscardEdit: vi.fn(),
  };

  it('names each draft’s campaign, or says it was deleted', () => {
    const fromCampaign = { ...sampleReviewView(), campaign_id: 'camp-1' };
    const fromDeleted = {
      ...sampleReviewView(),
      item: { ...sampleReviewView().item, id: 'item-2' },
      campaign_id: 'gone',
    };
    render(
      <ReviewView
        {...handlers}
        status="pending"
        items={[fromCampaign, fromDeleted]}
        campaigns={[campaign()]}
        onCampaignChange={vi.fn()}
      />
    );
    expect(screen.getByText('Campaign: Q1 logistics')).toBeInTheDocument();
    expect(screen.getByText('Campaign deleted')).toBeInTheDocument();
  });

  it('offers more drafts without a campaign filter too, and focuses the first new one', async () => {
    const first = sampleReviewView();
    const second = {
      ...sampleReviewView(),
      item: { ...sampleReviewView().item, id: 'item-2' },
    };
    // The Brain's answer arrives before Show more finishes.
    const onShowMore = vi.fn(async () => {
      view.rerender(
        <ReviewView {...handlers} status="approved" items={[first, second]} />
      );
    });
    const view = render(
      <ReviewView
        {...handlers}
        status="approved"
        items={[first]}
        moreCount={1}
        onShowMore={onShowMore}
      />
    );
    expect(screen.queryByText(/Showing the newest/)).toBeNull();
    await userEvent.click(
      screen.getByRole('button', { name: 'Show 1 more draft' })
    );
    expect(onShowMore).toHaveBeenCalled();
    const cards = screen
      .getByRole('list', { name: 'Review' })
      .querySelectorAll(':scope > li');
    await waitFor(() => expect(cards[1].querySelector('h3')).toHaveFocus());
  });

  it('offers more drafts of the filtered campaign', async () => {
    const onShowMore = vi.fn(async () => undefined);
    render(
      <ReviewView
        {...handlers}
        status="pending"
        items={[{ ...sampleReviewView(), campaign_id: 'camp-1' }]}
        campaigns={[campaign()]}
        campaign="camp-1"
        onCampaignChange={vi.fn()}
        moreCount={150}
        onShowMore={onShowMore}
      />
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Show 100 more drafts' })
    );
    expect(onShowMore).toHaveBeenCalled();
  });

  it('says when the filtered campaign has no drafts here', () => {
    render(
      <ReviewView
        {...handlers}
        status="approved"
        items={[]}
        campaigns={[campaign()]}
        campaign="camp-1"
        onCampaignChange={vi.fn()}
      />
    );
    expect(
      screen.getByRole('heading', { name: 'No drafts from Q1 logistics here.' })
    ).toBeInTheDocument();
  });
});
