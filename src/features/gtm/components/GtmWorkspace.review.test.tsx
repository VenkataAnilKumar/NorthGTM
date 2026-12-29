// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

// Load the HTTP client first, as the app does at boot, so the auth store
// and i18n settle their import cycle in the same order.
import '@/api/http';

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

const selected = () => screen.queryByRole('option', { selected: true });

beforeEach(() => {
  vi.clearAllMocks();
  items = [item('a'), item('b')];
  useReviewerStore.setState({ reviewer: 'Sam', rememberedName: '' });
  api.pageReviewItems.mockImplementation(
    async (
      _space: null,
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
});
