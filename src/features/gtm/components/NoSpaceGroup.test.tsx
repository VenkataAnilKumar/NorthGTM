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
import { describe, expect, it, vi } from 'vitest';
import { sampleRun } from '../mocks/fixtures';
import NoSpaceGroup from './NoSpaceGroup';

describe('NoSpaceGroup', () => {
  it('shows nothing when every account is in a Space', () => {
    render(<NoSpaceGroup runs={[]} spaceName="Logistics" onMove={vi.fn()} />);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('moves one account, or all of them, into the Space', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn(async (_runIds: string[]) => undefined);
    render(
      <NoSpaceGroup
        runs={[
          sampleRun({ domain: 'acme.example' }),
          sampleRun({ domain: 'globex.example' }),
        ]}
        spaceName="Logistics"
        onMove={onMove}
      />
    );
    expect(screen.getByRole('region', { name: 'No Space' })).toBeVisible();

    await user.click(
      screen.getByRole('button', { name: 'Move acme.example to Logistics' })
    );
    expect(onMove).toHaveBeenLastCalledWith(['run-acme.example']);
    expect(screen.getByRole('heading', { name: 'No Space' })).toHaveFocus();

    await user.click(
      screen.getByRole('button', { name: 'Move all to Logistics' })
    );
    expect(onMove).toHaveBeenLastCalledWith([
      'run-acme.example',
      'run-globex.example',
    ]);
  });

  it('explains a failed move', async () => {
    const user = userEvent.setup();
    render(
      <NoSpaceGroup
        runs={[sampleRun()]}
        spaceName="Logistics"
        onMove={async () => {
          throw new Error('Brain offline');
        }}
      />
    );
    await user.click(
      screen.getByRole('button', { name: 'Move acme.example to Logistics' })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t move: Brain offline'
    );
  });
});
