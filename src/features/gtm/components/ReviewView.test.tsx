// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

// Load the HTTP client first, as the app does at boot, so the auth store
// and i18n settle their import cycle in the same order.
import '@/api/http';

import { useAuthStore } from '@/store/authStore';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FAILING_CHECKS, sampleReviewView } from '../mocks/fixtures';
import { REVIEWER_NAME_STORAGE_KEY, useReviewerStore } from '../reviewerStore';
import ReviewView from './ReviewView';

function setup(
  view = sampleReviewView(),
  handlers: Partial<{
    onApprove: () => Promise<unknown>;
    onReject: () => Promise<unknown>;
    onSaveEdit: () => Promise<unknown>;
    onDiscardEdit: () => Promise<unknown>;
  }> = {}
) {
  const onApprove = vi.fn(handlers.onApprove ?? (async () => undefined));
  const onReject = vi.fn(handlers.onReject ?? (async () => undefined));
  const onSaveEdit = vi.fn(handlers.onSaveEdit ?? (async () => undefined));
  const onDiscardEdit = vi.fn(
    handlers.onDiscardEdit ?? (async () => undefined)
  );
  const onRetry = vi.fn();
  const result = render(
    <ReviewView
      status="pending"
      onStatusChange={vi.fn()}
      items={[view]}
      loading={false}
      error={null}
      onRetry={onRetry}
      onApprove={onApprove}
      onReject={onReject}
      onSaveEdit={onSaveEdit}
      onDiscardEdit={onDiscardEdit}
    />
  );
  return { onApprove, onReject, onSaveEdit, onDiscardEdit, onRetry, result };
}

beforeEach(() => {
  localStorage.clear();
  useReviewerStore.setState({ reviewer: '', rememberedName: '' });
  useAuthStore.setState({ username: null, email: null });
});

describe('ReviewView reviewer prefill', () => {
  it('fills an empty name from the local profile, and the person can edit it', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({
      username: ' Dana Lee ',
      email: 'dana@acme.example',
    });
    const { onApprove } = setup();
    const field = screen.getByLabelText('Reviewing as');
    expect(field).toHaveValue('Dana Lee');

    await user.clear(field);
    expect(field).toHaveValue('');
    // An empty name still blocks approval; it is not filled in again.
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();

    await user.type(field, 'Sam Reviewer');
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(onApprove).toHaveBeenCalledWith('item-1', 'Sam Reviewer', 0)
    );
  });

  it('keeps a name already typed', () => {
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    useAuthStore.setState({ username: 'Dana Lee' });
    setup();
    expect(screen.getByLabelText('Reviewing as')).toHaveValue('Sam Reviewer');
  });

  it('fills an empty name with the name last decided with on this device', async () => {
    const user = userEvent.setup();
    useReviewerStore.setState({ rememberedName: 'Sam Reviewer' });
    const { onApprove } = setup();
    const field = screen.getByLabelText('Reviewing as');
    expect(field).toHaveValue('Sam Reviewer');
    // Still the person's to confirm or change.
    await user.clear(field);
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    await user.type(field, 'Alex Kim');
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(onApprove).toHaveBeenCalledWith('item-1', 'Alex Kim', 0)
    );
  });

  it('prefers the local profile name over the remembered one', () => {
    useReviewerStore.setState({ rememberedName: 'Sam Reviewer' });
    useAuthStore.setState({ username: 'Dana Lee' });
    setup();
    expect(screen.getByLabelText('Reviewing as')).toHaveValue('Dana Lee');
  });

  it('remembers the name on this device after an approval', async () => {
    const user = userEvent.setup();
    setup();
    await user.type(screen.getByLabelText('Reviewing as'), ' Sam Reviewer ');
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(useReviewerStore.getState().rememberedName).toBe('Sam Reviewer')
    );
    expect(
      JSON.parse(localStorage.getItem(REVIEWER_NAME_STORAGE_KEY) ?? '{}')
    ).toEqual({ state: { rememberedName: 'Sam Reviewer' }, version: 0 });
  });

  it('remembers the name after a rejection, not while typing', async () => {
    const user = userEvent.setup();
    setup();
    await user.type(screen.getByLabelText('Reviewing as'), 'Sam Reviewer');
    expect(useReviewerStore.getState().rememberedName).toBe('');
    await user.click(screen.getByRole('button', { name: 'Reject' }));
    await user.type(
      screen.getByLabelText('Reason for rejecting'),
      'Wrong person'
    );
    await user.click(screen.getByRole('button', { name: 'Reject draft' }));
    await waitFor(() =>
      expect(useReviewerStore.getState().rememberedName).toBe('Sam Reviewer')
    );
  });

  it('does not remember a name when the decision fails', async () => {
    const user = userEvent.setup();
    setup(sampleReviewView(), {
      onApprove: async () => {
        throw new Error('down');
      },
    });
    await user.type(screen.getByLabelText('Reviewing as'), 'Sam Reviewer');
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await screen.findByRole('alert');
    expect(useReviewerStore.getState().rememberedName).toBe('');
  });

  it('never uses the email as the name', () => {
    useAuthStore.setState({ username: null, email: 'dana@acme.example' });
    setup();
    expect(screen.getByLabelText('Reviewing as')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
  });
});

