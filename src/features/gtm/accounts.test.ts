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

import { describe, expect, it } from 'vitest';
import { deriveAccounts, normalizeDomain, runsForAccount } from './accounts';
import { sampleRun } from './mocks/fixtures';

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
});
