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
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ desktop: true }));
vi.mock('@/client/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/client/platform')>()),
  isDesktop: () => platform.desktop,
}));

import FreshStartLanding, {
  FRESH_START_DONE_KEY,
  freshStartTarget,
  GTM_HOME_PATH,
  WEB_HOME_PATH,
} from '@/routers/FreshStartLanding';

function Where({ label }: { label: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <div>
      <output data-testid="where">{`${label}:${location.pathname}${location.search}`}</output>
      <button onClick={() => navigate('/')}>Sessions</button>
    </div>
  );
}

function renderAt(entry: string) {
  const [pathname, search = ''] = entry.split('?');
  render(
    <MemoryRouter
      initialEntries={[{ pathname, search: search ? `?${search}` : '' }]}
    >
      <Routes>
        <Route element={<FreshStartLanding />}>
          <Route index element={<Where label="sessions" />} />
          <Route path="/gtm" element={<Where label="gtm" />} />
          <Route path="/home" element={<Where label="home" />} />
          <Route path="/settings" element={<Where label="settings" />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
  return () => screen.getByTestId('where').textContent;
}

describe('fresh start landing', () => {
  beforeEach(() => {
    platform.desktop = true;
    window.sessionStorage.clear();
  });

  it('keeps a reloaded window where it was', () => {
    window.sessionStorage.setItem(FRESH_START_DONE_KEY, '1');
    const where = renderAt('/');
    expect(where()).toBe('sessions:/');
  });

  it('marks the window once a page is on screen', () => {
    renderAt('/');
    expect(window.sessionStorage.getItem(FRESH_START_DONE_KEY)).toBe('1');
  });

  it('opens the desktop app on GTM Home', () => {
    const where = renderAt('/');
    expect(where()).toBe('gtm:/gtm?view=home');
  });

  it('keeps Sessions one click away after the landing', async () => {
    const where = renderAt('/');
    await userEvent.click(screen.getByRole('button', { name: 'Sessions' }));
    expect(where()).toBe('sessions:/');
  });

  it('opens the web build on the Home page, with no GTM route', () => {
    platform.desktop = false;
    const where = renderAt('/');
    expect(where()).toBe('home:/home');
  });

  it.each([
    ['/?share_token=abc', 'sessions:/?share_token=abc'],
    ['/settings?tab=models', 'settings:/settings?tab=models'],
    ['/home', 'home:/home'],
    ['/gtm?view=review', 'gtm:/gtm?view=review'],
  ])('leaves a first location of %s as it is', (entry, shown) => {
    const where = renderAt(entry);
    expect(where()).toBe(shown);
  });
});

describe('freshStartTarget', () => {
  it('only redirects the first location of the window', () => {
    const first = { pathname: '/', search: '', key: 'default' };
    expect(freshStartTarget(first, true, false)).toBe(GTM_HOME_PATH);
    expect(freshStartTarget(first, false, false)).toBe(WEB_HOME_PATH);
    expect(freshStartTarget(first, true, true)).toBeNull();
    expect(freshStartTarget({ ...first, key: 'k1' }, true, false)).toBeNull();
  });
});
