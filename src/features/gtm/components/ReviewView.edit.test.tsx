// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

// Load the HTTP client first, as the app does at boot, so the auth store
// and i18n settle their import cycle in the same order.
import '@/api/http';

import { useAuthStore } from '@/store/authStore';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import { sampleApproval, sampleReviewView } from '../mocks/fixtures';
import { useReviewerStore } from '../reviewerStore';
import type { Battlecard, LaunchKit, ReviewItemView } from '../types';
import ReviewView from './ReviewView';

type Handler = (...args: unknown[]) => Promise<unknown>;

function setup(
  view: ReviewItemView = sampleReviewView(),
  handlers: Partial<Record<'approve' | 'save' | 'discard', Handler>> = {}
) {
  const props = {
    onApprove: vi.fn(
      (handlers.approve as never) ??
        (async (_id: string, name: string) => sampleApproval(view, name))
    ),
    onReject: vi.fn(async () => undefined),
    onSaveEdit: vi.fn(handlers.save ?? (async () => undefined)),
    onDiscardEdit: vi.fn(handlers.discard ?? (async () => undefined)),
    onRetry: vi.fn(),
  };
  render(
    <ReviewView
      status="pending"
      onStatusChange={vi.fn()}
      items={[view]}
      loading={false}
      error={null}
      {...props}
    />
  );
  return props;
}

const conflict = () =>
  new GtmApiError('http', 'This item changed after you opened it.', {
    status: 409,
  });

function battlecardView(): ReviewItemView {
  const view = sampleReviewView();
  const card: Battlecard = {
    id: 'run:battlecard',
    account_id: 'acme.example',
    overview: ['c1'],
    products_and_pricing: [],
    who_they_sell_to: [],
    positioning: [
      {
        text: 'We close the books in days.',
        claim_ids: ['c1'],
        offer_quote: 'close the books in days',
      },
    ],
    objections: [
      {
        objection: 'We already use Acme.',
        answer: 'Teams switch for the faster close.',
        claim_ids: ['c1'],
        offer_quote: 'faster close',
      },
    ],
    offer: 'We help finance teams close the books in days.',
    positioning_in_offer: [true],
    objections_in_offer: [true],
  };
  return { ...view, draft: null, battlecard: card };
}

beforeEach(() => {
  localStorage.clear();
  useReviewerStore.setState({ reviewer: 'Sam', rememberedName: '' });
  useAuthStore.setState({ username: null, email: null });
});

