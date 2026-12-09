// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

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
