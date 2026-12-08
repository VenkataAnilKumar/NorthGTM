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

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GtmUsage from './GtmUsage';

const http = vi.hoisted(() => ({ fetchGet: vi.fn() }));
vi.mock('@/api/http', () => http);

const spaces = vi.hoisted(() => ({
  list: [] as { id: string; name: string }[],
}));
vi.mock('./GtmSpaceSwitcher', () => ({
  useGtmSpaces: () => spaces.list,
}));

function usage(spaceId: string, accounts: number) {
  return {
    space_id: spaceId,
    accounts,
    runs: { running: 1, completed: 4, failed: 2, cancelled: 1, total: 8 },
    drafts: { pending: 3, approved: 5, rejected: 1, total: 9 },
  };
}

beforeEach(() => {
  http.fetchGet.mockReset();
  spaces.list = [
    { id: 'space_a', name: 'Fintech EU' },
    { id: 'space_b', name: 'Logistics US' },
  ];
});

describe('Settings > Usage', () => {
  it('shows runs by state, drafts by status and accounts per Space', async () => {
    http.fetchGet.mockImplementation(async (path: string) =>
      path.includes('space_a') ? usage('space_a', 7) : usage('space_b', 6)
    );
    render(<GtmUsage />);

    const fintech = await screen.findByRole('region', { name: 'Fintech EU' });
    expect(await within(fintech).findByText('7')).toBeInTheDocument();
    const terms = within(fintech)
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextSibling?.textContent]);
    expect(terms).toEqual([
      ['Completed', '4'],
      ['Running', '1'],
      ['Failed', '2'],
      ['Cancelled', '1'],
      ['Pending review', '3'],
      ['Approved', '5'],
      ['Rejected', '1'],
    ]);
    expect(within(fintech).getByText('Total: 8')).toBeInTheDocument();
    expect(within(fintech).getByText('Total: 9')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Logistics US' })).getByText(
        '6'
      )
    ).toBeInTheDocument();
    // Model calls and tokens are not recorded, so none are shown.
    expect(screen.queryByText(/^Tokens/)).not.toBeInTheDocument();
    expect(
      screen.getByText(/Model calls and tokens aren't recorded for GTM runs/)
    ).toBeInTheDocument();
  });

  it('offers a retry for a Space whose usage cannot be read', async () => {
    const user = userEvent.setup();
    spaces.list = [{ id: 'space_a', name: 'Fintech EU' }];
    http.fetchGet
      .mockRejectedValueOnce(new Error('Brain offline'))
      .mockResolvedValueOnce(usage('space_a', 11));
    render(<GtmUsage />);

    expect(
      await screen.findByText("Couldn't read usage: Brain offline")
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('11')).toBeInTheDocument();
  });

  it('says so when there is no Space', () => {
    spaces.list = [];
    render(<GtmUsage />);
    expect(screen.getByText(/^No Spaces yet\./)).toBeInTheDocument();
    expect(http.fetchGet).not.toHaveBeenCalled();
  });
});