describe('ReviewView editing', () => {
  it('needs a name before Edit can be used', () => {
    useReviewerStore.setState({ reviewer: '' });
    setup();
    const edit = screen.getByRole('button', { name: 'Edit' });
    expect(edit).toBeDisabled();
    expect(edit).toHaveAccessibleDescription(
      'Enter your name in Reviewing as to edit.'
    );
  });

  it('saves the edited draft with its revision and the claims picked', async () => {
    const user = userEvent.setup();
    const { onSaveEdit } = setup();
    await user.click(screen.getByRole('button', { name: 'Edit' }));

    const subject = screen.getByRole('textbox', { name: 'Subject' });
    expect(subject).toHaveFocus();
    expect(subject).toHaveValue('Faster dispatch at Acme');
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();

    const body = screen.getByRole('textbox', { name: 'Body' });
    await user.clear(body);
    await user.type(body, 'Hi Dana, a shorter note.');
    await user.click(screen.getByRole('button', { name: 'Claims used: 1' }));
    // Only claims that cite an opened page can be picked.
    expect(
      screen.queryByLabelText('Acme employs about 400 people.')
    ).toBeNull();
    await user.click(screen.getByLabelText('Acme sells logistics software.'));
    await user.click(screen.getByRole('button', { name: 'Save edit' }));

    await waitFor(() =>
      expect(onSaveEdit).toHaveBeenCalledWith('item-1', 'Sam', 0, {
        draft: {
          subject: 'Faster dispatch at Acme',
          body: 'Hi Dana, a shorter note.',
          claim_ids: [],
        },
      })
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Edit saved. Checks ran again.'
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus()
    );
  });

  it('lists a claim with no source only to untick it', async () => {
    const user = userEvent.setup();
    const view = sampleReviewView();
    const { onSaveEdit } = setup({
      ...view,
      draft: { ...view.draft!, claim_ids: ['c1', 'c2'] },
    });
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Claims used: 2' }));
    const unsupported = screen.getByRole('checkbox', {
      name: /Acme employs about 400 people\./,
    });
    expect(unsupported).toHaveAccessibleName(
      /^Acme employs about 400 people\.\s*No source$/
    );
    await user.click(unsupported);
    // Still listed while open, so it can be ticked back.
    expect(unsupported).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Save edit' }));
    await waitFor(() =>
      expect(onSaveEdit).toHaveBeenCalledWith(
        'item-1',
        'Sam',
        0,
        expect.objectContaining({
          draft: expect.objectContaining({ claim_ids: ['c1'] }),
        })
      )
    );
  });

  it('blocks a save with an empty field and focuses it', async () => {
    const user = userEvent.setup();
    const { onSaveEdit } = setup();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const body = screen.getByRole('textbox', { name: 'Body' });
    await user.clear(body);
    await user.click(screen.getByRole('button', { name: 'Save edit' }));

    expect(screen.getByText('Enter Body.')).toBeInTheDocument();
    expect(body).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(body).toHaveFocus());
    expect(onSaveEdit).not.toHaveBeenCalled();
  });

  it('asks before Cancel loses changes, and not when there are none', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Body' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.type(screen.getByRole('textbox', { name: 'Body' }), ' More.');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(
      within(dialog).getByText('Discard your changes?')
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: 'Keep editing' })
    );
    // The dialog's closing animation leaves the page hidden for a moment.
    expect(await screen.findByRole('textbox', { name: 'Body' })).toHaveValue(
      'Hi Dana, Acme sells logistics software. Worth a short chat? More.'
    );

    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Discard',
      })
    );
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Body' })).toBeNull()
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus()
    );
  });

  it('keeps the text and offers Reload when the item changed meanwhile', async () => {
    const user = userEvent.setup();
    const { onRetry } = setup(sampleReviewView(), {
      save: async () => Promise.reject(conflict()),
    });
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.type(screen.getByRole('textbox', { name: 'Body' }), ' More.');
    await user.click(screen.getByRole('button', { name: 'Save edit' }));

    expect(
      await screen.findByText(
        'This item changed after you opened it. Reload to see the current version.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Body' })).toHaveValue(
      'Hi Dana, Acme sells logistics software. Worth a short chat? More.'
    );
    await user.click(screen.getByRole('button', { name: 'Reload' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('shows the conflict when Approve meets a newer revision', async () => {
    const user = userEvent.setup();
    setup(sampleReviewView(), {
      approve: async () => Promise.reject(conflict()),
    });
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    expect(
      await screen.findByRole('button', { name: 'Reload' })
    ).toBeInTheDocument();
  });

  it('says the draft was deleted when Approve or Save edit finds it gone (D-11)', async () => {
    const user = userEvent.setup();
    const gone = () =>
      Promise.reject(
        new GtmApiError('http', 'review item not found', { status: 404 })
      );
    setup(sampleReviewView(), { approve: gone, save: gone });

    await user.click(screen.getByRole('button', { name: 'Approve' }));
    expect(
      await screen.findByText('This draft was deleted.')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Save edit' }));
    expect(await screen.findAllByText('This draft was deleted.')).toHaveLength(
      2
    );
  });

  it('names any other save failure', async () => {
    const user = userEvent.setup();
    setup(sampleReviewView(), {
      save: async () =>
        Promise.reject(new GtmApiError('http', 'Brain is not running')),
    });
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Save edit' }));
    expect(
      await screen.findByText("Couldn't save: Brain is not running")
    ).toBeInTheDocument();
  });
});

describe('ReviewView edited item', () => {
  function editedView(): ReviewItemView {
    const view = sampleReviewView(undefined, { revision: 2 });
    return {
      ...view,
      draft: { ...view.draft!, body: 'Edited body.' },
      original: {
        draft: view.draft,
        sequence: null,
        battlecard: null,
        launch_kit: null,
      },
      edited_by: 'Dana',
      edited_at: '2026-12-15T10:00:00Z',
    };
  }

  it('labels the edit and shows the original without checks', async () => {
    const user = userEvent.setup();
    setup(editedView());
    // The tag, and the Version toggle's first option.
    expect(screen.getAllByText('Edited')).toHaveLength(2);
    expect(screen.getByText(/^Edited by Dana, /)).toBeInTheDocument();
    expect(screen.getByText('Edited body.')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Checks' })).toBeInTheDocument();

    const version = screen.getByRole('radiogroup', { name: 'Version' });
    await user.click(within(version).getByRole('radio', { name: 'Original' }));
    expect(
      screen.getByText(
        'Hi Dana, Acme sells logistics software. Worth a short chat?'
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Checks' })).toBeNull();
  });

  it('discards the edit after asking, with the loaded revision', async () => {
    const user = userEvent.setup();
    const { onDiscardEdit } = setup(editedView());
    await user.click(screen.getByRole('button', { name: 'Discard edit' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Discard this edit?')).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: 'Discard edit' })
    );
    await waitFor(() =>
      expect(onDiscardEdit).toHaveBeenCalledWith('item-1', 'Sam', 2)
    );
  });

  it('approves with the revision it loaded', async () => {
    const user = userEvent.setup();
    const { onApprove } = setup(editedView());
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(onApprove).toHaveBeenCalledWith('item-1', 'Sam', 2)
    );
  });
});

describe('EditForm by kind', () => {
  it('removes a claim, adds a point and removes an objection on a battlecard', async () => {
    const user = userEvent.setup();
    const { onSaveEdit } = setup(battlecardView());
    await user.click(screen.getByRole('button', { name: 'Edit' }));

    expect(
      screen.getByText('We help finance teams close the books in days.')
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Remove claim from Overview' })
    );
    await user.click(screen.getByRole('button', { name: 'Add point' }));
    const point2 = screen.getByRole('textbox', { name: 'Point 2' });
    await waitFor(() => expect(point2).toHaveFocus());
    await user.type(point2, 'Setup takes a day.');
    await user.click(
      screen.getByRole('button', { name: 'Remove objection 1' })
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Add objection' })
      ).toHaveFocus()
    );
    await user.click(screen.getByRole('button', { name: 'Save edit' }));

    await waitFor(() => expect(onSaveEdit).toHaveBeenCalled());
    const output = onSaveEdit.mock.calls[0][3] as {
      battlecard: Battlecard;
    };
    expect(output.battlecard.overview).toEqual([]);
    expect(output.battlecard.positioning).toHaveLength(2);
    expect(output.battlecard.positioning[1].text).toBe('Setup takes a day.');
    expect(output.battlecard.objections).toEqual([]);
  });

  it('adds a slide and a bullet to a launch kit', async () => {
    const user = userEvent.setup();
    const base = sampleReviewView();
    const kit: LaunchKit = {
      id: 'run:launch_kit',
      account_id: 'acme.example',
      email: { subject: 'Acme 2.0 is out', body: 'Read more.', claim_ids: [] },
      one_pager: {
        title: 'Acme 2.0',
        paragraphs: [{ text: 'Acme 2.0 ships today.', claim_ids: ['c1'] }],
      },
      slides: [
        {
          title: 'What is new',
          bullets: [{ text: 'Faster dispatch', claim_ids: ['c1'] }],
        },
      ],
    };
    const { onSaveEdit } = setup({ ...base, draft: null, launch_kit: kit });
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Add slide' }));
    await user.type(
      screen.getAllByRole('textbox', { name: 'Title' })[2],
      'Pricing'
    );
    await user.click(screen.getAllByRole('button', { name: 'Add bullet' })[1]);
    await user.type(
      screen.getAllByRole('textbox', { name: 'Bullet 1' })[1],
      'Free'
    );
    await user.click(screen.getByRole('button', { name: 'Save edit' }));

    await waitFor(() => expect(onSaveEdit).toHaveBeenCalled());
    const output = onSaveEdit.mock.calls[0][3] as { launch_kit: LaunchKit };
    expect(output.launch_kit.slides[1]).toEqual({
      title: 'Pricing',
      bullets: [{ text: 'Free', claim_ids: [] }],
    });
  });
});
