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
import { beforeEach, describe, expect, it } from 'vitest';
import { useGtmSpaceDefaultsStore } from '../spaceDefaults';
import GtmSpaceDefaultsSettings from './GtmSpaceDefaultsSettings';

beforeEach(() => {
  useGtmSpaceDefaultsStore.setState({ persona: '', offer: '' });
});

describe('Settings > General > GTM defaults for new Spaces', () => {
  it('saves the persona and offer on this device', async () => {
    const user = userEvent.setup();
    render(<GtmSpaceDefaultsSettings />);
    const save = screen.getByRole('button', { name: 'Save defaults' });
    expect(save).toBeDisabled();

    await user.type(
      screen.getByRole('textbox', { name: 'Who to write to' }),
      ' Head of RevOps '
    );
    await user.type(screen.getByRole('textbox', { name: 'Offer' }), 'Pilot');
    expect(screen.getByText('You have unsaved changes.')).toBeInTheDocument();
    await user.click(save);

    expect(useGtmSpaceDefaultsStore.getState()).toMatchObject({
      persona: 'Head of RevOps',
      offer: 'Pilot',
    });
    expect(screen.getByText('Defaults saved.')).toBeInTheDocument();
    expect(save).toBeDisabled();
  });

  it('starts from the saved defaults', () => {
    useGtmSpaceDefaultsStore.setState({ persona: 'CFO', offer: 'Audit' });
    render(<GtmSpaceDefaultsSettings />);
    expect(
      screen.getByRole('textbox', { name: 'Who to write to' })
    ).toHaveValue('CFO');
    expect(screen.getByRole('textbox', { name: 'Offer' })).toHaveValue('Audit');
  });
});
