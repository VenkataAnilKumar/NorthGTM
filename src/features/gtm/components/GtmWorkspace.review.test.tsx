// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

// Load the HTTP client first, as the app does at boot, so the auth store
// and i18n settle their import cycle in the same order.
import '@/api/http';

import type { Space } from '@/store/spaceStore';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  listRuns: vi.fn(async () => []),
  listReviewItems: vi.fn(),
  pageReviewItems: vi.fn(),
  approveReviewItem: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

import { useGtmRuns, useReviewPage } from '../hooks';
import { sampleReviewView } from '../mocks/fixtures';
import { useReviewerStore } from '../reviewerStore';
import type { ReviewItemView, ReviewStatus } from '../types';
import GtmWorkspace from './GtmWorkspace';

function item(id: string, status: ReviewStatus = 'pending'): ReviewItemView {
  const view = sampleReviewView(undefined, { id, status });
  return {
    ...view,
    run_id: `run-${id}`,
    brief: { ...view.brief!, account_id: `${id}.example` },
  };
}

/** The Brain's items, newest first. */
let items: ReviewItemView[];

function Review({ openRun = null }: { openRun?: string | null }) {
  const [run, setRun] = useState(openRun);
  return (
    <GtmWorkspace
      view="review"
      space={null}
      account={null}
      playbook={null}
      run={run}
      onReviewRunHandled={() => setRun(null)}
      onOpenPlaybook={vi.fn()}
      runs={useGtmRuns(null)}
      pendingReview={useReviewPage('pending', null)}
      onOpenAccount={vi.fn()}
      onOpenReview={vi.fn()}
    />
  );
}

/** The page with its address: a visit changes with every navigation. */
function Page({ space = null }: { space?: Space | null }) {
  const [at, setAt] = useState<{
    view: 'home' | 'review';
    run: string | null;
    visit: number;
  }>({ view: 'review', run: 'run-done', visit: 0 });
  const go = (view: 'home' | 'review') => () =>
    setAt((prev) => ({ view, run: null, visit: prev.visit + 1 }));
  return (
    <>
      <button onClick={go('home')}>Go to Home</button>
      <button onClick={go('review')}>Go to Review</button>
      <GtmWorkspace
        view={at.view}
        space={space}
        account={null}
        playbook={null}
        run={at.run}
        visit={String(at.visit)}
        onReviewRunHandled={go('review')}
        onOpenPlaybook={vi.fn()}
        runs={useGtmRuns(space?.id ?? null)}
        pendingReview={useReviewPage('pending', space?.id ?? null)}
        onOpenAccount={vi.fn()}
        onOpenReview={vi.fn()}
      />
    </>
  );
}

const space = (id: string) => ({ id, name: id }) as Space;

const selected = () => screen.queryByRole('option', { selected: true });

beforeEach(() => {
  vi.clearAllMocks();
  items = [item('a'), item('b')];
  useReviewerStore.setState({ reviewer: 'Sam', rememberedName: '' });
  api.pageReviewItems.mockImplementation(
    async (
      _space: string | null,
      status: ReviewStatus,
      { after, limit = 100 }: { after?: string | null; limit?: number }
    ) => {
      const found = items.filter((view) => view.item.status === status);
      const start = after
        ? found.findIndex((view) => view.item.id === after) + 1
        : 0;
      const page = found.slice(start, start + limit);
      return {
        items: page,
        total: found.length,
        next_after:
          start + limit < found.length ? page[page.length - 1].item.id : null,
      };
    }
  );
  api.listReviewItems.mockImplementation(
    async (_status: undefined, _scope: undefined, runs: string[]) =>
      items.filter((view) => runs.includes(view.run_id))
  );
  api.approveReviewItem.mockImplementation(async (id: string, name: string) => {
    items = items.map((view) =>
      view.item.id === id
        ? {
            ...view,
            item: { ...view.item, status: 'approved', decided_by: name },
          }
        : view
    );
    return items.find((view) => view.item.id === id)!.item;
  });
});