describe('ReviewView', () => {
  it('says plainly that nothing is sent', () => {
    setup();
    expect(screen.getAllByText(/Nothing is sent/).length).toBeGreaterThan(0);
  });

  it('keeps Approve disabled until a reviewer name is entered', async () => {
    const user = userEvent.setup();
    const { onApprove } = setup();
    const approve = screen.getByRole('button', { name: 'Approve' });
    expect(approve).toBeDisabled();
    expect(
      screen.getByText('Enter your name to approve or reject.')
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText('Reviewing as'), 'Sam Reviewer');
    expect(approve).toBeEnabled();
    await user.click(approve);

    await waitFor(() =>
      expect(onApprove).toHaveBeenCalledWith('item-1', 'Sam Reviewer', 0)
    );
  });

  it('remembers the reviewer name for the next decision', () => {
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    setup();
    expect(screen.getByLabelText('Reviewing as')).toHaveValue('Sam Reviewer');
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
  });

  it('has one reviewer field for the whole queue and echoes it on each card', () => {
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    setup();
    expect(screen.getAllByLabelText('Reviewing as')).toHaveLength(1);
    expect(
      screen.getByText('Decision will be recorded as Sam Reviewer')
    ).toBeInTheDocument();
  });

  it('disables Approve and names the failed check when checks failed', () => {
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    setup(sampleReviewView(FAILING_CHECKS));
    const approve = screen.getByRole('button', { name: 'Approve' });
    expect(approve).toBeDisabled();
    const reason = screen.getByText(
      'Approval is blocked until these checks pass: Claims cited'
    );
    expect(approve).toHaveAccessibleDescription(reason.textContent ?? '');
    // The reject path stays open: a failed draft can still be turned down.
    expect(screen.getByRole('button', { name: 'Reject' })).toBeEnabled();
  });

  it('requires a reason before a rejection can be confirmed', async () => {
    const user = userEvent.setup();
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    const { onReject } = setup();

    await user.click(screen.getByRole('button', { name: 'Reject' }));
    const confirm = screen.getByRole('button', { name: 'Reject draft' });
    expect(confirm).toBeDisabled();

    await user.type(screen.getByLabelText(/Reason for rejecting/), '   ');
    expect(confirm).toBeDisabled();

    await user.type(screen.getByLabelText(/Reason for rejecting/), 'Too pushy');
    expect(confirm).toBeEnabled();
    await user.click(confirm);

    await waitFor(() =>
      expect(onReject).toHaveBeenCalledWith(
        'item-1',
        'Sam Reviewer',
        'Too pushy',
        0
      )
    );
  });

  it('shows the error when a decision cannot be recorded', async () => {
    const user = userEvent.setup();
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    setup(sampleReviewView(), {
      onApprove: async () => {
        throw new Error('checks failed');
      },
    });
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    expect(
      await screen.findByText('Couldn’t record the decision: checks failed')
    ).toBeInTheDocument();
  });

  it('shows who decided and why, with no decision controls, once final', () => {
    setup(
      sampleReviewView(undefined, {
        status: 'rejected',
        decided_by: 'Pat',
        decided_at: '2026-12-02T10:00:00Z',
        reason: 'Off brand',
      })
    );
    expect(screen.getByText(/Rejected by Pat/)).toBeInTheDocument();
    expect(screen.getByText('Reason: Off brand')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull();
  });

  it('lists every check and cites sources for supported claims', () => {
    setup(sampleReviewView(FAILING_CHECKS));
    const checks = screen.getAllByRole('list', { name: 'Checks' })[0];
    expect(within(checks).getAllByRole('listitem')).toHaveLength(2);
    expect(within(checks).getByText('Failed')).toBeInTheDocument();
  });

  it('labels every check the Brain runs in words, with the hyphen', () => {
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    setup(
      sampleReviewView([
        { name: 'claims_cited', passed: true, detail: '' },
        { name: 'no_banned_phrases', passed: true, detail: '' },
        { name: 'merge_fields_filled', passed: true, detail: '' },
        { name: 'recipient_not_human_owned', passed: false, detail: '' },
        { name: 'length', passed: true, detail: '' },
        { name: 'some_new_check', passed: true, detail: '' },
      ])
    );
    const checks = screen.getAllByRole('list', { name: 'Checks' })[0];
    for (const label of [
      'Claims cited',
      'No banned phrases',
      'Merge fields filled',
      'Recipient not human-owned',
      'Length',
      // A check the UI does not know yet still reads as words.
      'Some new check',
    ]) {
      expect(within(checks).getByText(label)).toBeInTheDocument();
    }
    expect(
      screen.getByText(
        'Approval is blocked until these checks pass: Recipient not human-owned'
      )
    ).toBeInTheDocument();
  });

  it('never shows a raw JSON error when a decision fails', async () => {
    const user = userEvent.setup();
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    setup(sampleReviewView(), {
      onApprove: async () => {
        throw new Error('{"detail": "review item not found"}');
      },
    });
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    expect(
      await screen.findByText(
        'Couldn’t record the decision: review item not found'
      )
    ).toBeInTheDocument();
  });

  it('puts the blocked reason right after Approve, in reading order', () => {
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    setup(sampleReviewView(FAILING_CHECKS));
    const approve = screen.getByRole('button', { name: 'Approve' });
    const reason = screen.getByText(
      'Approval is blocked until these checks pass: Claims cited'
    );
    expect(approve.nextElementSibling).toBe(reason);
    expect(approve).toHaveAttribute('aria-describedby', reason.id);
  });

  it('returns focus to Reject when a rejection is cancelled', async () => {
    const user = userEvent.setup();
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    setup();
    await user.click(screen.getByRole('button', { name: 'Reject' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Reject' })).toHaveFocus();
  });

  it('moves focus to the next card, else the previous, else the empty state', async () => {
    const user = userEvent.setup();
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    const card = (id: string, account: string) => {
      const view = sampleReviewView(undefined, { id });
      return {
        ...view,
        brief: { ...view.brief!, account_id: account },
      };
    };
    const [a, b, c] = [
      card('a', 'a.example'),
      card('b', 'b.example'),
      card('c', 'c.example'),
    ];
    const props = {
      status: 'pending' as const,
      onStatusChange: vi.fn(),
      loading: false,
      error: null,
      onRetry: vi.fn(),
      onApprove: vi.fn(async () => undefined),
      onReject: vi.fn(async () => undefined),
      onSaveEdit: vi.fn(async () => undefined),
      onDiscardEdit: vi.fn(async () => undefined),
    };
    const { rerender } = render(<ReviewView {...props} items={[a, b, c]} />);

    // Approve the middle card: the next one (c) takes its place.
    await user.click(screen.getAllByRole('button', { name: 'Approve' })[1]);
    await waitFor(() =>
      expect(props.onApprove).toHaveBeenCalledWith('b', 'Sam Reviewer', 0)
    );
    rerender(<ReviewView {...props} items={[a, c]} />);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'c.example' })).toHaveFocus()
    );

    // Approve the last card: focus goes back to the previous one.
    await user.click(screen.getAllByRole('button', { name: 'Approve' })[1]);
    rerender(<ReviewView {...props} items={[a]} />);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'a.example' })).toHaveFocus()
    );

    // Approve the only card: the empty state's heading.
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    rerender(<ReviewView {...props} items={[]} />);
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Nothing waiting for review' })
      ).toHaveFocus()
    );
  });

  it('keeps focus on the button when a decision fails', async () => {
    const user = userEvent.setup();
    useReviewerStore.setState({ reviewer: 'Sam Reviewer' });
    setup(sampleReviewView(), {
      onApprove: async () => {
        throw new Error('down');
      },
    });
    const approve = screen.getByRole('button', { name: 'Approve' });
    await user.click(approve);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(approve).toHaveFocus();
  });
});

