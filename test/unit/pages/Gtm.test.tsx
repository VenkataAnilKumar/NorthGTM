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
import { describe, expect, it, vi } from 'vitest';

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
vi.mock('@/features/gtm/components/GtmSidebar', () => ({
  default: ({ onBack }: { onBack: () => void }) => (
    <button onClick={onBack}>Back</button>
  ),
}));

import Gtm from '@/pages/Gtm';

function Where() {
  const location = useLocation();
  return (
    <div data-testid="where">{`${location.pathname}${location.search}`}</div>
  );
}

function renderAt(state?: unknown) {
  render(
    <MemoryRouter
      initialEntries={[{ pathname: '/gtm', search: '?view=accounts', state }]}
    >
      <Routes>
        <Route path="/gtm" element={<Gtm />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('GTM page Back', () => {
  it('returns to the page GTM was opened from', async () => {
    renderAt({ from: '/?space=s1' });
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('where').textContent).toBe('/?space=s1');
  });

  it('falls back to Home when the origin is unknown or not an internal route', async () => {
    renderAt({ from: 'https://evil.example/' });
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('where').textContent).toBe('/home');
  });
});
