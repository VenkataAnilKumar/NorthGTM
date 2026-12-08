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

// The real run notifier and a GTM page reader mounted together share one
// poll: one timer, and each tick fetches what both need once.

import { act, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GtmRunNotifications from './components/GtmRunNotifications';
import { IDLE_POLL_INTERVAL_MS, useGtmRuns } from './hooks';
import { sampleRun } from './mocks/fixtures';

const api = vi.hoisted(() => ({ listRuns: vi.fn() }));
vi.mock('./api', async () => ({
  ...(await vi.importActual<typeof import('./api')>('./api')),
  ...api,
}));
vi.mock('@/client/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/client/platform')>()),
  isDesktop: () => true,
}));
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}));

/** Reads runs as the GTM page does (`src/pages/Gtm.tsx`). */
function PageRuns({ spaceId }: { spaceId: string | null }) {
  const runs = useGtmRuns(spaceId);
  return <output data-testid="page-runs">{runs.data.length}</output>;
}

async function flush(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  api.listRuns.mockReset();
  api.listRuns.mockResolvedValue([sampleRun()]);
});
afterEach(() => vi.useRealTimers());

describe('one runs poll for the notifier and the GTM page', () => {
  it.each([
    ['in a Space', 'space_a', 3],
    ['with no Space', null, 1],
  ])(
    'keeps one timer while both are mounted, %s',
    async (_label, spaceId, perTick) => {
      // Let timers the test environment set up first run out.
      await flush(60_000);
      const baseline = vi.getTimerCount();
      const view = render(
        <MemoryRouter>
          <GtmRunNotifications />
          <PageRuns spaceId={spaceId} />
        </MemoryRouter>
      );
      await flush();
      expect(vi.getTimerCount()).toBe(baseline + 1);

      const before = api.listRuns.mock.calls.length;
      await flush(IDLE_POLL_INTERVAL_MS * 2);
      expect(api.listRuns).toHaveBeenCalledTimes(before + perTick * 2);
      expect(vi.getTimerCount()).toBe(baseline + 1);

      view.unmount();
      expect(vi.getTimerCount()).toBe(baseline);
    }
  );
});
