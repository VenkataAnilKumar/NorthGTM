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

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { RUN_STATES, WIRE_KEYS } from './types';

const SCHEMAS = path.resolve(__dirname, '../../../libs/contracts/schemas');
const RUN_STORE = path.resolve(__dirname, '../../../backend/app/gtm/store.py');

interface Schema {
  properties?: Record<string, unknown>;
  $defs?: Record<string, { properties?: Record<string, unknown> }>;
}

function load(file: string): Schema {
  return JSON.parse(readFileSync(path.join(SCHEMAS, file), 'utf-8'));
}

const sorted = (record?: Record<string, unknown>) =>
  Object.keys(record ?? {}).sort();

describe('GTM wire types match libs/contracts schemas', () => {
  const run = load('playbook-run.schema.json');

  it.each([
    ['ResearchBrief', 'research-brief.schema.json', undefined],
    ['Draft', 'draft.schema.json', undefined],
    ['Contact', 'contact.schema.json', undefined],
    ['ReviewItem', 'review-item.schema.json', undefined],
    ['PlaybookRunResult', 'playbook-run.schema.json', undefined],
    ['SpaceSettings', 'space-settings.schema.json', undefined],
    ['SendPolicy', 'send-policy.schema.json', undefined],
  ] as const)('%s', (name, file) => {
    expect(WIRE_KEYS[name]).toEqual(sorted(load(file).properties));
  });

  it.each(['IdealCustomerProfile', 'BrandVoice'] as const)('%s', (name) => {
    const settings = load('space-settings.schema.json');
    expect(WIRE_KEYS[name]).toEqual(sorted(settings.$defs?.[name]?.properties));
  });

  it.each(['Claim', 'Unknown', 'Source', 'Provenance', 'CheckResult'] as const)(
    '%s',
    (name) => {
      expect(WIRE_KEYS[name]).toEqual(sorted(run.$defs?.[name]?.properties));
    }
  );
});

describe('GTM run states match the Brain run store', () => {
  it('RunState', () => {
    const source = readFileSync(RUN_STORE, 'utf-8');
    const body = source.split('class RunState(StrEnum):')[1] ?? '';
    // The enum body ends at the first line that is not indented.
    const members = body.split(/\n(?=\S)/)[0];
    const values = [...members.matchAll(/^\s+[A-Z_]+\s*=\s*"([^"]+)"/gm)]
      .map((match) => match[1])
      .sort();
    expect(values.length).toBeGreaterThan(0);
    expect(RUN_STATES).toEqual(values);
  });
});
