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
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ desktop: true }));
vi.mock('@/client/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/client/platform')>()),
  isDesktop: () => platform.desktop,
}));
vi.mock('@/components/Layout/AppShellLayout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/Layout/ContentHeader', () => ({
  ContentHeaderFrame: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock('@/features/gtm/components/GtmWorkspace', () => ({
  default: () => <div>gtm workspace</div>,
}));
vi.mock('@/features/gtm/components/GtmSidebar', () => ({
  default: () => null,
}));

import Gtm from '@/pages/Gtm';

function renderGtm() {
  render(
    <MemoryRouter initialEntries={['/gtm?view=accounts']}>
      <Routes>
        <Route path="/gtm" element={<Gtm />} />
        <Route path="/home" element={<div>home page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('GTM route by platform', () => {
  beforeEach(() => {
    platform.desktop = true;
  });

  it('opens GTM in the desktop app', () => {
    renderGtm();
    expect(screen.getByText('gtm workspace')).toBeInTheDocument();
  });

  it('sends the web build to Home, where every /gtm call would fail', () => {
    platform.desktop = false;
    renderGtm();
    expect(screen.getByText('home page')).toBeInTheDocument();
    expect(screen.queryByText('gtm workspace')).toBeNull();
  });
});
