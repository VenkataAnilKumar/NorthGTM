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

import { registerWorkspaceConfigurationNavigationGuard } from '@/lib/workspaceConfigurationNavigationGuard';
import { useSpaceStore, type Space } from '@/store/spaceStore';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GtmSpaceSwitcher from './GtmSpaceSwitcher';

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

const initial = useSpaceStore.getState();
let setActiveSpace: ReturnType<typeof vi.fn>;
let unregister: (() => void) | null = null;

beforeEach(() => {
  setActiveSpace = vi.fn();
  useSpaceStore.setState({
    spaces: {
      'space-a': space('space-a', 'Alpha'),
      'space-b': space('space-b', 'Beta'),
    },
    activeSpaceId: 'space-a',
    setActiveSpace,
  });
});
afterEach(() => {
  cleanup();
  unregister?.();
  unregister = null;
  useSpaceStore.setState(initial, true);
});

/** A guard like the Space GTM settings form's, answered by the test. */
function guard(dirty: boolean) {
  let answer: (leave: boolean) => void = () => undefined;
  const flushSave = vi.fn(
    () => new Promise<boolean>((resolve) => (answer = resolve))
  );
  unregister = registerWorkspaceConfigurationNavigationGuard({
    hasPendingChanges: () => dirty,
    flushSave,
  });
  return { flushSave, answer: (leave: boolean) => answer(leave) };
}

async function chooseBeta() {
  const user = userEvent.setup();
  render(<GtmSpaceSwitcher />);
  await user.click(
    screen.getByRole('button', { name: 'Space: Alpha. Switch Space' })
  );
  await user.click(await screen.findByRole('menuitemradio', { name: 'Beta' }));
}

describe('GtmSpaceSwitcher', () => {
  it('switches Space at once when nothing is unsaved', async () => {
    const { flushSave } = guard(false);
    await chooseBeta();
    expect(flushSave).not.toHaveBeenCalled();
    expect(setActiveSpace).toHaveBeenCalledWith('space-b');
  });

  it('asks before switching when Space GTM settings are unsaved', async () => {
    const { flushSave, answer } = guard(true);
    await chooseBeta();
    expect(flushSave).toHaveBeenCalledTimes(1);
    expect(setActiveSpace).not.toHaveBeenCalled();

    await act(async () => answer(true));
    expect(setActiveSpace).toHaveBeenCalledWith('space-b');
  });

  it('stays on the Space when the person keeps editing', async () => {
    const { flushSave, answer } = guard(true);
    await chooseBeta();
    expect(flushSave).toHaveBeenCalledTimes(1);

    await act(async () => answer(false));
    expect(setActiveSpace).not.toHaveBeenCalled();
  });

  it('does not ask when the current Space is chosen again', async () => {
    const user = userEvent.setup();
    const { flushSave } = guard(true);
    render(<GtmSpaceSwitcher />);
    await user.click(
      screen.getByRole('button', { name: 'Space: Alpha. Switch Space' })
    );
    await user.click(
      await screen.findByRole('menuitemradio', { name: 'Alpha' })
    );
    expect(flushSave).not.toHaveBeenCalled();
    expect(setActiveSpace).not.toHaveBeenCalled();
  });
});
