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

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleBrief } from '../mocks/fixtures';

const mocks = vi.hoisted(() => ({
  startSessionInSpace: vi.fn(),
  linkSessionToAccount: vi.fn(),
  unlinkSession: vi.fn(),
  showSession: vi.fn(),
  switchToSpace: vi.fn(),
  toastWarning: vi.fn(),
  beforeCreate: vi.fn(),
  startTask: vi.fn(),
}));
vi.mock('@/lib/startSessionInSpace', () => ({
  startSessionInSpace: mocks.startSessionInSpace,
}));
vi.mock('../accountSessions', () => ({
  linkSessionToAccount: mocks.linkSessionToAccount,
  unlinkSession: mocks.unlinkSession,
  useShowSession: () => mocks.showSession,
}));
vi.mock('@/hooks/useSpaceSwitch', () => ({
  useSpaceSwitch: () => ({ switchToSpace: mocks.switchToSpace }),
}));
vi.mock('@/hooks/useModelConfigCheck', () => ({
  useModelConfigCheck: () => ({ hasModel: true }),
}));
vi.mock('@/hooks/useNewSessionModelQuota', () => ({
  useNewSessionModelQuota: () => ({
    blocked: false,
    error: undefined,
    beforeCreate: mocks.beforeCreate,
  }),
}));
vi.mock('sonner', () => ({ toast: { warning: mocks.toastWarning } }));

import { useProjectRuntimeStore } from '@/store/projectRuntimeStore';
import { useSpaceStore, type Space } from '@/store/spaceStore';
import AccountSessionDialog from './AccountSessionDialog';

// Stored ids are passed through untouched, whatever they look like.
const PROJECT_ID = 'Proj_ABC/123';

const space = (id: string, name: string, updatedAt: number): Space => ({
  id,
  name,
  sourceType: 'blank',
  status: 'active',
  schemaVersion: 1,
  createdAt: 1,
  updatedAt,
});

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
  mocks.beforeCreate.mockResolvedValue(undefined);
  mocks.linkSessionToAccount.mockResolvedValue({});
  // As the real one does: open, run beforeStart, then start the first task.
  mocks.startSessionInSpace.mockImplementation(
    async ({ onOpened, beforeStart }) => {
      onOpened(PROJECT_ID);
      await beforeStart?.(PROJECT_ID);
      mocks.startTask(PROJECT_ID);
      return PROJECT_ID;
    }
  );
  useSpaceStore.setState({
    activeSpaceId: 'space-a',
    spaces: {
      'space-a': space('space-a', 'Outbound', 1),
      'space-b': space('space-b', 'Partners', 2),
    },
    projectIdIndex: {},
  });
  useProjectRuntimeStore.setState({ activeProjectId: null });
  // As the real one does on success: the Space becomes active.
  mocks.switchToSpace.mockImplementation(async (spaceId: string) => {
    useSpaceStore.setState({ activeSpaceId: spaceId });
    return true;
  });
});

/**
 * The user is in an archived Space, which can't hold a new Session, so the
 * dialog picks Partners, the newest Space that can, and switches to it.
 */
function inArchivedSpace() {
  useSpaceStore.setState((state) => ({
    activeSpaceId: 'space-old',
    spaces: {
      ...state.spaces,
      'space-old': { ...space('space-old', 'Old', 3), status: 'archived' },
    },
  }));
  useProjectRuntimeStore.setState({ activeProjectId: 'session-old' });
}

async function startWith(
  user: ReturnType<typeof userEvent.setup>,
  request: string
) {
  await user.type(
    screen.getByRole('textbox', {
      name: 'What should this session work on?',
    }),
    request
  );
  await user.click(screen.getByRole('button', { name: 'Start session' }));
}

function setup(brief = true) {
  const user = userEvent.setup();
  const onOpenChange = vi.fn();
  render(
    <AccountSessionDialog
      open
      onOpenChange={onOpenChange}
      domain="acme.example"
      brief={
        brief
          ? { brief: sampleBrief(), createdAt: '2026-12-01T09:30:00Z' }
          : null
      }
    />
  );
  return { user, onOpenChange };
}

