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

import i18next from 'i18next';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { sampleBrief, sampleRun } from './mocks/fixtures';
import { accountSessionMessage, latestBrief } from './sessionContext';

const t = (key: string, options?: Record<string, unknown>) =>
  String(i18next.t(key, options));

describe('accountSessionMessage', () => {
  it('puts the request first and the brief, with its sources, after it', () => {
    const message = accountSessionMessage({
      request: '  Find their pricing  ',
      domain: 'acme.example',
      brief: sampleBrief(),
      briefTime: 'Dec 1',
      t,
    });
    const lines = message.split('\n');
    expect(lines[0]).toBe('Find their pricing');
    expect(message).toContain('acme.example');
    expect(message).toContain('Research brief from Dec 1:');
    expect(message).toContain(
      '- Acme sells logistics software. (Acme home page <https://acme.example/>)'
    );
    // A claim without a source is marked, not passed off as fact.
    expect(message).toContain('- Acme employs about 400 people. (No source)');
    expect(message).toContain(
      '- Budget owner: No page names who owns the budget.'
    );
    expect(message).toMatch(/Don’t send, post or publish anything/);
  });

  it('says there is no brief when the account has none', () => {
    const message = accountSessionMessage({
      request: 'Plan outreach',
      domain: 'acme.example',
      brief: null,
      t,
    });
    expect(message).toContain('This account has no research brief yet.');
    expect(message).not.toContain('Claims');
  });
});

describe('latestBrief', () => {
  it('skips newer runs without a brief', () => {
    const failed = sampleRun({ id: 'new', created_at: '2026-12-02T00:00:00Z' });
    failed.result = null;
    const done = sampleRun({ id: 'old' });
    expect(latestBrief([failed, done])?.createdAt).toBe(done.created_at);
    expect(latestBrief([failed])).toBeNull();
  });
});

describe('new Session and role copy', () => {
  it('never says Project, Trajectory or Narrative', () => {
    const file = path.resolve(
      __dirname,
      '../../i18n/locales/en-us/layout.json'
    );
    const copy = JSON.parse(readFileSync(file, 'utf-8')) as Record<
      string,
      string
    >;
    const keys = Object.keys(copy).filter(
      (key) => key.startsWith('gtm-session-') || key.startsWith('gtm-role-')
    );
    expect(keys.length).toBeGreaterThan(20);
    for (const key of keys) {
      expect(copy[key]).not.toMatch(/project|trajectory|narrative/i);
    }
  });
});
