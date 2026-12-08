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

import { searchGlobalItems } from '@/components/GlobalSearch/searchModel';
import { describe, expect, it } from 'vitest';
import { sampleBrief, sampleReviewView, sampleRun } from './mocks/fixtures';
import { GTM_REVIEW_PATH, gtmAccountPath, gtmSearchItems } from './searchItems';

describe('GTM search rows', () => {
  const newer = sampleRun({ created_at: '2026-12-02T09:30:00Z' });
  const older = sampleRun({
    id: 'run-old',
    created_at: '2026-11-01T09:30:00Z',
    result: {
      ...sampleRun().result!,
      brief: {
        ...sampleBrief(),
        claims: [
          { id: 'c9', text: 'Acme was founded in 1990.', source_ids: [] },
        ],
      },
    },
  });

  it('opens an account page by its domain', () => {
    expect(gtmAccountPath('acme.example')).toBe(
      '/gtm?view=accounts&account=acme.example'
    );
  });

  it('lists each account once and the claims of its newest brief', () => {
    const items = gtmSearchItems([older, newer], [], 'Research');
    const accounts = items.filter((item) => item.type === 'accounts');
    expect(accounts).toEqual([
      expect.objectContaining({
        title: 'acme.example',
        detail: 'Research',
        path: '/gtm?view=accounts&account=acme.example',
      }),
    ]);
    expect(
      items.filter((item) => item.type === 'claims').map((item) => item.title)
    ).toEqual([
      'Acme sells logistics software.',
      'Acme employs about 400 people.',
    ]);
  });

  it('finds a draft by its body and opens Review while it is pending', () => {
    const pending = sampleReviewView();
    const decided = sampleReviewView(undefined, {
      id: 'item-2',
      status: 'approved',
    });
    const items = gtmSearchItems([newer], [pending, decided]);
    const found = searchGlobalItems(items, 'drafts', 'worth a short chat');
    expect(found.map((item) => [item.id, item.title, item.path])).toEqual([
      ['gtm-draft:item-1', 'Faster dispatch at Acme', GTM_REVIEW_PATH],
      [
        'gtm-draft:item-2',
        'Faster dispatch at Acme',
        '/gtm?view=accounts&account=acme.example',
      ],
    ]);
  });

  it('titles a draft without a subject by its first line', () => {
    const view = sampleReviewView();
    view.draft = { ...view.draft!, subject: null, body: '\nHi Dana,\nMore.' };
    const [draft] = gtmSearchItems([], [view]);
    expect(draft).toMatchObject({ type: 'drafts', title: 'Hi Dana,' });
  });
});
