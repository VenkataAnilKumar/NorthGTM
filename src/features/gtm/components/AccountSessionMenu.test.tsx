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

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountSession } from '../accountSessions';
import { sampleRun } from '../mocks/fixtures';

const { sessions, openLinkedSession, toastError } = vi.hoisted(() => ({
  sessions: { current: [] as AccountSession[] },
  openLinkedSession: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock('../accountSessions', () => ({
  useAccountSessions: () => sessions.current,
  useOpenLinkedSession: () => openLinkedSession,
}));
vi.mock('sonner', () => ({ toast: { error: toastError } }));
vi.mock('./AccountSessionDialog', () => ({
  default: ({ open, domain }: { open: boolean; domain: string }) =>
    open ? <div role="dialog" aria-label={`dialog ${domain}`} /> : null,
}));

import AccountSessionMenu from './AccountSessionMenu';

const session = (projectId: string, name: string | null): AccountSession => ({
  link: {
    space_id: 'space-1',
    project_id: projectId,
    kind: 'account',
    ref: 'acme.example',
    created_at: '2026-12-01T09:30:00Z',
  },
  name,
});

beforeEach(() => {
  sessions.current = [];
  openLinkedSession.mockReset();
  toastError.mockReset();
});

function setup() {
  const user = userEvent.setup();
  render(<AccountSessionMenu domain="acme.example" runs={[sampleRun()]} />);
  return { user };
}

describe('AccountSessionMenu', () => {
  it('starts a new Session from the primary button', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'New session' }));
    expect(
      screen.getByRole('dialog', { name: 'dialog acme.example' })
    ).toBeTruthy();
  });

  it('shows only New session in the menu when the account has no Sessions', async () => {
    const { user } = setup();
    await user.click(
      screen.getByRole('button', { name: 'Open a session for acme.example' })
    );
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'New session for acme.example',
    ]);
    expect(
      screen.getByText('No sessions for this account yet')
    ).toBeInTheDocument();
  });

  it('reopens an earlier Session from the menu', async () => {
    sessions.current = [
      session('p1', 'Pricing questions'),
      session('p2', null),
    ];
    openLinkedSession.mockResolvedValue('opened');
    const { user } = setup();
    await user.click(
      screen.getByRole('button', { name: 'Open a session for acme.example' })
    );
    expect(await screen.findByText('Earlier sessions')).toBeTruthy();
    expect(
      screen.getByRole('menuitem', { name: /Continue the session from/ })
    ).toBeTruthy();
    await user.click(
      screen.getByRole('menuitem', { name: 'Continue: “Pricing questions”' })
    );
    expect(openLinkedSession).toHaveBeenCalledWith(sessions.current[0].link);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('says so when the linked Session was deleted', async () => {
    sessions.current = [session('p1', 'Pricing questions')];
    openLinkedSession.mockResolvedValue('missing');
    const { user } = setup();
    await user.click(
      screen.getByRole('button', { name: 'Open a session for acme.example' })
    );
    await user.click(
      await screen.findByRole('menuitem', {
        name: 'Continue: “Pricing questions”',
      })
    );
    expect(toastError).toHaveBeenCalledWith(
      'This session no longer exists. It may have been deleted.',
      expect.anything()
    );
  });
});
