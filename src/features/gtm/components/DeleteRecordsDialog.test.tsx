// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useReviewerStore } from '../reviewerStore';
import type { DeletionTarget } from '../types';
import DeleteRecordsDialog from './DeleteRecordsDialog';

const api = vi.hoisted(() => ({ previewDeletion: vi.fn() }));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));
const flow = vi.hoisted(() => ({
  deleteGtmRecords: vi.fn(),
  linkedSessions: vi.fn(),
}));
vi.mock('../deletion', () => flow);
vi.mock('@/store/authStore', () => {
  const auth = { email: 'dana@example.com', user_id: 1 };
  return {
    useAuthStore: Object.assign(
      (select: (state: typeof auth) => unknown) => select(auth),
      { getState: () => auth }
    ),
    getAuthStore: () => auth,
  };
});

const target: DeletionTarget = { space_id: 'space_a', domains: ['acme.com'] };
const counts = { accounts: 1, runs: 2, drafts: 0, contacts: 3, sessions: 1 };

function preview(overrides = {}) {
  return {
    runs: 2,
    drafts: 0,
    contacts: 3,
    session_ids: ['s1'],
    blocked: null,
    ...overrides,
  };
}

function renderDialog(
  props: Partial<Parameters<typeof DeleteRecordsDialog>[0]> = {}
) {
  const onClose = vi.fn();
  const onDeleted = vi.fn();
  render(
    <DeleteRecordsDialog
      target={target}
      title="Delete acme.com?"
      accounts="one"
      onClose={onClose}
      onDeleted={onDeleted}
      {...props}
    />
  );
  return { onClose, onDeleted };
}

const deleteButton = () => screen.getByRole('button', { name: 'Delete' });

beforeEach(() => {
  vi.clearAllMocks();
  useReviewerStore.setState({ rememberedName: 'Dana' });
  api.previewDeletion.mockResolvedValue(preview());
  flow.linkedSessions.mockResolvedValue([{ id: 's1', name: 'Acme notes' }]);
});

describe('DeleteRecordsDialog', () => {
  it('counts what goes, leaving out zeros, and names the Sessions', async () => {
    renderDialog();

    expect(
      screen.getByRole('status', { name: 'Counting what will be deleted' })
    ).toBeInTheDocument();
    expect(await screen.findByText('This deletes:')).toBeInTheDocument();
    expect(screen.getByText('2 runs with their briefs')).toBeInTheDocument();
    expect(screen.getByText('3 contacts')).toBeInTheDocument();
    expect(screen.getByText('1 Session: Acme notes')).toBeInTheDocument();
    expect(screen.queryByText(/drafts and their/)).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Its import, company name and campaign places are deleted too.'
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The suppression list doesn't change\./)
    ).toBeInTheDocument();
    expect(api.previewDeletion).toHaveBeenCalledWith(target);
    expect(flow.linkedSessions).toHaveBeenCalledWith('space_a', ['s1']);
  });

  it('shows 5 Session names, then how many more', async () => {
    const sessions = Array.from({ length: 7 }, (_, index) => ({
      id: `s${index}`,
      name: `S${index}`,
    }));
    flow.linkedSessions.mockResolvedValue(sessions);
    renderDialog();

    expect(
      await screen.findByText('7 Sessions: S0, S1, S2, S3, S4 and 2 more')
    ).toBeInTheDocument();
  });

  it("fills the remembered name and won't delete without one", async () => {
    const user = userEvent.setup();
    renderDialog();
    const name = await screen.findByRole('textbox', { name: 'Deleting as' });
    expect(name).toHaveValue('Dana');
    await screen.findByText('This deletes:');
    expect(deleteButton()).toBeEnabled();

    await user.clear(name);
    expect(deleteButton()).toBeDisabled();
    expect(name).toHaveAccessibleDescription('Enter your name to delete.');
  });

  it('offers Retry when counting fails', async () => {
    const user = userEvent.setup();
    api.previewDeletion.mockRejectedValueOnce(new Error('Brain offline'));
    renderDialog();

    expect(
      await screen.findByText(
        "Couldn't count what would be deleted: Brain offline"
      )
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('This deletes:')).toBeInTheDocument();
    expect(api.previewDeletion).toHaveBeenCalledTimes(2);
  });

  it.each([
    [
      'researching',
      'A run here is still researching. Wait for it to end or cancel it, then delete.',
    ],
    [
      'saving',
      'A draft here is being saved to a mailbox. Try again when the save ends.',
    ],
    [
      'import_running',
      'A HubSpot import is running in this Space. Try again when it ends.',
    ],
  ])('explains a %s block with only Close', async (blocked, sentence) => {
    const user = userEvent.setup();
    api.previewDeletion.mockResolvedValue(preview({ blocked }));
    const { onClose } = renderDialog();

    expect(await screen.findByText(sentence)).toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: 'Deleting as' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Cancel' })
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });

  it("can't be closed while deleting, then reports the counts", async () => {
    const user = userEvent.setup();
    let finish = (_value: unknown) => undefined as void;
    flow.deleteGtmRecords.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const { onClose, onDeleted } = renderDialog();
    await screen.findByText('This deletes:');
    await user.clear(screen.getByRole('textbox', { name: 'Deleting as' }));
    await user.type(
      screen.getByRole('textbox', { name: 'Deleting as' }),
      ' Sam '
    );

    await user.click(deleteButton());
    expect(screen.getByRole('button', { name: 'Deleting...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();

    finish({ status: 'deleted', counts });
    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith(counts));
    expect(flow.deleteGtmRecords).toHaveBeenCalledWith(
      target,
      'Sam',
      expect.anything()
    );
    expect(useReviewerStore.getState().rememberedName).toBe('Sam');
  });

  it('says which Session stopped the delete, with Retry', async () => {
    const user = userEvent.setup();
    flow.deleteGtmRecords
      .mockResolvedValueOnce({ status: 'session-failed', name: 'Acme notes' })
      .mockResolvedValueOnce({ status: 'deleted', counts });
    const { onDeleted } = renderDialog();
    await screen.findByText('This deletes:');

    await user.click(deleteButton());
    expect(
      await screen.findByText(
        "The Session Acme notes couldn't be deleted, so nothing was deleted."
      )
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith(counts));
  });

  it('says nothing was deleted when the Brain fails', async () => {
    const user = userEvent.setup();
    flow.deleteGtmRecords.mockRejectedValue(new Error('Brain offline'));
    renderDialog();
    await screen.findByText('This deletes:');

    await user.click(deleteButton());
    expect(
      await screen.findByText('Nothing was deleted: Brain offline')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
  });

  it('shows a block the Brain finds while deleting', async () => {
    const user = userEvent.setup();
    flow.deleteGtmRecords.mockResolvedValue({
      status: 'blocked',
      block: 'saving',
    });
    renderDialog();
    await screen.findByText('This deletes:');

    await user.click(deleteButton());
    expect(
      await screen.findByText(
        'A draft here is being saved to a mailbox. Try again when the save ends.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });
});