describe('Review in the workspace', () => {
  it('counts what is left after each approval, and shows the scene after the last', async () => {
    const user = userEvent.setup();
    render(<Review />);
    await user.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(
      await screen.findByText('1 draft waiting for review')
    ).toBeInTheDocument();
    expect(screen.queryByText('Nothing was sent.')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Next draft' }));
    await user.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(await screen.findByText('Nothing was sent.')).toBeInTheDocument();
    // The scene's headline stands in for the page's.
    expect(screen.queryByRole('heading', { name: 'Review' })).toBeNull();
  });

  it('stays in place when the count can’t be read', async () => {
    const user = userEvent.setup();
    items = [item('a')];
    render(<Review />);
    const approve = await screen.findByRole('button', { name: 'Approve' });
    api.pageReviewItems.mockRejectedValue(new Error('down'));
    await user.click(approve);
    expect(await screen.findByText(/^Approved by Sam/)).toBeInTheDocument();
    expect(screen.queryByText('Nothing was sent.')).toBeNull();
  });

  it('opens a draft older than those loaded, on top of the list', async () => {
    items = [
      ...Array.from({ length: 100 }, (_, index) => item(`new-${index}`)),
      item('old'),
    ];
    render(<Review openRun="run-old" />);
    await waitFor(() => expect(selected()).toHaveTextContent('old.example'));
    expect(screen.getAllByRole('option')).toHaveLength(101);
    expect(screen.getAllByRole('option')[0]).toBe(selected());
  });

  it('opens a decided item under its own filter', async () => {
    items = [item('a'), item('b', 'rejected'), item('c', 'rejected')];
    render(<Review openRun="run-c" />);
    await waitFor(() => expect(selected()).toHaveTextContent('c.example'));
    expect(screen.getByRole('radio', { name: 'Rejected' })).toBeChecked();
  });

  it('opens on the first draft when the one asked for is gone', async () => {
    render(<Review openRun="run-deleted" />);
    await waitFor(() => expect(selected()).toHaveTextContent('a.example'));
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it.each([['Go to Home'], [null]])(
    'goes back to Pending on the next visit after a decided item (by way of %s)',
    async (first) => {
      const user = userEvent.setup();
      items = [item('a'), item('done', 'approved')];
      render(<Page />);
      await waitFor(() => expect(selected()).toHaveTextContent('done.example'));
      expect(screen.getByRole('radio', { name: 'Approved' })).toBeChecked();
      if (first) await user.click(screen.getByRole('button', { name: first }));
      await user.click(screen.getByRole('button', { name: 'Go to Review' }));
      await waitFor(() => expect(selected()).toHaveTextContent('a.example'));
      expect(screen.getByRole('radio', { name: 'Pending' })).toBeChecked();
    }
  );

  it('keeps a filter the person chose', async () => {
    const user = userEvent.setup();
    items = [item('a'), item('done', 'approved'), item('no', 'rejected')];
    render(<Page />);
    await waitFor(() => expect(selected()).toHaveTextContent('done.example'));
    await user.click(screen.getByRole('radio', { name: 'Rejected' }));
    await user.click(screen.getByRole('button', { name: 'Go to Home' }));
    await user.click(screen.getByRole('button', { name: 'Go to Review' }));
    await waitFor(() => expect(selected()).toHaveTextContent('no.example'));
  });

  it.each([[1], [2]])(
    'ends an approval when the Space changes (%i drafts)',
    async (count) => {
      const user = userEvent.setup();
      const mine = [item('a'), item('b')].slice(0, count);
      items = mine;
      const view = render(<Page space={space('one')} />);
      await user.click(await screen.findByRole('button', { name: 'Approve' }));
      await screen.findByText(/^Approved by Sam/);
      items = [item('other')];
      view.rerender(<Page space={space('two')} />);
      await waitFor(() =>
        expect(selected()).toHaveTextContent('other.example')
      );
      expect(screen.queryByText(/^Approved by Sam/)).toBeNull();
    }
  );
});
