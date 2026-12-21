// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import { forgetSaveSetup } from '../mailbox';
import { sampleReviewView } from '../mocks/fixtures';
import type { DraftSaveRecord, MailboxRecord, ReviewItemView } from '../types';
import { DraftSavesLine, SaveToDraftsActions } from './SaveToDrafts';

const api = vi.hoisted(() => ({
  getMailbox: vi.fn(),
  getSpaceSettings: vi.fn(),
  saveToDrafts: vi.fn(),
  addSuppression: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

const MAILBOX: MailboxRecord = {
  space_id: 'space_a',
  host: 'imap.example.com',
  port: 993,
  security: 'tls',
  username: 'dev@example.com',
  sender_name: 'Dev',
  sender_address: 'dev@example.com',
  drafts_folder: 'Drafts',
  secret_ref: 'wsvault_x',
  account_scope_digest: 'a'.repeat(64),
  updated_at: '2026-12-15T00:00:00Z',
};

function approved(overrides: Partial<ReviewItemView> = {}): ReviewItemView {
  return {
    ...sampleReviewView(undefined, {
      status: 'approved',
      decided_by: 'Ada',
      decided_at: '2026-12-15T09:00:00Z',
    }),
    space_id: 'space_a',
    contact_email: 'jo@acme.example',
    ...overrides,
  };
}

function save(overrides: Partial<DraftSaveRecord> = {}): DraftSaveRecord {
  return {
    id: 's1',
    review_item_id: 'item',
    space_id: 'space_a',
    day: null,
    saved_by: 'Ada',
    approver: 'Ada',
    mailbox_address: 'dev@example.com',
    recipient: 'jo@acme.example',
    folder: 'Drafts',
    message_id: '<m@example.com>',
    status: 'saved',
    failed_step: null,
    detail: null,
    at: '2026-12-15T10:00:00Z',
    ...overrides,
  };
}

function sequenceView(saves: DraftSaveRecord[] = []): ReviewItemView {
  const view = approved({ saves });
  const draft = view.draft!;
  return {
    ...view,
    draft: null,
    sequence: {
      id: 'seq',
      account_id: draft.account_id,
      contact_id: draft.contact_id,
      emails: [1, 4, 8].map((day) => ({
        ...draft,
        id: `e${day}`,
        day,
        subject: `Subject ${day}`,
      })),
    },
  };
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  forgetSaveSetup('space_a');
  api.getMailbox.mockResolvedValue({
    mailbox: MAILBOX,
    password_state: 'available',
  });
  api.getSpaceSettings.mockResolvedValue({
    unsubscribe_line: "Reply 'stop' and I won't write again.",
  });
});

function show(view: ReviewItemView, reviewer = 'Ada', onSaved = vi.fn()) {
  render(
    <SaveToDraftsActions view={view} reviewer={reviewer} onSaved={onSaved} />
  );
  return onSaved;
}

describe('SaveToDraftsActions', () => {
  it('says why it is disabled without a reviewer name', async () => {
    show(approved(), '');
    const button = screen.getByRole('button', { name: 'Save to drafts' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(
      'Enter your name in Reviewing as to save.'
    );
  });

  it('says to set up a mailbox when the Space has none', async () => {
    api.getMailbox.mockResolvedValue({ mailbox: null, password_state: null });
    show(approved());
    expect(
      await screen.findByText('Set up a mailbox in Space settings.')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Save to drafts' })
    ).toBeDisabled();
  });

  it('shows where the draft goes and saves it', async () => {
    const user = userEvent.setup();
    api.saveToDrafts.mockResolvedValue({ saves: [save()] });
    const onSaved = show(approved());
    const button = screen.getByRole('button', { name: 'Save to drafts' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Dev <dev@example.com>');
    expect(dialog).toHaveTextContent('jo@acme.example');
    expect(dialog).toHaveTextContent("Reply 'stop' and I won't write again.");
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(api.saveToDrafts).toHaveBeenCalledWith(expect.any(String), {
      saved_by: 'Ada',
      again: false,
    });
    expect(onSaved).toHaveBeenCalled();
    expect(await screen.findByText('Saved to drafts.')).toBeInTheDocument();
  });

  it('asks for an address when the contact has none', async () => {
    const user = userEvent.setup();
    api.saveToDrafts.mockResolvedValue({ saves: [save()] });
    show(approved({ contact_email: null }));
    const button = screen.getByRole('button', { name: 'Save to drafts' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    const to = await screen.findByRole('textbox', { name: 'To' });
    expect(to).toHaveFocus();
    expect(
      screen.getByText('This contact has no address. Enter one.')
    ).toBeInTheDocument();
    await user.type(to, 'not-an-address');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(to).toHaveAccessibleDescription('Enter a valid email address.');
    expect(api.saveToDrafts).not.toHaveBeenCalled();
    await user.clear(to);
    await user.type(to, 'jo@acme.example');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(api.saveToDrafts).toHaveBeenCalledWith(expect.any(String), {
      saved_by: 'Ada',
      recipient: 'jo@acme.example',
      again: false,
    });
  });

  it('names the days saved when a sequence saves only in part', async () => {
    const user = userEvent.setup();
    api.saveToDrafts.mockRejectedValue(
      new GtmApiError('request', 'no answer within 20 seconds', {
        status: 502,
        code: 'mailbox',
        step: 'save',
        saves: [
          save({ day: 1 }),
          save({ id: 's2', day: 4, status: 'failed', failed_step: 'save' }),
        ],
      })
    );
    show(sequenceView());
    const button = screen.getByRole('button', { name: 'Save to drafts' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Saved Day 1. Day 4 failed: No answer from the server within 20 seconds. Save again to save the rest.'
    );
  });

  it('asks before saving again, and offers to suppress the recipient', async () => {
    const user = userEvent.setup();
    api.addSuppression.mockResolvedValue({
      added: 1,
      existing: 0,
      rechecked: 0,
    });
    show(approved({ saves: [save()] }));
    const button = screen.getByRole('button', { name: 'Save to drafts' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    expect(
      await screen.findByRole('button', { name: 'Save again' })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(
      screen.getByRole('button', { name: 'Suppress recipient' })
    );
    await user.click(await screen.findByRole('button', { name: 'Add' }));
    expect(api.addSuppression).toHaveBeenCalledWith(
      'space_a',
      'jo@acme.example'
    );
    expect(
      await screen.findByRole('button', { name: 'Suppressed' })
    ).toBeDisabled();
  });

  it("names a check that fails now in the screen's words", async () => {
    const user = userEvent.setup();
    api.saveToDrafts.mockRejectedValue(
      new GtmApiError(
        'conflict',
        "Can't save: recipient_not_suppressed fails.",
        {
          status: 409,
          code: 'check_failed',
          failedChecks: [
            {
              name: 'recipient_not_suppressed',
              passed: false,
              detail: '@acme.example is on the suppression list',
              part: null,
            },
          ],
        }
      )
    );
    show(approved());
    const button = screen.getByRole('button', { name: 'Save to drafts' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Can't save: Recipient not suppressed fails. @acme.example is on the suppression list"
    );
  });

  it('says the draft was deleted when the Brain no longer has it (D-11)', async () => {
    const user = userEvent.setup();
    api.saveToDrafts.mockRejectedValue(
      new GtmApiError('http', 'review item not found', { status: 404 })
    );
    show(approved());
    const button = screen.getByRole('button', { name: 'Save to drafts' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This draft was deleted.'
    );
  });

  it('shows a recipient suppressed earlier as suppressed', async () => {
    show(approved({ saves: [save()], recipient_suppressed: true }));
    expect(
      await screen.findByRole('button', { name: 'Suppressed' })
    ).toBeDisabled();
  });

  it('saves the rest of a sequence to the address of its first days', async () => {
    const user = userEvent.setup();
    api.saveToDrafts.mockResolvedValue({ saves: [] });
    show(
      approved({
        ...sequenceView([
          save({
            day: 1,
            recipient: 'max@acme.example',
            at: '2026-12-01T10:00:00Z',
          }),
          save({ id: 's2', day: 4, status: 'failed' }),
        ]),
        contact_email: null,
      })
    );
    const button = screen.getByRole('button', { name: 'Save to drafts' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await user.click(
      await screen.findByRole('button', { name: 'Save the rest' })
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    expect(dialog).toHaveTextContent('max@acme.example');
    expect(dialog).toHaveTextContent('Send on Dec 4, 2026');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(api.saveToDrafts).toHaveBeenCalledWith(
      expect.any(String),
      expect.not.objectContaining({ recipient: expect.anything() })
    );
  });
});

describe('DraftSavesLine', () => {
  it('counts send dates from the latest saved Day 1', () => {
    render(
      <DraftSavesLine
        view={sequenceView(
          [1, 4, 8].flatMap((day) => [
            save({ id: `a${day}`, day, at: '2026-12-01T10:00:00Z' }),
            save({ id: `b${day}`, day, at: '2026-12-15T10:00:00Z' }),
          ])
        )}
      />
    );
    expect(screen.getByText(/^Saved to drafts by Ada/)).toHaveTextContent(
      'Send Day 4 on Dec 18, 2026 and Day 8 on Dec 22, 2026.'
    );
  });

  it('lists the days not saved for a partly saved sequence', () => {
    render(
      <DraftSavesLine
        view={sequenceView([
          save({ day: 1 }),
          save({ id: 's2', day: 4, status: 'failed' }),
        ])}
      />
    );
    expect(
      screen.getByText(/^Saved Day 1 to drafts by Ada, /)
    ).toHaveTextContent('Day 4 and Day 8 not saved.');
  });
});
