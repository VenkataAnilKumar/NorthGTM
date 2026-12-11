// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { describe, expect, it } from 'vitest';
import {
  deriveAccounts,
  listAccountRows,
  normalizeDomain,
  runsForAccount,
} from './accounts';
import {
  sampleBrief,
  sampleImportedAccount,
  sampleRun,
} from './mocks/fixtures';

describe('accounts', () => {
  it('normalises urls and www prefixes to a host', () => {
    expect(normalizeDomain('https://www.Acme.example/about')).toBe(
      'acme.example'
    );
    expect(normalizeDomain(' acme.example ')).toBe('acme.example');
    expect(normalizeDomain('')).toBe('');
  });

  it('derives one row per domain from the newest run', () => {
    const older = sampleRun({
      id: 'a1',
      state: 'failed',
      result: null,
      created_at: '2026-11-01T00:00:00Z',
    });
    const newer = sampleRun({ id: 'a2', created_at: '2026-12-02T00:00:00Z' });
    const other = sampleRun({
      id: 'b1',
      domain: 'beta.example',
      state: 'running',
      result: null,
      created_at: '2026-12-03T00:00:00Z',
    });

    const rows = deriveAccounts([older, newer, other]);

    expect(rows.map((row) => row.domain)).toEqual([
      'beta.example',
      'acme.example',
    ]);
    const acme = rows[1];
    expect(acme).toMatchObject({
      status: 'completed',
      runCount: 2,
      sources: 1,
      claims: 2,
      unknowns: 1,
      lastRunAt: '2026-12-02T00:00:00Z',
    });
    expect(rows[0]).toMatchObject({ status: 'running', claims: 0 });
  });

  it('lists the runs of one account, newest first', () => {
    const a = sampleRun({ id: 'a', created_at: '2026-01-01T00:00:00Z' });
    const b = sampleRun({ id: 'b', created_at: '2026-02-01T00:00:00Z' });
    const c = sampleRun({ id: 'c', domain: 'beta.example' });
    expect(runsForAccount([a, b, c], 'acme.example').map((r) => r.id)).toEqual([
      'b',
      'a',
    ]);
  });

  it('counts the signals of the newest brief; an older brief has none', () => {
    const brief = {
      ...sampleBrief(),
      signals: [
        {
          id: 'g1',
          kind: 'hiring' as const,
          summary: 'Hiring three sales engineers.',
          occurred_on: null,
          source_ids: ['s1'],
        },
      ],
    };
    const run = sampleRun();
    const withSignals = { ...run, result: { ...run.result!, brief } };
    expect(deriveAccounts([withSignals])[0].signals).toBe(1);
    expect(deriveAccounts([sampleRun()])[0].signals).toBe(0);
  });

  it('merges imported accounts with researched ones, by latest event', () => {
    const researched = sampleRun({ created_at: '2026-12-02T00:00:00Z' });
    const rows = listAccountRows(
      [researched],
      [
        // Researched since it was imported: shown as research.
        sampleImportedAccount({
          domain: 'acme.example',
          created_at: '2026-12-09T00:00:00Z',
        }),
        sampleImportedAccount({
          domain: 'gamma.example',
          created_at: '2026-12-05T00:00:00Z',
        }),
        sampleImportedAccount({
          domain: 'delta.example',
          created_at: '2026-11-01T00:00:00Z',
        }),
      ]
    );
    expect(
      rows.map((row) => [row.domain, row.research ? 'research' : 'imported'])
    ).toEqual([
      ['gamma.example', 'imported'],
      ['acme.example', 'research'],
      ['delta.example', 'imported'],
    ]);
    expect(rows[1].at).toBe('2026-12-02T00:00:00Z');
  });

  it('shows a domain imported into two Spaces once, as the newer import', () => {
    const rows = listAccountRows(
      [],
      [
        sampleImportedAccount({
          id: 'old',
          created_at: '2026-12-01T00:00:00Z',
        }),
        sampleImportedAccount({
          id: 'new',
          created_at: '2026-12-03T00:00:00Z',
        }),
      ]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].imported?.id).toBe('new');
  });
});
