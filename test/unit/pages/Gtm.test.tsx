// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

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
  useReviewPage: () => ({
    items: [{ item: { id: 'a' } }, { item: { id: 'b' } }],
    total: 2,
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
  default: ({
    view,
    account,
    run,
    onReviewRunHandled,
  }: {
    view: string;
    account: string | null;
    run: string | null;
    onReviewRunHandled: () => void;
  }) => (
    <>
      <div>{`workspace:${view}:${account ?? ''}`}</div>
      {run ? (
        <button onClick={onReviewRunHandled}>{`Run ${run}`}</button>
      ) : null}
    </>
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

  it('passes Review the run to open, and drops it from the address once read', async () => {
    renderAt('?view=review&run=run-1');
    await userEvent.click(screen.getByRole('button', { name: 'Run run-1' }));
    expect(screen.getByTestId('where').textContent).toBe('/gtm?view=review');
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
