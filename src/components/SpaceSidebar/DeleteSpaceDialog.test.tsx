// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ deleteSpaceAndSessions: vi.fn() }));
vi.mock('@/service/orchestration/spaceDeletion', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/service/orchestration/spaceDeletion')
  >()),
  deleteSpaceAndSessions: mocks.deleteSpaceAndSessions,
}));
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

import { SpaceGtmDataError } from '@/service/orchestration/spaceDeletion';
import { DeleteSpaceDialog } from './DeleteSpaceDialog';

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('DeleteSpaceDialog', () => {
  it('names the GTM data, and offers Retry when it is not deleted (D-5)', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    mocks.deleteSpaceAndSessions
      .mockRejectedValueOnce(new SpaceGtmDataError())
      .mockResolvedValueOnce(undefined);
    render(<DeleteSpaceDialog spaceId="space_a" onClose={onClose} />);

    expect(
      screen.getByText(
        "Delete this Space, its Sessions and its GTM data: accounts, runs, drafts, contacts, deals, settings, and the mailbox password and HubSpot key stored for it? This can't be undone."
      )
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(
      await screen.findByText(
        "This Space's GTM data couldn't be deleted, so the Space wasn't deleted. Retry to finish deleting."
      )
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.deleteSpaceAndSessions).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalled();
  });
});
