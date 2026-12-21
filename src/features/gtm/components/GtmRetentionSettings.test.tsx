// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GtmRetentionSettings from './GtmRetentionSettings';

const api = vi.hoisted(() => ({
  getRetention: vi.fn(),
  previewRetention: vi.fn(),
  saveRetention: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));
vi.mock('../runsPoll', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../runsPoll')>()),
  refreshAllRuns: vi.fn(),
}));
vi.mock('../pagedList', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../pagedList')>()),
  refreshLists: vi.fn(),
}));

function renderSection(readOnly = false) {
  const onDeleted = vi.fn();
  render(
    <GtmRetentionSettings
      spaceId="space_a"
      readOnly={readOnly}
      headingLevel="h2"
      onDeleted={onDeleted}
    />
  );
  return { onDeleted };
}

const toggle = () => screen.getByRole('switch', { name: 'Delete old records' });
const save = () => screen.getByRole('button', { name: 'Save' });

beforeEach(() => {
  vi.clearAllMocks();
  api.getRetention.mockResolvedValue({ days: null });
  api.previewRetention.mockResolvedValue({ runs: 4, drafts: 2 });
  api.saveRetention.mockImplementation(
    async (_space: string, days: number | null) => ({
      days,
      runs: days === null ? 0 : 4,
      drafts: days === null ? 0 : 2,
    })
  );
});

describe('Delete old records', () => {
  it('is off by default, with Save disabled until something changes', async () => {
    renderSection();
    await waitFor(() => expect(toggle()).not.toBeChecked());
    expect(
      screen.queryByRole('spinbutton', { name: 'Older than (days)' })
    ).not.toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('turns on at 90 days and confirms with what a pass deletes now', async () => {
    const user = userEvent.setup();
    const { onDeleted } = renderSection();
    await waitFor(() => expect(toggle()).toBeEnabled());

    await user.click(toggle());
    const days = screen.getByRole('spinbutton', { name: 'Older than (days)' });
    expect(days).toHaveValue(90);
    await user.click(save());

    expect(
      await screen.findByRole('alertdialog', {
        name: 'Delete records older than 90 days?',
      })
    ).toBeInTheDocument();
    expect(
      await screen.findByText('4 runs with their briefs')
    ).toBeInTheDocument();
    expect(
      screen.getByText('2 drafts and their decisions')
    ).toBeInTheDocument();
    expect(screen.getByText('Then it runs once a day.')).toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: 'Deleting as' })
    ).not.toBeInTheDocument();
    expect(api.previewRetention).toHaveBeenCalledWith('space_a', 90);

    await user.click(screen.getByRole('button', { name: 'Turn on' }));
    expect(
      await screen.findByText(
        'Saved. Records older than 90 days are deleted daily.'
      )
    ).toBeInTheDocument();
    expect(api.saveRetention).toHaveBeenCalledWith('space_a', 90);
    expect(onDeleted).toHaveBeenCalled();
    await waitFor(() => expect(save()).toBeDisabled());
  });

  it('refuses days out of range', async () => {
    const user = userEvent.setup();
    renderSection();
    await waitFor(() => expect(toggle()).toBeEnabled());
    await user.click(toggle());
    const days = screen.getByRole('spinbutton', { name: 'Older than (days)' });

    await user.clear(days);
    await user.type(days, '29');
    expect(days).toHaveAttribute('aria-invalid', 'true');
    expect(days).toHaveAccessibleDescription(
      'Enter a number of days from 30 to 3650.'
    );
    await user.click(save());
    expect(api.previewRetention).not.toHaveBeenCalled();
    expect(days).toHaveFocus();
  });

  it('saves a change while on with Save as the confirm button', async () => {
    const user = userEvent.setup();
    api.getRetention.mockResolvedValue({ days: 120 });
    renderSection();
    const days = await screen.findByRole('spinbutton', {
      name: 'Older than (days)',
    });
    expect(toggle()).toBeChecked();

    await user.clear(days);
    await user.type(days, '365');
    await user.click(save());
    await screen.findByText('4 runs with their briefs');
    // The section is hidden behind the dialog: this Save is the dialog's.
    await user.click(save());
    expect(api.saveRetention).toHaveBeenCalledWith('space_a', 365);
  });

  it('turns off without a confirmation', async () => {
    const user = userEvent.setup();
    api.getRetention.mockResolvedValue({ days: 120 });
    renderSection();
    await screen.findByRole('spinbutton', { name: 'Older than (days)' });

    await user.click(toggle());
    await user.click(save());

    expect(
      await screen.findByText('Saved. Old records are kept.')
    ).toBeInTheDocument();
    expect(api.saveRetention).toHaveBeenCalledWith('space_a', null);
    expect(api.previewRetention).not.toHaveBeenCalled();
  });

  it('shows Saving while it saves', async () => {
    const user = userEvent.setup();
    api.getRetention.mockResolvedValue({ days: 120 });
    api.saveRetention.mockReturnValue(new Promise(() => undefined));
    renderSection();
    await screen.findByRole('spinbutton', { name: 'Older than (days)' });

    await user.click(toggle());
    await user.click(save());

    expect(screen.getByRole('button', { name: 'Saving' })).toBeDisabled();
  });

  it('keeps the dialog open with Retry when the save fails', async () => {
    const user = userEvent.setup();
    api.saveRetention.mockRejectedValueOnce(new Error('Brain offline'));
    renderSection();
    await waitFor(() => expect(toggle()).toBeEnabled());
    await user.click(toggle());
    await user.click(save());
    await screen.findByText('4 runs with their briefs');

    await user.click(screen.getByRole('button', { name: 'Turn on' }));
    expect(
      await screen.findByText("Couldn't save: Brain offline")
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByText(
        'Saved. Records older than 90 days are deleted daily.'
      )
    ).toBeInTheDocument();
  });

  it('shows the setting as text in a read-only Space (D-13)', async () => {
    api.getRetention.mockResolvedValue({ days: 120 });
    renderSection(true);

    expect(
      await screen.findByText('Older than (days): 120')
    ).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Save' })
    ).not.toBeInTheDocument();
  });
});
