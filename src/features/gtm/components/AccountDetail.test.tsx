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

import { fetchGet } from '@/api/http';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountSession } from '../accountSessions';
import { GtmApiError } from '../api';
import { sampleReviewView, sampleRun } from '../mocks/fixtures';
import type { ReviewItemView, Source } from '../types';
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

  it("loads the approved and rejected items of the account's Space", async () => {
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
    vi.mocked(fetchGet).mockImplementation(async (_url, params) =>
      (params as { status?: string } | undefined)?.status === 'rejected'
        ? [rejected, otherRun]
        : []
    );
    setup({ runs: [inSpace] });

    expect(
      await screen.findByText('Draft rejected by Sam Reviewer')
    ).toBeInTheDocument();
    expect(screen.getByText('Reason: Too long.')).toBeInTheDocument();
    // Another account's decision is not listed.
    expect(screen.queryByText(/by Someone/)).toBeNull();
    expect(fetchGet).toHaveBeenCalledWith('/gtm/review-items', {
      status: 'approved',
      space_id: 'space-1',
    });
    expect(fetchGet).toHaveBeenCalledWith('/gtm/review-items', {
      status: 'rejected',
      space_id: 'space-1',
    });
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
