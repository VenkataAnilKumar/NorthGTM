// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import GtmSuppressionList from './GtmSuppressionList';

const api = vi.hoisted(() => ({
  listSuppressions: vi.fn(),
  addSuppression: vi.fn(),
  removeSuppression: vi.fn(),
  importSuppressions: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

const AT = '2026-12-15T10:00:00Z';

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
});

function show(readOnly = false) {
  render(
    <GtmSuppressionList
      spaceId="space_a"
      readOnly={readOnly}
      headingLevel="h2"
    />
  );
}

describe('GtmSuppressionList', () => {
  it('adds an entry and reports the drafts checked again', async () => {
    const user = userEvent.setup();
    api.listSuppressions
      .mockResolvedValueOnce({ entries: [], total: 0 })
      .mockResolvedValue({
        entries: [{ entry: '@acme.example', added_at: AT }],
        total: 1,
      });
    api.addSuppression.mockResolvedValue({
      added: 1,
      existing: 0,
      rechecked: 2,
    });
    show();
    expect(await screen.findByText('No addresses yet.')).toBeInTheDocument();
    await user.type(
      screen.getByRole('textbox', { name: 'Address or domain' }),
      '@Acme.example'
    );
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(api.addSuppression).toHaveBeenCalledWith('space_a', '@Acme.example');
    expect(
      await screen.findByText(
        'Suppression list updated. 2 pending drafts checked again.'
      )
    ).toBeInTheDocument();
    expect(await screen.findByText('@acme.example')).toBeInTheDocument();
    expect(screen.getByText('1 entry')).toBeInTheDocument();
  });

  it('explains an entry that is neither an address nor a domain', async () => {
    const user = userEvent.setup();
    api.listSuppressions.mockResolvedValue({ entries: [], total: 0 });
    api.addSuppression.mockRejectedValue(
      new GtmApiError('request', 'no', { status: 422, code: 'not_address' })
    );
    show();
    const input = await screen.findByRole('textbox', {
      name: 'Address or domain',
    });
    await user.type(input, 'acme');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(input).toHaveAccessibleDescription(
        'Enter an email address or a domain starting with @.'
      )
    );
    expect(input).toHaveFocus();
  });

  it('removes an entry after confirming and moves focus to the next row', async () => {
    const user = userEvent.setup();
    const rows = [
      { entry: 'a@acme.example', added_at: AT },
      { entry: 'b@acme.example', added_at: AT },
    ];
    api.listSuppressions
      .mockResolvedValueOnce({ entries: rows, total: 2 })
      .mockResolvedValue({ entries: [rows[1]], total: 1 });
    api.removeSuppression.mockResolvedValue({ removed: true, rechecked: 0 });
    show();
    await user.click(
      await screen.findByRole('button', { name: 'Remove a@acme.example' })
    );
    await user.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(api.removeSuppression).toHaveBeenCalledWith(
      'space_a',
      'a@acme.example'
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Remove b@acme.example' })
      ).toHaveFocus()
    );
  });

  it('refuses a file without an email column whole', async () => {
    const user = userEvent.setup();
    api.listSuppressions.mockResolvedValue({ entries: [], total: 0 });
    api.importSuppressions.mockRejectedValue(
      new GtmApiError('request', 'no column', {
        status: 422,
        code: 'no_email_column',
      })
    );
    show();
    await screen.findByText('No addresses yet.');
    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const bytes = new TextEncoder().encode('name\nx\n');
    const file = new File([bytes], 'list.csv', { type: 'text/csv' });
    // jsdom's File has no `arrayBuffer`, which Chromium's has.
    Object.defineProperty(file, 'arrayBuffer', {
      value: async () => bytes.slice().buffer,
    });
    await user.upload(input, file);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This file has no email column.'
    );
  });

  it('shows only the newest Find results when an older search answers last', async () => {
    const user = userEvent.setup();
    let answerOld: (page: unknown) => void = () => {};
    api.listSuppressions.mockImplementation((_space: string, query: string) =>
      query === 'acme'
        ? new Promise((resolve) => {
            answerOld = resolve;
          })
        : Promise.resolve({
            entries: query ? [{ entry: 'jo@acme.io', added_at: AT }] : [],
            total: 2,
          })
    );
    show();
    const find = await screen.findByRole('searchbox', { name: 'Find' });
    await user.type(find, 'acme');
    await waitFor(() =>
      expect(api.listSuppressions).toHaveBeenCalledWith('space_a', 'acme')
    );
    await user.type(find, '.io');
    expect(await screen.findByText('jo@acme.io')).toBeInTheDocument();
    answerOld({
      entries: [{ entry: '@acme.example', added_at: AT }],
      total: 2,
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText('@acme.example')).not.toBeInTheDocument();
    expect(screen.getByText('jo@acme.io')).toBeInTheDocument();
  });

  it('shows the list without actions when read-only', async () => {
    api.listSuppressions.mockResolvedValue({
      entries: [{ entry: 'a@acme.example', added_at: AT }],
      total: 1,
    });
    show(true);
    expect(await screen.findByText('a@acme.example')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Add' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Remove a@acme.example' })
    ).not.toBeInTheDocument();
  });
});
