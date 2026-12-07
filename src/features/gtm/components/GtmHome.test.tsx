// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  listRuns: vi.fn(),
  startRun: vi.fn(),
  listReviewItems: vi.fn(),
  approveReviewItem: vi.fn(),
  rejectReviewItem: vi.fn(),
  cancelRun: vi.fn(),
  getSpaceSettings: vi.fn(),
}));
vi.mock('../api', async () => ({
  ...(await vi.importActual<typeof import('../api')>('../api')),
  ...api,
}));
const model = vi.hoisted(() => ({ resolveModelSettings: vi.fn() }));
vi.mock('../modelSettings', async () => ({
  ...(await vi.importActual<typeof import('../modelSettings')>(
    '../modelSettings'
  )),
  ...model,
}));

vi.mock('@/hooks/useConfiguredModels', () => ({
  useConfiguredModels: () => ({
    records: [],
    loading: false,
    error: false,
    refresh: async () => undefined,
  }),
}));

import type { Space } from '@/store/spaceStore';
import { GtmApiError } from '../api';
import {
  IDLE_POLL_INTERVAL_MS,
  RUN_POLL_INTERVAL_MS,
  useGtmRuns,
  useReviewItems,
} from '../hooks';
import { FAILING_CHECKS, sampleReviewView, sampleRun } from '../mocks/fixtures';
import { useGtmOnboardingStore } from '../onboarding';
import type { ReviewItemView, RunRecord, SpaceSettingsRecord } from '../types';
import GtmHome, { HOME_LIST_LIMIT } from './GtmHome';
import GtmWorkspace from './GtmWorkspace';

beforeEach(() => {
  useGtmOnboardingStore.setState({ status: 'new' });
  Object.values(api).forEach((mock) => mock.mockReset());
  model.resolveModelSettings.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
});

type HomeProps = Parameters<typeof GtmHome>[0];

function home(overrides: Partial<HomeProps> = {}) {
  const props: HomeProps = {
    runs: [],
    runsLoading: false,
    runsError: null,
    onRetryRuns: vi.fn(),
    pendingReview: [],
    pendingReviewLoading: false,
    pendingReviewError: null,
    onRetryPendingReview: vi.fn(),
    onStartResearch: vi.fn(),
    onOpenReview: vi.fn(),
    onOpenAccounts: vi.fn(),
    onOpenAccount: vi.fn(),
    ...overrides,
  };
  const view = render(<GtmHome {...props} />);
  return { ...view, props };
}

const section = (name: RegExp | string) => screen.getByRole('region', { name });

const running = (domain: string, created = '2026-12-03T08:00:00Z') =>
  sampleRun({ domain, state: 'running', result: null, created_at: created });

/** A run without a company domain: Home has work but lists none of it. */
const UNLISTED_RUN = sampleRun({ domain: '' });

