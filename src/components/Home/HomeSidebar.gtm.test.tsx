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

// Load the HTTP client first, as the app does at boot, so the auth store
// and i18n settle their import cycle in the same order.
import '@/api/http';

import HomeSidebar from '@/components/Home/HomeSidebar';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ desktop: true }));
vi.mock('@/client/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/client/platform')>()),
  isDesktop: () => platform.desktop,
  isWeb: () => !platform.desktop,
}));
vi.mock('@/components/Layout/AppCommandProvider', () => ({
  useAppCommand: () => vi.fn(),
}));
vi.mock('@/hooks/useSpaceSwitch', () => ({
  useSpaceSwitch: () => ({ switchToSpace: vi.fn() }),
}));
vi.mock('@/hooks/useSpaceAttention', () => ({
  useSpaceAttention: () => ({}),
  useSessionAttention: () => ({}),
}));
vi.mock('@/hooks/useSessionNavStatuses', () => ({
  useSessionNavStatuses: () => {},
}));
vi.mock('@/components/SpaceSidebar/SessionControlDialogs', () => ({
  SessionControlDialogs: () => null,
}));
vi.mock('@/components/Home/NewSpaceDialog', () => ({ default: () => null }));
vi.mock('@/components/Home/hooks/useNewSpaceCreation', () => ({
  useNewSpaceCreation: () => ({
    createBlankSpace: vi.fn(),
    createSpaceFromFolder: vi.fn(),
  }),
}));

function renderSidebar() {
  render(
    <MemoryRouter initialEntries={['/']}>
      <HomeSidebar />
    </MemoryRouter>
  );
  return screen.getByRole('complementary', { name: 'Agents' });
}

describe('HomeSidebar GTM tab', () => {
  beforeEach(() => {
    platform.desktop = true;
  });

  it('shows GTM in the desktop app', () => {
    const sidebar = renderSidebar();
    expect(
      within(sidebar).getByRole('button', { name: 'GTM' })
    ).toBeInTheDocument();
  });

  it('hides GTM in the web build, where its API is not served', () => {
    platform.desktop = false;
    const sidebar = renderSidebar();
    expect(within(sidebar).queryByRole('button', { name: 'GTM' })).toBeNull();
    // The other entries stay.
    expect(
      within(sidebar).getByRole('button', { name: 'Connectors' })
    ).toBeInTheDocument();
  });
});
