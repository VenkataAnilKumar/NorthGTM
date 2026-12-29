// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

// Load the HTTP client first, as the app does at boot, so the auth store
// and i18n settle their import cycle in the same order.
import '@/api/http';

import { useAuthStore } from '@/store/authStore';
import { useSceneStore } from '@/store/sceneStore';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FAILING_CHECKS,
  sampleApproval,
  sampleReviewView,
} from '../mocks/fixtures';
import { useReviewerStore } from '../reviewerStore';
import type { ReviewItemView } from '../types';
import ReviewView from './ReviewView';

const api = vi.hoisted(() => ({ listReviewItems: vi.fn() }));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

function item(id: string, checks = undefined as never): ReviewItemView {
  const view = sampleReviewView(checks, { id });
  return {
    ...view,
    run_id: `run-${id}`,
    brief: { ...view.brief!, account_id: `${id}.example` },
  };
}

const [a, b, c] = [item('a'), item('b'), item('c')];

type Props = ComponentProps<typeof ReviewView>;

function setup(props: Partial<Props> = {}) {
  let current: Props = {
    status: 'pending',
    onStatusChange: vi.fn(),
    items: [a, b, c],
    loading: false,
    error: null,
    onRetry: vi.fn(),
    onApprove: vi.fn(async (id, name) =>
      sampleApproval(id === 'a' ? a : id === 'b' ? b : c, name)
    ),
    onReject: vi.fn(async () => undefined),
    onSaveEdit: vi.fn(async () => undefined),
    onDiscardEdit: vi.fn(async () => undefined),
    ...props,
  };
  const view = render(<ReviewView {...current} />);
  return {
    props: current,
    update: (next: Partial<Props>) => {
      current = { ...current, ...next };
      view.rerender(<ReviewView {...current} />);
    },
  };
}

const selected = () => screen.queryByRole('option', { selected: true });
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  useReviewerStore.setState({ reviewer: 'Sam', rememberedName: '' });
  useAuthStore.setState({ username: null, email: null });
});

describe('Review list', () => {
  it('shows the first item, and each item reached with the keyboard', async () => {
    const user = userEvent.setup();
    setup();
    expect(selected()).toHaveTextContent('a.example');
    expect(selected()).toHaveTextContent('Ready to approve');
    expect(
      screen.getByRole('heading', { name: 'a.example' })
    ).toBeInTheDocument();
    // One stop for Tab.
    expect(
      screen.getAllByRole('option').map((option) => option.tabIndex)
    ).toEqual([0, -1, -1]);

    selected()!.focus();
    await user.keyboard('{ArrowDown}');
    expect(selected()).toHaveTextContent('b.example');
    expect(selected()).toHaveFocus();
    expect(
      screen.getByRole('heading', { name: 'b.example' })
    ).toBeInTheDocument();
    await user.keyboard('{End}');
    expect(selected()).toHaveTextContent('c.example');
    await user.keyboard('{ArrowDown}');
    expect(selected()).toHaveTextContent('c.example');
    await user.keyboard('{Home}');
    expect(selected()).toHaveTextContent('a.example');
  });

  it('names what blocks an item, and drops the tag once decided', () => {
    const { update } = setup({ items: [item('a', FAILING_CHECKS as never)] });
    expect(selected()).toHaveTextContent('Blocked: Claims cited');
    const decided = item('a', FAILING_CHECKS as never);
    decided.item.status = 'rejected';
    update({ status: 'rejected', items: [decided] });
    expect(selected()).not.toHaveTextContent('Blocked');
  });

  it('keeps the same item when the list refreshes', async () => {
    const user = userEvent.setup();
    const { update } = setup();
    await user.click(screen.getAllByRole('option')[1]);
    update({ items: [item('new'), a, b, c] });
    expect(selected()).toHaveTextContent('b.example');
    // Decided elsewhere: the item that followed it.
    update({ items: [item('new'), a, c] });
    expect(selected()).toHaveTextContent('c.example');
  });

  it('opens on the item a person came for', () => {
    setup({ openId: 'b' });
    expect(selected()).toHaveTextContent('b.example');
  });

  it('asks before another item or filter loses an edit', async () => {
    const user = userEvent.setup();
    const { props } = setup();
    await user.click(button('Edit'));
    await user.type(screen.getByRole('textbox', { name: 'Body' }), ' More.');

    await user.click(screen.getAllByRole('option')[1]);
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Keep editing',
      })
    );
    expect(await screen.findByRole('textbox', { name: 'Body' })).toHaveValue(
      'Hi Dana, Acme sells logistics software. Worth a short chat? More.'
    );
    await user.click(await screen.findByRole('radio', { name: 'Approved' }));
    await screen.findByRole('alertdialog');
    expect(props.onStatusChange).not.toHaveBeenCalled();
    await user.click(button('Discard'));
    expect(props.onStatusChange).toHaveBeenCalledWith('approved');
    // Discarded, though the item is still listed.
    expect(screen.queryByRole('textbox', { name: 'Body' })).toBeNull();
  });

  it('keeps an edit when a campaign filter goes from the sidebar', async () => {
    const user = userEvent.setup();
    const { update } = setup({ items: [b, c], campaign: 'camp-1' });
    await user.click(screen.getAllByRole('option')[1]);
    await user.click(button('Edit'));
    await user.type(screen.getByRole('textbox', { name: 'Body' }), ' More.');
    const typed =
      'Hi Dana, Acme sells logistics software. Worth a short chat? More.';

    update({ items: [a, b, c], campaign: null });
    expect(selected()).toHaveTextContent('c.example');
    expect(screen.getByRole('textbox', { name: 'Body' })).toHaveValue(typed);

    // Older than the items loaded, it stays until the person leaves it.
    update({ items: [a, b] });
    expect(
      screen.getByRole('heading', { name: 'c.example' })
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Body' })).toHaveValue(typed);
    await user.click(screen.getAllByRole('option')[0]);
    await screen.findByRole('alertdialog');
    await user.click(button('Discard'));
    await waitFor(() => expect(selected()).toHaveTextContent('a.example'));
    expect(screen.queryByRole('textbox', { name: 'Body' })).toBeNull();
  });

  it('keeps the reason typed for each item while others show', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(button('Reject'));
    await user.type(screen.getByLabelText('Reason for rejecting'), 'Too long');
    await user.click(screen.getAllByRole('option')[1]);
    expect(screen.queryByLabelText('Reason for rejecting')).toBeNull();
    await user.click(screen.getAllByRole('option')[0]);
    expect(screen.getByLabelText('Reason for rejecting')).toHaveValue(
      'Too long'
    );
    await user.click(button('Cancel'));
    await user.click(button('Reject'));
    expect(screen.getByLabelText('Reason for rejecting')).toHaveValue('');
  });
});