describe('GtmHome sections', () => {
  it('shows what needs a decision, what is researching and recent accounts', () => {
    home({
      runs: [sampleRun(), running('gamma.example')],
      pendingReview: [
        sampleReviewView(FAILING_CHECKS),
        sampleReviewView(undefined, { id: 'item-2' }),
      ],
    });

    const review = section('Needs review (2)');
    const rows = within(review).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('acme.example');
    expect(rows[0]).toHaveTextContent('Faster dispatch at Acme');
    expect(rows[0]).toHaveTextContent('Failed');
    expect(rows[0]).toHaveTextContent('1 check failed');
    expect(rows[1]).toHaveTextContent('Passed');
    expect(rows[1]).toHaveTextContent('Ready to approve');

    const researching = section('Researching (1)');
    expect(within(researching).getByRole('listitem')).toHaveTextContent(
      /gamma\.example.*Researching.*Started/
    );

    const recent = section('Recent accounts');
    const accountRows = within(recent).getAllByRole('listitem');
    expect(accountRows).toHaveLength(2);
    // Newest first; a completed account shows what its brief holds.
    expect(accountRows[0]).toHaveTextContent('gamma.example');
    expect(accountRows[1]).toHaveTextContent(
      'acme.exampleCompletedClaims: 2 · Unknowns: 1'
    );

    expect(
      screen.getByRole('region', { name: 'Start from a playbook' })
    ).toBeInTheDocument();
  });

  it('uses one section heading level under the page title', () => {
    home({ runs: [UNLISTED_RUN] });
    const headings = screen.getAllByRole('heading', { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Needs review (0)',
      'Researching (0)',
      'Recent accounts',
      'Start from a playbook',
    ]);
  });

  it('shows at most five rows per list', () => {
    const runs = Array.from({ length: 7 }, (_, index) =>
      running(`r${index}.example`, `2026-12-0${index + 1}T08:00:00Z`)
    );
    const pendingReview = Array.from({ length: 7 }, (_, index) =>
      sampleReviewView(undefined, { id: `item-${index}` })
    );
    home({ runs, pendingReview });
    // The heading still counts everything waiting.
    expect(
      within(section('Needs review (7)')).getAllByRole('listitem')
    ).toHaveLength(HOME_LIST_LIMIT);
    expect(
      within(section('Researching (7)')).getAllByRole('listitem')
    ).toHaveLength(HOME_LIST_LIMIT);
    expect(
      within(section('Recent accounts')).getAllByRole('listitem')
    ).toHaveLength(HOME_LIST_LIMIT);
  });

  it('shows one line for each empty section', () => {
    // Some GTM work exists, but nothing any section lists.
    home({ runs: [UNLISTED_RUN] });
    expect(
      within(section('Needs review (0)')).getByText(
        'Nothing waiting for review'
      )
    ).toBeInTheDocument();
    expect(
      within(section('Researching (0)')).getByText('No research running')
    ).toBeInTheDocument();
    expect(
      within(section('Recent accounts')).getByText('No accounts yet')
    ).toBeInTheDocument();
  });

  it('shows one skeleton per section while loading, without counts', () => {
    home({ runsLoading: true, pendingReviewLoading: true });
    expect(
      screen.getByRole('status', { name: 'Loading review items' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('status', { name: 'Loading research' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('status', { name: 'Loading accounts' })
    ).toBeInTheDocument();
    expect(section('Needs review')).toBeInTheDocument();
    expect(section('Researching')).toBeInTheDocument();
  });

  it('fails one section at a time, with Try again, and keeps the rest', async () => {
    const { props } = home({
      runs: [sampleRun()],
      pendingReviewError: new GtmApiError('request', 'queue down'),
    });
    const review = section('Needs review');
    expect(within(review).getByRole('alert')).toHaveTextContent(
      'Couldn’t load review items: queue down'
    );
    await userEvent.click(
      within(review).getByRole('button', { name: 'Try again' })
    );
    expect(props.onRetryPendingReview).toHaveBeenCalledTimes(1);
    // Runs loaded, so their sections still work.
    expect(within(section('Researching (0)')).queryByRole('alert')).toBeNull();
    expect(
      within(section('Recent accounts')).getByRole('listitem')
    ).toHaveTextContent('acme.example');
  });

  it('shows a runs failure in both run sections and retries the runs', async () => {
    const { props } = home({
      runsError: new GtmApiError('request', 'brain down'),
    });
    expect(within(section('Researching')).getByRole('alert')).toHaveTextContent(
      'Couldn’t load research: brain down'
    );
    expect(
      within(section('Recent accounts')).getByRole('alert')
    ).toHaveTextContent('Couldn’t load accounts: brain down');
    // No "nothing here" line under a failure.
    expect(screen.queryByText('No research running')).toBeNull();
    await userEvent.click(
      within(section('Researching')).getAllByRole('button', {
        name: 'Try again',
      })[0]
    );
    expect(props.onRetryRuns).toHaveBeenCalledTimes(1);
    expect(section('Needs review (0)')).toBeInTheDocument();
  });

  it('keeps rows from the last good response when a poll fails', () => {
    home({
      runs: [running('gamma.example')],
      runsError: new GtmApiError('request', 'brain down'),
    });
    const researching = section('Researching (1)');
    expect(within(researching).getByRole('alert')).toBeInTheDocument();
    expect(within(researching).getByRole('listitem')).toHaveTextContent(
      'gamma.example'
    );
  });
});

describe('GtmHome keyboard and links', () => {
  it('reaches every action by Tab in reading order', async () => {
    const user = userEvent.setup();
    const { props } = home({
      runs: [sampleRun(), running('gamma.example')],
      pendingReview: [sampleReviewView()],
    });
    const order = [
      'Open Review',
      'Open gamma.example',
      'All accounts',
      'Open gamma.example',
      'Open acme.example',
      'Account research and outreach',
    ];
    for (const name of order) {
      await user.tab();
      expect(document.activeElement).toHaveAccessibleName(name);
    }

    await user.keyboard('{Enter}');
    expect(props.onStartResearch).toHaveBeenCalledTimes(1);
  });

  it('opens Review, Accounts and an account', async () => {
    const { props } = home({ runs: [sampleRun()] });
    await userEvent.click(screen.getByRole('button', { name: 'Open Review' }));
    await userEvent.click(screen.getByRole('button', { name: 'All accounts' }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Open acme.example' })
    );
    expect(props.onOpenReview).toHaveBeenCalledTimes(1);
    expect(props.onOpenAccounts).toHaveBeenCalledTimes(1);
    expect(props.onOpenAccount).toHaveBeenCalledWith('acme.example');
  });

  it('keeps a long domain whole for assistive technology', () => {
    const domain = `${'very-long-subdomain-name.'.repeat(6)}example`;
    home({ runs: [running(domain)] });
    const link = within(section('Researching (1)')).getByRole('button', {
      name: `Open ${domain}`,
    });
    expect(link).toHaveAttribute('title', domain);
  });
});

describe('GtmHome run announcements', () => {
  function announcer() {
    return document.querySelector('[data-gtm-run-announcer]');
  }

  it('announces a change of run state, never the runs already there', () => {
    const { rerender, props } = home({ runs: [running('gamma.example')] });
    expect(announcer()).toHaveTextContent('');

    // A poll that changed nothing says nothing.
    rerender(<GtmHome {...props} runs={[running('gamma.example')]} />);
    expect(announcer()).toHaveTextContent('');

    rerender(
      <GtmHome
        {...props}
        runs={[sampleRun({ id: 'run-gamma.example', domain: 'gamma.example' })]}
      />
    );
    expect(announcer()).toHaveTextContent('gamma.example: research completed');
  });
});

/** Home as the page wires it: real hooks against a mocked Brain. */
function LiveHome({ space = null }: { space?: Space | null }) {
  const spaceId = space?.id ?? null;
  const runs = useGtmRuns(spaceId);
  const pendingReview = useReviewItems('pending', true, spaceId);
  return (
    <GtmWorkspace
      view="home"
      space={space}
      account={null}
      runs={runs}
      pendingReview={pendingReview}
      onOpenAccount={vi.fn()}
      onOpenReview={vi.fn()}
    />
  );
}

describe('GtmHome with live data', () => {
  it('adds a new run under Researching without a reload', async () => {
    const user = userEvent.setup();
    const runs: RunRecord[] = [sampleRun()];
    api.listRuns.mockImplementation(async () => [...runs]);
    api.listReviewItems.mockResolvedValue([] as ReviewItemView[]);
    model.resolveModelSettings.mockResolvedValue({
      model_platform: 'openai',
      model_type: 'gpt-test',
      api_key: 'k',
      api_url: '',
    });
    api.startRun.mockImplementation(async () => {
      const record = running('beta.example');
      runs.push(record);
      return record;
    });

    render(<LiveHome />);
    await screen.findByRole('region', { name: 'Researching (0)' });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Home' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Research account' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(
      within(dialog).getByLabelText(/Company website/),
      'beta.example'
    );
    await user.type(
      within(dialog).getByLabelText(/Who to write to/),
      'Head of Sales'
    );
    await user.type(within(dialog).getByLabelText(/Contact name/), 'Sam Lee');
    await user.click(
      within(dialog).getByRole('button', { name: 'Start research' })
    );

    const researching = await screen.findByRole('region', {
      name: 'Researching (1)',
    });
    expect(within(researching).getByRole('listitem')).toHaveTextContent(
      'beta.example'
    );
    expect(api.listRuns.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('polls fast while a run is researching, then at the idle rate', async () => {
    vi.useFakeTimers();
    api.listRuns
      .mockResolvedValueOnce([running('gamma.example')])
      .mockResolvedValue([
        sampleRun({ id: 'run-gamma.example', domain: 'gamma.example' }),
      ]);
    api.listReviewItems.mockResolvedValue([]);
    render(<LiveHome />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(api.listRuns).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(RUN_POLL_INTERVAL_MS);
    });
    expect(api.listRuns).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole('region', { name: 'Researching (0)' })
    ).toBeInTheDocument();

    // Nothing researching: the next poll waits for the idle interval.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RUN_POLL_INTERVAL_MS * 2);
    });
    expect(api.listRuns).toHaveBeenCalledTimes(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(IDLE_POLL_INTERVAL_MS);
    });
    expect(api.listRuns).toHaveBeenCalledTimes(3);
  });

  it('ignores a slow, older response that arrives after a newer one', async () => {
    const user = userEvent.setup();
    let releaseFirst: (runs: RunRecord[]) => void = () => undefined;
    api.listRuns
      .mockImplementationOnce(
        () => new Promise<RunRecord[]>((resolve) => (releaseFirst = resolve))
      )
      .mockResolvedValue([running('beta.example')]);
    api.listReviewItems.mockResolvedValue([]);
    model.resolveModelSettings.mockResolvedValue({
      model_platform: 'openai',
      model_type: 'gpt-test',
      api_key: 'k',
      api_url: '',
    });
    api.startRun.mockResolvedValue(running('beta.example'));
    render(<LiveHome />);

    // Start research while the first runs request is still open.
    await user.click(screen.getByRole('button', { name: 'Research account' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(
      within(dialog).getByLabelText(/Company website/),
      'beta.example'
    );
    await user.type(
      within(dialog).getByLabelText(/Who to write to/),
      'Head of Sales'
    );
    await user.type(within(dialog).getByLabelText(/Contact name/), 'Sam Lee');
    await user.click(
      within(dialog).getByRole('button', { name: 'Start research' })
    );
    await screen.findByRole('region', { name: 'Researching (1)' });

    // The first response, now stale, must not replace the newer list.
    await act(async () => {
      releaseFirst([]);
    });
    await waitFor(() =>
      expect(
        screen.getByRole('region', { name: 'Researching (1)' })
      ).toBeInTheDocument()
    );
  });
});

const SPACE: Space = {
  id: 'space-1',
  name: 'Acme Sales',
  sourceType: 'folder',
  rootPath: '/work/acme',
  status: 'active',
  schemaVersion: 1,
  createdAt: 0,
  updatedAt: 0,
};

const SPACE_SETTINGS: SpaceSettingsRecord = {
  space_id: SPACE.id,
  revision: 1,
  updated_at: '2026-12-01T00:00:00Z',
  icp: { persona: 'VP Revenue', target_companies: '' },
  offer: 'Pipeline review in a week',
  brand_voice: { tone: '', example_email: '' },
  send_policy: { max_words: 120, banned_phrases: [], human_owned_from: 'vp' },
};

describe('GtmHome in a Space', () => {
  it("lists only the Space's work and researches in the Space", async () => {
    const user = userEvent.setup();
    api.listRuns.mockImplementation(
      async (_limit: number, scope?: { spaceId: string | null }) =>
        scope?.spaceId === SPACE.id
          ? [{ ...running('alpha.example'), space_id: SPACE.id }]
          : [running('legacy.example')]
    );
    api.listReviewItems.mockResolvedValue([
      { ...sampleReviewView(), space_id: SPACE.id },
    ]);
    api.getSpaceSettings.mockResolvedValue(SPACE_SETTINGS);
    model.resolveModelSettings.mockResolvedValue({
      model_platform: 'openai',
      model_type: 'gpt-test',
      api_key: 'k',
      api_url: '',
    });
    api.startRun.mockResolvedValue({
      ...running('beta.example'),
      space_id: SPACE.id,
    });

    render(<LiveHome space={SPACE} />);
    const researching = await screen.findByRole('region', {
      name: 'Researching (1)',
    });
    // No Space runs are fetched for the No Space group, never shown on Home.
    expect(within(researching).getByRole('listitem')).toHaveTextContent(
      'alpha.example'
    );
    expect(screen.queryByText('legacy.example')).toBeNull();
    expect(api.listRuns).toHaveBeenCalledWith(200, {
      spaceId: SPACE.id,
      includeNoSpace: false,
    });
    expect(api.listRuns).toHaveBeenCalledWith(200, {
      spaceId: null,
      noSpaceOnly: true,
    });
    // The pending queue holds the Space's own drafts only.
    expect(api.listReviewItems).toHaveBeenCalledWith('pending', {
      spaceId: SPACE.id,
      includeNoSpace: false,
    });
    expect(
      await screen.findByRole('region', { name: 'Needs review (1)' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Research account' }));
    const dialog = await screen.findByRole('dialog');
    // The form starts from the Space's ideal customer profile and offer.
    await waitFor(() =>
      expect(within(dialog).getByLabelText(/Who to write to/)).toHaveValue(
        'VP Revenue'
      )
    );
    expect(within(dialog).getByLabelText(/Offer/)).toHaveValue(
      'Pipeline review in a week'
    );
    await user.type(
      within(dialog).getByLabelText(/Company website/),
      'beta.example'
    );
    await user.type(within(dialog).getByLabelText(/Contact name/), 'Sam Lee');
    await user.click(
      within(dialog).getByRole('button', { name: 'Start research' })
    );

    await waitFor(() => expect(api.startRun).toHaveBeenCalledTimes(1));
    const body = api.startRun.mock.calls[0][0];
    expect(body).toMatchObject({
      space_id: SPACE.id,
      inputs: { persona: 'VP Revenue', angle: 'Pipeline review in a week' },
    });
    // The Brain applies the Space's send policy; the UI never sends one.
    expect(body).not.toHaveProperty('send_policy');
  });
});

describe('GtmHome empty state', () => {
  it('shows one empty state for a brand-new Home', async () => {
    const user = userEvent.setup();
    const onSetUp = vi.fn();
    const { props } = home({ onSetUp });
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Research your first account',
      })
    ).toBeInTheDocument();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Research account' }));
    expect(props.onStartResearch).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Set up this Space' }));
    expect(onSetUp).toHaveBeenCalledTimes(1);
  });

  it('is not a first run while runs in No Space exist', () => {
    home({ hasOtherWork: true });
    expect(
      screen.queryByRole('heading', { name: 'Research your first account' })
    ).not.toBeInTheDocument();
  });

  it('keeps the sections while either list is loading or failed', () => {
    const { unmount } = home({ runsLoading: true });
    expect(
      screen.queryByRole('heading', { name: 'Research your first account' })
    ).not.toBeInTheDocument();
    unmount();
    home({ pendingReviewError: new GtmApiError('request', 'offline') });
    expect(
      screen.queryByRole('heading', { name: 'Research your first account' })
    ).not.toBeInTheDocument();
  });
});

describe('GTM setup on Home', () => {
  beforeEach(() => {
    api.listReviewItems.mockResolvedValue([]);
  });

  it('shows the setup steps to a new user with no GTM work', async () => {
    api.listRuns.mockResolvedValue([]);
    render(<LiveHome />);
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Set up GTM' })
    ).toBeInTheDocument();
    expect(useGtmOnboardingStore.getState().status).toBe('active');
    // The steps carry Research account; the header does not repeat it.
    expect(
      screen.getAllByRole('button', { name: 'Research account' })
    ).toHaveLength(1);
  });

  it('never shows the steps to a user who already has GTM work', async () => {
    api.listRuns.mockResolvedValue([sampleRun()]);
    render(<LiveHome />);
    await screen.findByRole('region', { name: 'Recent accounts' });
    expect(useGtmOnboardingStore.getState().status).toBe('done');
    expect(
      screen.queryByRole('heading', { name: 'Set up GTM' })
    ).not.toBeInTheDocument();
  });

  it('counts GTM work in other Spaces as an experienced user', async () => {
    const space = { id: 'space_b', name: 'Fresh' } as Space;
    // The Space's own list is empty; another Space has a run.
    api.listRuns.mockImplementation(async (limit: number) =>
      limit === 1 ? [sampleRun()] : []
    );
    render(<LiveHome space={space} />);
    await waitFor(() =>
      expect(useGtmOnboardingStore.getState().status).toBe('done')
    );
    expect(
      screen.queryByRole('heading', { name: 'Set up GTM' })
    ).not.toBeInTheDocument();
  });

  it('skips to the empty Home and resumes from it', async () => {
    const user = userEvent.setup();
    api.listRuns.mockResolvedValue([]);
    render(<LiveHome />);
    await user.click(
      await screen.findByRole('button', { name: 'Skip for now' })
    );
    expect(useGtmOnboardingStore.getState().status).toBe('skipped');
    expect(
      await screen.findByRole('heading', {
        name: 'Research your first account',
        level: 2,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Home' })
    ).toHaveFocus();
    expect(
      screen.getAllByRole('button', { name: 'Research account' })
    ).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Set up this Space' }));
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Set up GTM' })
    ).toBeInTheDocument();
    expect(useGtmOnboardingStore.getState().status).toBe('active');
  });

  it('keeps a skipped setup skipped on the next visit', async () => {
    useGtmOnboardingStore.setState({ status: 'skipped' });
    api.listRuns.mockResolvedValue([]);
    render(<LiveHome />);
    expect(
      await screen.findByRole('heading', {
        name: 'Research your first account',
        level: 2,
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Set up GTM' })
    ).not.toBeInTheDocument();
  });
});
