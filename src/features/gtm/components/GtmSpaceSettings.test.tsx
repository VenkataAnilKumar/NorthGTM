// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { registerWorkspaceConfigurationNavigationGuard } from '@/lib/workspaceConfigurationNavigationGuard';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGtmSpaceDefaultsStore } from '../spaceDefaults';
import type { SpaceSettings, SpaceSettingsRecord } from '../types';
import GtmSpaceSettings from './GtmSpaceSettings';

const api = vi.hoisted(() => ({
  getSpaceSettings: vi.fn(),
  saveSpaceSettings: vi.fn(),
}));
// The mailbox, suppression list, HubSpot and deletion sections have their
// own tests.
vi.mock('./GtmMailboxSettings', () => ({
  default: () => <div data-testid="mailbox-section" />,
}));
vi.mock('./GtmSuppressionList', () => ({
  default: () => <div data-testid="suppression-section" />,
}));
vi.mock('./GtmHubSpotSettings', () => ({
  default: () => <div data-testid="hubspot-section" />,
}));
vi.mock('./GtmRetentionSettings', () => ({
  default: () => <div data-testid="retention-section" />,
}));
vi.mock('./GtmDeletionLog', () => ({
  default: () => <div data-testid="deletions-section" />,
}));
vi.mock('../deletionLog', () => ({ useDeletionLog: () => ({}) }));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

const spaces = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));
vi.mock('@/store/spaceStore', () => ({
  useSpaceStore: (select: (state: { spaces: unknown }) => unknown) =>
    select({ spaces: spaces.current }),
}));

vi.mock('@/lib/workspaceConfigurationNavigationGuard', () => ({
  registerWorkspaceConfigurationNavigationGuard: vi.fn(() => () => undefined),
}));

function record(
  overrides: Partial<SpaceSettingsRecord> = {}
): SpaceSettingsRecord {
  return {
    space_id: 'space_a',
    revision: 1,
    updated_at: '2026-12-01T00:00:00Z',
    icp: { persona: 'Head of Ops', target_companies: '' },
    offer: '',
    brand_voice: { tone: '', example_email: '' },
    send_policy: {
      max_words: 120,
      banned_phrases: ['synergy'],
      human_owned_from: 'vp',
    },
    ...overrides,
  };
}

beforeEach(() => {
  api.getSpaceSettings.mockReset();
  api.saveSpaceSettings.mockReset();
  vi.mocked(registerWorkspaceConfigurationNavigationGuard).mockClear();
  useGtmSpaceDefaultsStore.setState({ persona: '', offer: '' });
  spaces.current = {
    space_a: { id: 'space_a', status: 'active', sourceType: 'blank' },
  };
});

async function loaded() {
  api.getSpaceSettings.mockResolvedValue(record());
  render(<GtmSpaceSettings spaceId="space_a" />);
  return screen.findByRole('textbox', { name: 'Who to write to' });
}

