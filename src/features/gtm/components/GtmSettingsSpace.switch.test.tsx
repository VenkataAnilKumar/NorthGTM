// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

// Settings > Space GTM settings with the real header switcher and form:
// switching Space with unsaved edits asks first, as leaving the section does.

import {
  SettingsHeaderProvider,
  useSettingsHeader,
} from '@/components/Settings/SettingsHeaderContext';
import { useSpaceStore, type Space } from '@/store/spaceStore';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpaceSettingsRecord } from '../types';
import GtmSettingsSpace from './GtmSettingsSpace';

const api = vi.hoisted(() => ({
  getSpaceSettings: vi.fn(),
  saveSpaceSettings: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

function space(id: string, name: string): Space {
  return {
    id,
    name,
    sourceType: 'folder',
    rootPath: `/work/${id}`,
    status: 'active',
    schemaVersion: 1,
    createdAt: 0,
    updatedAt: 0,
  } as Space;
}

function record(spaceId: string, persona: string): SpaceSettingsRecord {
  return {
    space_id: spaceId,
    revision: 1,
    updated_at: '2026-12-01T00:00:00Z',
    icp: { persona, target_companies: '' },
    offer: '',
    brand_voice: { tone: '', example_email: '' },
    send_policy: {
      max_words: 120,
      banned_phrases: [],
      human_owned_from: 'vp',
    },
  };
}

function HeaderSlot() {
  const { setHeaderActionsElement } = useSettingsHeader();
  return <div ref={setHeaderActionsElement} />;
}

const initial = useSpaceStore.getState();

beforeEach(() => {
  api.getSpaceSettings.mockReset();
  api.getSpaceSettings.mockImplementation(async (spaceId: string) =>
    record(spaceId, spaceId === 'space-a' ? 'Head of Ops' : 'CFO')
  );
  useSpaceStore.setState({
    spaces: {
      'space-a': space('space-a', 'Alpha'),
      'space-b': space('space-b', 'Beta'),
    },
    activeSpaceId: 'space-a',
    setActiveSpace: (spaceId: string) =>
      useSpaceStore.setState({ activeSpaceId: spaceId }),
  });
});
afterEach(() => {
  cleanup();
  useSpaceStore.setState(initial, true);
});

async function editAndSwitch() {
  const user = userEvent.setup();
  render(
    <SettingsHeaderProvider activeSection="gtm-space">
      <HeaderSlot />
      <GtmSettingsSpace />
    </SettingsHeaderProvider>
  );
  const persona = await screen.findByRole('textbox', {
    name: 'Who to write to',
  });
  expect(persona).toHaveValue('Head of Ops');
  await user.type(persona, ' and Finance');
  await user.click(
    screen.getByRole('button', { name: 'Space: Alpha. Switch Space' })
  );
  await user.click(await screen.findByRole('menuitemradio', { name: 'Beta' }));
  return user;
}

describe('Settings > Space GTM settings, switching Space', () => {
  it('asks first, and keeps the edits when the person keeps editing', async () => {
    const user = await editAndSwitch();
    await user.click(
      await screen.findByRole('button', { name: 'Keep editing' })
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(useSpaceStore.getState().activeSpaceId).toBe('space-a');
    expect(
      screen.getByRole('textbox', { name: 'Who to write to' })
    ).toHaveValue('Head of Ops and Finance');
  });

  it('switches to the other Space once the person discards', async () => {
    const user = await editAndSwitch();
    await user.click(
      await screen.findByRole('button', { name: 'Discard changes' })
    );
    await waitFor(() =>
      expect(useSpaceStore.getState().activeSpaceId).toBe('space-b')
    );
    expect(
      await screen.findByRole('textbox', { name: 'Who to write to' })
    ).toHaveValue('CFO');
  });
});
