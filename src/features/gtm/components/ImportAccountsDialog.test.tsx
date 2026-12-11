// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import type { ImportResult } from '../types';
import ImportAccountsDialog from './ImportAccountsDialog';

const RESULT: ImportResult = {
  import_id: 'import-1',
  added: 2,
  existing: 1,
  skipped: [
    { row: 3, reason: 'empty', value: null, repeats_row: null },
    { row: 4, reason: 'not_domain', value: 'x'.repeat(150), repeats_row: null },
    { row: 5, reason: 'ip_or_localhost', value: '10.0.0.1', repeats_row: null },
    { row: 6, reason: 'repeat', value: 'acme.example', repeats_row: 2 },
  ],
};

function setup(
  props: Partial<Parameters<typeof ImportAccountsDialog>[0]> = {}
) {
  const onImport = vi.fn(async () => RESULT);
  const onUndo = vi.fn(async () => ({ removed: 2, kept: 0 }));
  const onOpenChange = vi.fn();
  render(
    <ImportAccountsDialog
      open
      onOpenChange={onOpenChange}
      hasSpace
      onImport={onImport}
      onUndo={onUndo}
      {...props}
    />
  );
  return { onImport, onUndo, onOpenChange };
}

function fileInput(): HTMLInputElement {
  return document.querySelector('input[type="file"]') as HTMLInputElement;
}

async function choose(file: File) {
  const user = userEvent.setup();
  await user.upload(fileInput(), file);
  return user;
}

/** A chosen file; jsdom's File has no `arrayBuffer`, which Chromium's has. */
function csv(content: string | Uint8Array, name = 'accounts.csv'): File {
  const bytes =
    typeof content === 'string' ? new TextEncoder().encode(content) : content;
  const file = new File([bytes], name, { type: 'text/csv' });
  Object.defineProperty(file, 'arrayBuffer', {
    value: async () => bytes.slice().buffer,
  });
  return file;
}

describe('ImportAccountsDialog', () => {
  it('without a Space, only says to choose one', () => {
    setup({ hasSpace: false });
    expect(
      screen.getByText('Choose a Space to import accounts.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Choose file' })).toBeNull();
    // The footer's Close; the dialog's own close button is named Close too.
    expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(2);
  });

  it('enables Import once a file is chosen and sends its text', async () => {
    const { onImport } = setup();
    const importButton = screen.getByRole('button', { name: 'Import' });
    expect(importButton).toBeDisabled();
    expect(fileInput()).toHaveAttribute('accept', '.csv');

    // A byte-order mark is allowed and dropped.
    const user = await choose(csv('﻿domain\nacme.example\n'));
    expect(screen.getByText('accounts.csv')).toBeInTheDocument();
    await user.click(importButton);
    await waitFor(() =>
      expect(onImport).toHaveBeenCalledWith('domain\nacme.example\n')
    );
  });

  it('shows the result: one sentence per count and every skipped row', async () => {
    const user = await (async () => {
      setup();
      return choose(csv('domain\nacme.example'));
    })();
    await user.click(screen.getByRole('button', { name: 'Import' }));

    const status = await screen.findByRole('status');
    expect(
      within(status)
        .getAllByText(/./)
        .map((node) => node.textContent)
    ).toEqual([
      'Added 2 accounts.',
      '1 was already in this Space.',
      'Skipped 4 rows.',
    ]);
    const skipped = screen.getByRole('region', { name: 'Skipped rows' });
    expect(
      within(skipped)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual([
      'Row 3: Empty',
      `Row 4: Not a domain: ${'x'.repeat(100)}…`,
      'Row 5: IP address or localhost: 10.0.0.1',
      'Row 6: Repeats row 2',
    ]);
    expect(screen.getByRole('button', { name: 'Undo import' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Done' })).toBeEnabled();
  });

  it('leaves out counts that are zero', async () => {
    const onImport = vi.fn(async () => ({
      import_id: 'i',
      added: 1,
      existing: 0,
      skipped: [],
    }));
    setup({ onImport });
    const user = await choose(csv('domain\nacme.example'));
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      /^Added 1 account\.$/
    );
    expect(screen.queryByRole('region', { name: 'Skipped rows' })).toBeNull();
  });

  it('undoes the import and says what was kept', async () => {
    const onUndo = vi.fn(async () => ({ removed: 1, kept: 1 }));
    setup({ onUndo });
    const user = await choose(csv('domain\nacme.example'));
    await user.click(screen.getByRole('button', { name: 'Import' }));
    await user.click(
      await screen.findByRole('button', { name: 'Undo import' })
    );
    expect(onUndo).toHaveBeenCalledWith('import-1');
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Import undone. Removed 1 account.Kept 1 that has research.'
      )
    );
    // Undo is offered once, in this result only.
    expect(screen.queryByRole('button', { name: 'Undo import' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Skipped rows' })).toBeNull();
  });

  it('refuses a file over 1 MB before sending it', async () => {
    const { onImport } = setup();
    const user = await choose(csv(new Uint8Array(1_000_001)));
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This file is larger than 1 MB.'
    );
    expect(onImport).not.toHaveBeenCalled();
  });

  it('refuses a file that is not UTF-8 before sending it', async () => {
    const { onImport } = setup();
    const user = await choose(csv(new Uint8Array([0x64, 0xff, 0xfe, 0x0a])));
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This file isn’t UTF-8 text.'
    );
    expect(onImport).not.toHaveBeenCalled();
  });

  it.each([
    [422, 'no_domain_column', 'This file has no domain or website column.'],
    [
      422,
      'too_many_rows',
      'This file has more than 1,000 rows after the header.',
    ],
    [413, 'too_large', 'This file is larger than 1 MB.'],
    [413, null, 'This file is larger than 1 MB.'],
    [422, 'bad_csv', 'The import failed: Unterminated quote on row 4'],
    [500, null, 'The import failed: Unterminated quote on row 4'],
  ])('explains a refused file (%s %s)', async (status, code, message) => {
    const onImport = vi.fn(async () => {
      throw new GtmApiError('request', 'Unterminated quote on row 4', {
        status,
        code,
      });
    });
    setup({ onImport });
    const user = await choose(csv('domain\n"acme'));
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    // Nothing was imported: the form is still there to try again.
    expect(screen.getByRole('button', { name: 'Import' })).toBeEnabled();
  });

  it('reads Importing… and blocks closing while the import runs', async () => {
    let finish: (value: ImportResult) => void = () => undefined;
    const onImport = vi.fn(
      () => new Promise<ImportResult>((resolve) => (finish = resolve))
    );
    const { onOpenChange } = setup({ onImport });
    const user = await choose(csv('domain\nacme.example'));
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(screen.getByRole('button', { name: 'Importing…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(onOpenChange).not.toHaveBeenCalled();
    finish(RESULT);
    expect(await screen.findByRole('status')).toBeInTheDocument();
  });
});
