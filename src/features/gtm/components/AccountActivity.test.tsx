// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildAccountActivity } from '../accountActivity';
import { sampleRun } from '../mocks/fixtures';
import AccountActivity from './AccountActivity';

describe('AccountActivity MCP marking', () => {
  it('says which runs an MCP agent started, under their state', () => {
    const agent = {
      ...sampleRun({ id: 'run-agent' }),
      created_at: '2026-12-22T10:00:00Z',
      started_by_agent: true,
    };
    const person = {
      ...sampleRun({ id: 'run-person' }),
      created_at: '2026-12-21T10:00:00Z',
    };
    render(
      <AccountActivity
        entries={buildAccountActivity([agent, person], [], [])}
      />
    );

    const rows = within(
      screen.getByRole('list', { name: 'Activity' })
    ).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(
      within(rows[0]).getByText('Started by an MCP agent.')
    ).toBeInTheDocument();
    expect(
      within(rows[1]).queryByText('Started by an MCP agent.')
    ).not.toBeInTheDocument();
  });
});