describe('AccountSessionDialog', () => {
  it('starts a team Session in the active Space with the brief as context, and links it', async () => {
    const { user, onOpenChange } = setup();
    expect(
      screen.getByRole('dialog', { name: 'New session for acme.example' })
    ).toBeTruthy();
    const start = screen.getByRole('button', { name: 'Start session' });
    expect((start as HTMLButtonElement).disabled).toBe(true);

    await user.type(
      screen.getByRole('textbox', {
        name: 'What should this session work on?',
      }),
      'Find their pricing'
    );
    await user.click(start);

    await waitFor(() => expect(mocks.startSessionInSpace).toHaveBeenCalled());
    const input = mocks.startSessionInSpace.mock.calls[0][0];
    expect(input.spaceId).toBe('space-a');
    expect(input.sessionMode).toBe('workforce');
    expect(input.message.startsWith('Find their pricing\n')).toBe(true);
    expect(input.message).toContain('Acme sells logistics software.');
    expect(input.message).toContain('https://acme.example/');
    expect(mocks.switchToSpace).not.toHaveBeenCalled();
    expect(mocks.linkSessionToAccount).toHaveBeenCalledWith(
      'space-a',
      PROJECT_ID,
      'acme.example'
    );
    expect(mocks.showSession).toHaveBeenCalledWith('space-a');
    expect(onOpenChange).toHaveBeenCalledWith(false);
    // Linked before the first task, so the Brain treats it as an account
    // Session from its first tool call.
    await waitFor(() => expect(mocks.startTask).toHaveBeenCalled());
    expect(mocks.linkSessionToAccount.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.startTask.mock.invocationCallOrder[0]
    );
  });

  it('removes the link when the server refuses the Session after it opened', async () => {
    const link = { project_id: PROJECT_ID };
    mocks.linkSessionToAccount.mockResolvedValue(link);
    mocks.unlinkSession.mockResolvedValue(undefined);
    mocks.startSessionInSpace.mockImplementation(
      async ({ onOpened, onRejected }) => {
        onOpened(PROJECT_ID);
        onRejected(PROJECT_ID);
        throw new Error('rejected');
      }
    );
    const { user } = setup();
    await user.type(
      screen.getByRole('textbox', {
        name: 'What should this session work on?',
      }),
      'Plan outreach'
    );
    await user.click(screen.getByRole('button', { name: 'Start session' }));
    await waitFor(() => expect(mocks.unlinkSession).toHaveBeenCalledWith(link));
  });

  it('does not start the first task when the link is not saved', async () => {
    mocks.linkSessionToAccount.mockRejectedValue(new Error('Brain down'));
    const { user } = setup();
    await user.type(
      screen.getByRole('textbox', {
        name: 'What should this session work on?',
      }),
      'Plan outreach'
    );
    await user.click(screen.getByRole('button', { name: 'Start session' }));
    await waitFor(() => expect(mocks.toastWarning).toHaveBeenCalled());
    expect(mocks.showSession).toHaveBeenCalled();
    expect(mocks.toastWarning.mock.calls[0][0]).toMatch(
      /couldn’t be linked to acme\.example, so its first message wasn’t sent/
    );
    await waitFor(() =>
      expect(mocks.startSessionInSpace.mock.results[0]?.value).rejects.toThrow(
        'Session link not saved'
      )
    );
    expect(mocks.startTask).not.toHaveBeenCalled();
  });

  it('keeps the request and shows the error when the Session never opened', async () => {
    mocks.startSessionInSpace.mockRejectedValue(new Error('No model'));
    const { user, onOpenChange } = setup(false);
    expect(
      screen.getByText(/This account has no research brief yet/)
    ).toBeTruthy();
    await user.type(
      screen.getByRole('textbox', {
        name: 'What should this session work on?',
      }),
      'Plan outreach'
    );
    await user.click(screen.getByRole('button', { name: 'Start session' }));
    expect(
      await screen.findByText('The session didn’t start: No model')
    ).toBeTruthy();
    expect(mocks.linkSessionToAccount).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(
      (
        screen.getByRole('textbox', {
          name: 'What should this session work on?',
        }) as HTMLTextAreaElement
      ).value
    ).toBe('Plan outreach');
  });

  it('switches to the chosen Space and stays there once the Session opens', async () => {
    inArchivedSpace();
    const { user } = setup();
    await startWith(user, 'Find their pricing');
    await waitFor(() => expect(mocks.startTask).toHaveBeenCalled());
    expect(mocks.switchToSpace).toHaveBeenCalledTimes(1);
    expect(mocks.switchToSpace).toHaveBeenCalledWith('space-b', {
      project: null,
      tab: null,
      hydrate: false,
    });
    expect(mocks.startSessionInSpace.mock.calls[0][0].spaceId).toBe('space-b');
    expect(mocks.showSession).toHaveBeenCalledWith('space-b');
  });

  it('switches back to the previous Space and Session when the Session never opened', async () => {
    inArchivedSpace();
    mocks.startSessionInSpace.mockRejectedValue(new Error('No model'));
    const { user, onOpenChange } = setup();
    await startWith(user, 'Plan outreach');
    expect(
      await screen.findByText('The session didn’t start: No model')
    ).toBeTruthy();
    expect(mocks.switchToSpace).toHaveBeenCalledTimes(2);
    expect(mocks.switchToSpace).toHaveBeenLastCalledWith('space-old', {
      project: 'session-old',
      tab: null,
    });
    expect(useSpaceStore.getState().activeSpaceId).toBe('space-old');
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it('does not switch back when something else moved the app meanwhile', async () => {
    inArchivedSpace();
    mocks.startSessionInSpace.mockImplementation(async () => {
      useSpaceStore.setState({ activeSpaceId: 'space-a' });
      throw new Error('No model');
    });
    const { user } = setup();
    await startWith(user, 'Plan outreach');
    expect(
      await screen.findByText('The session didn’t start: No model')
    ).toBeTruthy();
    expect(mocks.switchToSpace).toHaveBeenCalledTimes(1);
    expect(useSpaceStore.getState().activeSpaceId).toBe('space-a');
  });
});
