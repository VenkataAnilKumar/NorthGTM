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
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const commands = vi.hoisted(() => ({ execute: vi.fn() }));
const review = vi.hoisted(() => ({ refresh: vi.fn(async () => undefined) }));
vi.mock('@/components/Layout/AppCommandProvider', () => ({
  useAppCommand: () => commands.execute,
}));
vi.mock('@/features/gtm/hooks', () => ({
  useGtmRuns: () => ({ data: [], loading: false, error: null }),
  useReviewItems: () => ({
    data: [{ item: { id: 'a' } }, { item: { id: 'b' } }],
    loading: false,
    error: null,
    refresh: review.refresh,
  }),
}));
vi.mock('@/components/Layout/AppShellLayout', () => ({
  default: ({
    sidebar,
    children,
  }: {
    sidebar: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div>
      {sidebar}
      {children}
    </div>
  ),
}));
vi.mock('@/components/Layout/ContentHeader', () => ({
  ContentHeaderFrame: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock('@/features/gtm/components/GtmWorkspace', () => ({
  default: ({ view, account }: { view: string; account: string | null }) => (
    <div>{`workspace:${view}:${account ?? ''}`}</div>
  ),
}));
vi.mock('@/features/gtm/components/GtmSidebar', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/features/gtm/components/GtmSidebar')
  >()),
  default: ({
    onOpenSessions,
    onViewChange,
    pendingReviewCount,
  }: {
    onOpenSessions: () => void;
    onViewChange: (view: string) => void;
    pendingReviewCount: number | null;
  }) => (
    <div>
      <button onClick={onOpenSessions}>Sessions</button>
      <button onClick={() => onViewChange('review')}>Review</button>
      <output>{`pending:${pendingReviewCount}`}</output>
    </div>
  ),
}));

import Gtm from '@/pages/Gtm';
import { APP_COMMAND } from '@/shared/appCommands';

function Where() {
  const location = useLocation();
  return (
    <div data-testid="where">{`${location.pathname}${location.search}`}</div>
  );
}

function renderAt(search: string) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/gtm', search }]}>
      <Routes>
        <Route
          path="/gtm"
          element={
            <>
              <Gtm />
              <Where />
            </>
          }
        />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('GTM page', () => {
  beforeEach(() => {
    commands.execute.mockClear();
    review.refresh.mockClear();
  });

  it.each([
    ['', 'workspace:home:'],
    ['?view=unknown', 'workspace:home:'],
    ['?view=home', 'workspace:home:'],
    ['?view=review', 'workspace:review:'],
    ['?view=accounts&account=acme.example', 'workspace:accounts:acme.example'],
  ])('opens %s as %s', (search, shown) => {
    renderAt(search);
    expect(screen.getByText(shown)).toBeInTheDocument();
  });

  it('shows the pending Review count in the sidebar', () => {
    renderAt('?view=home');
    expect(screen.getByText('pending:2')).toBeInTheDocument();
  });

  it('switches views through the URL', async () => {
    renderAt('?view=home');
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByTestId('where').textContent).toBe('/gtm?view=review');
    // Opening Review fetches the pending queue again.
    expect(review.refresh).toHaveBeenCalledTimes(1);
  });

  it('opens the Session surface from Agents, not Home', async () => {
    renderAt('?view=home');
    await userEvent.click(screen.getByRole('button', { name: 'Sessions' }));
    // Home now leads to GTM Home, so it would loop back here.
    expect(commands.execute).toHaveBeenCalledWith(APP_COMMAND.navigateSessions);
    expect(commands.execute).not.toHaveBeenCalledWith(APP_COMMAND.navigateHome);
  });
});