describe('GtmSpaceSettings', () => {
  it('shows a retry when the settings cannot load', async () => {
    const user = userEvent.setup();
    api.getSpaceSettings.mockRejectedValueOnce(new Error('Brain offline'));
    api.getSpaceSettings.mockResolvedValueOnce(record());
    render(<GtmSpaceSettings spaceId="space_a" />);
    expect(
      screen.getByRole('status', { name: 'Loading GTM settings' })
    ).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('textbox', { name: 'Who to write to' })
    ).toHaveValue('Head of Ops');
  });

  it('saves only after a change and reports the drafts checked again', async () => {
    const user = userEvent.setup();
    await loaded();
    const save = screen.getByRole('button', { name: 'Save GTM settings' });
    expect(save).toBeDisabled();

    const banned = screen.getByRole('textbox', { name: 'Banned phrases' });
    await user.type(banned, '{Enter}circle back');
    expect(screen.getByText('You have unsaved changes.')).toBeInTheDocument();
    api.saveSpaceSettings.mockImplementation(
      async (_id: string, settings: SpaceSettings) => ({
        ...record({ revision: 2, ...settings }),
        rechecked: 3,
      })
    );
    await user.click(save);

    expect(api.saveSpaceSettings).toHaveBeenCalledWith(
      'space_a',
      expect.objectContaining({
        send_policy: {
          max_words: 120,
          banned_phrases: ['synergy', 'circle back'],
          human_owned_from: 'vp',
        },
      })
    );
    expect(
      await screen.findByText('GTM settings saved. Drafts checked again: 3.')
    ).toBeInTheDocument();
    expect(save).toBeDisabled();
    expect(
      screen.getByText('GTM settings saved. Drafts checked again: 3.')
        .parentElement
    ).toHaveFocus();
  });

  it('prefills a Space never saved with the GTM defaults, for the person to save', async () => {
    const user = userEvent.setup();
    useGtmSpaceDefaultsStore.setState({
      persona: 'Head of RevOps',
      offer: 'A two-week pilot',
    });
    api.getSpaceSettings.mockResolvedValue(
      record({
        revision: 0,
        updated_at: null,
        icp: { persona: '', target_companies: '' },
      })
    );
    render(<GtmSpaceSettings spaceId="space_a" />);
    expect(
      await screen.findByRole('textbox', { name: 'Who to write to' })
    ).toHaveValue('Head of RevOps');
    expect(screen.getByRole('textbox', { name: 'Offer' })).toHaveValue(
      'A two-week pilot'
    );
    // Prefilled, not saved: Save is on and nothing went to the Brain.
    expect(
      screen.getByText(
        'Your GTM defaults filled in who to write to and the offer. Save to keep them.'
      )
    ).toBeInTheDocument();
    expect(screen.getByText('You have unsaved changes.')).toBeInTheDocument();
    expect(api.saveSpaceSettings).not.toHaveBeenCalled();
    api.saveSpaceSettings.mockImplementation(
      async (_id: string, settings: SpaceSettings) => ({
        ...record({ revision: 1, ...settings }),
        rechecked: 0,
      })
    );
    await user.click(screen.getByRole('button', { name: 'Save GTM settings' }));
    expect(api.saveSpaceSettings).toHaveBeenCalledWith(
      'space_a',
      expect.objectContaining({
        icp: { persona: 'Head of RevOps', target_companies: '' },
        offer: 'A two-week pilot',
      })
    );
    await waitFor(() =>
      expect(
        screen.queryByText(/Your GTM defaults filled in/)
      ).not.toBeInTheDocument()
    );
  });

  it('never prefills a Space that was saved', async () => {
    useGtmSpaceDefaultsStore.setState({ persona: 'CFO', offer: 'Pilot' });
    api.getSpaceSettings.mockResolvedValue(
      record({ icp: { persona: '', target_companies: '' } })
    );
    render(<GtmSpaceSettings spaceId="space_a" />);
    expect(
      await screen.findByRole('textbox', { name: 'Who to write to' })
    ).toHaveValue('');
    expect(screen.getByRole('textbox', { name: 'Offer' })).toHaveValue('');
    expect(
      screen.getByRole('button', { name: 'Save GTM settings' })
    ).toBeDisabled();
  });

  it('marks an out-of-range word limit and blocks saving', async () => {
    const user = userEvent.setup();
    await loaded();
    const limit = screen.getByRole('spinbutton', { name: 'Word limit' });
    await user.clear(limit);
    await user.type(limit, '5');
    expect(limit).toHaveAttribute('aria-invalid', 'true');
    expect(limit).toHaveAccessibleDescription(
      'Enter a whole number from 10 to 500.'
    );
    expect(
      screen.getByRole('button', { name: 'Save GTM settings' })
    ).toBeDisabled();
  });

  it('keeps the edits when saving fails', async () => {
    const user = userEvent.setup();
    const persona = await loaded();
    await user.clear(persona);
    await user.type(persona, 'CFO');
    api.saveSpaceSettings.mockRejectedValue(new Error('disk full'));
    await user.click(screen.getByRole('button', { name: 'Save GTM settings' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('disk full');
    expect(persona).toHaveValue('CFO');
  });

  it('discards edits back to the saved settings', async () => {
    const user = userEvent.setup();
    const persona = await loaded();
    await user.type(persona, ' team');
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(persona).toHaveValue('Head of Ops');
    expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled();
    expect(persona).toHaveFocus();
  });

  it('is read-only in an archived Space', async () => {
    spaces.current = {
      space_a: { id: 'space_a', status: 'archived', sourceType: 'blank' },
    };
    const persona = await loaded();
    expect(persona).toBeDisabled();
    expect(
      screen.getByText(
        'This Space is read-only, so its GTM settings can’t be changed.'
      )
    ).toBeInTheDocument();
  });

  it('asks before leaving with unsaved changes', async () => {
    const user = userEvent.setup();
    const persona = await loaded();
    const guard = vi.mocked(registerWorkspaceConfigurationNavigationGuard).mock
      .calls[0][0];
    expect(guard.hasPendingChanges()).toBe(false);
    await user.type(persona, '!');
    await waitFor(() => expect(guard.hasPendingChanges()).toBe(true));

    const leaving = guard.flushSave();
    await user.click(
      await screen.findByRole('button', { name: 'Keep editing' })
    );
    await expect(leaving).resolves.toBe(false);

    const again = guard.flushSave();
    await user.click(
      await screen.findByRole('button', { name: 'Discard changes' })
    );
    await expect(again).resolves.toBe(true);
  });

  it('asks who to write to while the settings were never saved', async () => {
    api.getSpaceSettings.mockResolvedValue(
      record({ revision: 0, icp: { persona: '', target_companies: '' } })
    );
    render(<GtmSpaceSettings spaceId="space_a" />);
    expect(
      await screen.findByRole('heading', { name: 'Set who you write to' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Save GTM settings' })
    ).toBeDisabled();
  });

  it('shows the usual description once the settings are saved', async () => {
    await loaded();
    expect(
      screen.queryByRole('heading', { name: 'Set who you write to' })
    ).not.toBeInTheDocument();
  });

  it('limits the basics variant to who to write to and the offer', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    api.getSpaceSettings.mockResolvedValue(
      record({ revision: 0, icp: { persona: '', target_companies: '' } })
    );
    api.saveSpaceSettings.mockImplementation(
      async (_id: string, settings: SpaceSettings) => ({
        ...record(settings),
        revision: 1,
        rechecked: 0,
      })
    );
    render(
      <GtmSpaceSettings
        spaceId="space_a"
        variant="basics"
        groupHeadingLevel="h4"
        onSaved={onSaved}
      />
    );
    const persona = await screen.findByRole('textbox', {
      name: 'Who to write to',
    });
    expect(
      screen.getByRole('heading', { level: 4, name: 'Ideal customer profile' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: 'Tone' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('spinbutton', { name: 'Word limit' })
    ).not.toBeInTheDocument();

    await user.type(persona, 'Head of Sales');
    await user.click(screen.getByRole('button', { name: 'Save GTM settings' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    // Brand voice and send policy keep the values they had.
    const saved = api.saveSpaceSettings.mock.calls[0][1] as SpaceSettings;
    expect(saved.icp.persona).toBe('Head of Sales');
    expect(saved.send_policy).toEqual(record().send_policy);
  });

  it('saves the unsubscribe line and refuses one shorter than 10 characters', async () => {
    const user = userEvent.setup();
    await loaded();
    const line = screen.getByRole('textbox', { name: 'Unsubscribe line' });
    await user.type(line, 'Reply');
    expect(line).toHaveAttribute('aria-invalid', 'true');
    expect(line).toHaveAccessibleDescription('Enter 10 to 200 characters.');
    expect(
      screen.getByRole('button', { name: 'Save GTM settings' })
    ).toBeDisabled();
    await user.type(line, " 'stop' to opt out.");
    api.saveSpaceSettings.mockResolvedValue({ ...record(), rechecked: 0 });
    await user.click(screen.getByRole('button', { name: 'Save GTM settings' }));
    await waitFor(() =>
      expect(api.saveSpaceSettings).toHaveBeenCalledWith(
        'space_a',
        expect.objectContaining({
          unsubscribe_line: "Reply 'stop' to opt out.",
        })
      )
    );
  });

  it('shows the mailbox, suppression list, HubSpot and deletions in the tab, not in GTM setup', async () => {
    api.getSpaceSettings.mockResolvedValue(record());
    const { unmount } = render(<GtmSpaceSettings spaceId="space_a" />);
    expect(await screen.findByTestId('mailbox-section')).toBeInTheDocument();
    expect(screen.getByTestId('suppression-section')).toBeInTheDocument();
    const hubspot = screen.getByTestId('hubspot-section');
    // Delete old records and Deleted records follow HubSpot (D-6, D-7).
    expect(hubspot.nextElementSibling).toBe(
      screen.getByTestId('retention-section')
    );
    expect(screen.getByTestId('retention-section').nextElementSibling).toBe(
      screen.getByTestId('deletions-section')
    );
    unmount();
    render(<GtmSpaceSettings spaceId="space_a" variant="basics" />);
    await screen.findByRole('textbox', { name: 'Who to write to' });
    expect(screen.queryByTestId('mailbox-section')).not.toBeInTheDocument();
    expect(screen.queryByTestId('hubspot-section')).not.toBeInTheDocument();
    expect(screen.queryByTestId('retention-section')).not.toBeInTheDocument();
  });
});