describe('ReviewView empty state', () => {
  it('sends the user to Accounts when nothing is waiting', async () => {
    const user = userEvent.setup();
    const onOpenAccounts = vi.fn();
    render(
      <ReviewView
        status="pending"
        onStatusChange={vi.fn()}
        items={[]}
        loading={false}
        error={null}
        onRetry={vi.fn()}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        onSaveEdit={vi.fn()}
        onDiscardEdit={vi.fn()}
        onOpenAccounts={onOpenAccounts}
      />
    );
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Nothing waiting for review',
      })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Go to Accounts' }));
    expect(onOpenAccounts).toHaveBeenCalledTimes(1);
  });

  it('offers no action on an empty decided filter', () => {
    render(
      <ReviewView
        status="rejected"
        onStatusChange={vi.fn()}
        items={[]}
        loading={false}
        error={null}
        onRetry={vi.fn()}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        onSaveEdit={vi.fn()}
        onDiscardEdit={vi.fn()}
        onOpenAccounts={vi.fn()}
      />
    );
    expect(
      screen.getByRole('heading', { name: 'No rejected drafts' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Go to Accounts' })
    ).not.toBeInTheDocument();
  });
});

describe('ReviewView kinds', () => {
  it('tags a sequence and names the email whose check blocks approval', () => {
    useReviewerStore.setState({ reviewer: 'Dana' });
    const base = sampleReviewView([
      { name: 'claims_cited', passed: true, detail: null, part: 'day_1' },
      {
        name: 'adds_a_claim',
        passed: false,
        detail: 'uses no new claim',
        part: 'day_4',
      },
    ]);
    const email = (day: number) => ({
      ...base.draft!,
      id: `run:sequence:day_${day}`,
      day,
    });
    setup({
      ...base,
      draft: null,
      sequence: {
        id: 'run:sequence',
        account_id: 'acme.example',
        emails: [email(1), email(4), email(8)],
      },
    });
    expect(screen.getByText('Email sequence')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(
      screen.getByText(
        'Approval is blocked until these checks pass: Day 4: Adds a claim'
      )
    ).toBeInTheDocument();
  });
});

describe('ReviewView MCP marking', () => {
  it('says an MCP agent started the run under the time', () => {
    setup({ ...sampleReviewView(), started_by_agent: true });
    expect(screen.getByText('Started by an MCP agent.')).toBeInTheDocument();
  });

  it('says nothing for a run a person started, or from an older Brain', () => {
    setup({ ...sampleReviewView(), started_by_agent: false });
    expect(
      screen.queryByText('Started by an MCP agent.')
    ).not.toBeInTheDocument();
    setup();
    expect(
      screen.queryByText('Started by an MCP agent.')
    ).not.toBeInTheDocument();
  });
});