describe('Review after a decision', () => {
  it('opens the next item after a rejection, and the empty state after the last', async () => {
    const user = userEvent.setup();
    const { props } = setup({ items: [a, b] });
    const reject = async () => {
      await user.click(button('Reject'));
      await user.type(screen.getByLabelText('Reason for rejecting'), 'Late');
      await user.click(button('Reject draft'));
    };
    await reject();
    expect(props.onReject).toHaveBeenCalledWith('a', 'Sam', 'Late', 0);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'b.example' })).toHaveFocus()
    );
    await reject();
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Nothing waiting for review' })
      ).toHaveFocus()
    );
    expect(useSceneStore.getState().placement).toBe('frame');
  });

  it('keeps an approved item on screen while drafts wait, with the next one ready', async () => {
    const user = userEvent.setup();
    const { update } = setup();
    await user.click(screen.getAllByRole('option')[1]);
    await user.click(button('Approve'));

    await waitFor(() =>
      expect(screen.getByText(/^Approved by Sam/).parentElement).toHaveFocus()
    );
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(selected()).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'b.example' })
    ).toBeInTheDocument();
    expect(button('Copy email')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Checks' })).toBeNull();
    expect(screen.getByText('2 drafts waiting for review')).toBeInTheDocument();

    update({ items: [a, c] });
    expect(screen.getByText('2 drafts waiting for review')).toBeInTheDocument();
    await user.click(button('Next draft'));
    expect(selected()).toHaveTextContent('c.example');
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'c.example' })).toHaveFocus()
    );
  });

  it('turns off a campaign filter that has nothing left', async () => {
    const user = userEvent.setup();
    const onCampaignChange = vi.fn();
    const { update } = setup({
      items: [a],
      campaign: 'camp-1',
      onCampaignChange,
      pendingTotal: 3,
    });
    await user.click(button('Approve'));
    await screen.findByText('2 drafts waiting for review');
    update({ items: [], pendingTotal: 2 });
    expect(screen.queryByRole('listbox')).toBeNull();
    await user.click(button('Next draft'));
    expect(onCampaignChange).toHaveBeenCalledWith(null);
    // The other drafts arrive with the filter off, one render later.
    update({ items: [b, c], campaign: null, pendingTotal: 2 });
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'b.example' })).toHaveFocus()
    );
  });

  it('stays in place when the pending drafts could not be counted', async () => {
    const user = userEvent.setup();
    setup({
      items: [a],
      onApprove: async (_id, name) => sampleApproval(a, name, null),
    });
    await user.click(button('Approve'));
    expect(await screen.findByText(/^Approved by Sam/)).toBeInTheDocument();
    expect(screen.queryByText('Nothing was sent.')).toBeNull();
    // The list still has it, but nothing is known to wait.
    expect(button('Back to Review')).toBeInTheDocument();
  });
});

describe('Approval scene', () => {
  const approveLast = async (props: Partial<Props> = {}) => {
    const user = userEvent.setup();
    const result = setup({
      items: [a],
      onApprove: async (_id, name) => sampleApproval(a, name, 0),
      ...props,
    });
    await user.click(button('Approve'));
    await screen.findByText('Nothing was sent.');
    return { user, ...result };
  };

  it('shows when an approval leaves nothing pending, until Back to Review', async () => {
    const { user, update } = await approveLast({ researching: 1 });
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('Approved. Nothing was sent.');
    expect(heading).toHaveFocus();
    expect(useSceneStore.getState()).toMatchObject({
      placement: 'full',
      lit: true,
    });
    expect(screen.getByText('Researching 1 account.')).toBeInTheDocument();
    expect(screen.getByText('Faster dispatch at Acme')).toBeInTheDocument();
    expect(button('Copy email')).toBeInTheDocument();
    expect(
      screen.getByText(/^Copy the approved text or save it/)
    ).toBeInTheDocument();

    // A draft that arrives now doesn't change the screen.
    update({ items: [b] });
    expect(screen.getByText('Nothing was sent.')).toBeInTheDocument();

    update({ items: [] });
    await user.click(button('Back to Review'));
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Nothing waiting for review' })
      ).toHaveFocus()
    );
    expect(useSceneStore.getState().placement).toBe('frame');
  });

  it('goes when a person opens Review again from the sidebar', async () => {
    const { update } = await approveLast({ visit: '1' });
    update({ items: [], visit: '2' });
    expect(screen.queryByText('Nothing was sent.')).toBeNull();
  });
});
