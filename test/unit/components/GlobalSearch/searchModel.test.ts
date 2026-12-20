// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  GLOBAL_SEARCH_RECENT_LIMIT,
  searchGlobalItems,
  stepGlobalSearchType,
  visibleGlobalSearchTypes,
  type GlobalSearchItem,
} from '@/components/GlobalSearch/searchModel';
import { describe, expect, it } from 'vitest';

const item = (
  id: string,
  type: GlobalSearchItem['type'],
  title: string,
  time = 0,
  detail?: string
): GlobalSearchItem => ({ id, type, title, time, detail });

const items = [
  item('s1', 'spaces', 'Research', 5),
  item('p1', 'sessions', 'Weekly report', 30, 'Research'),
  item('p2', 'sessions', 'Report draft', 20, 'Ops'),
  item('t1', 'tasks', 'Summarize the report', 10, 'Research'),
  item('a1', 'automations', 'Morning report'),
  item('d1', 'dispatch', 'Phone link'),
];

const ids = (found: GlobalSearchItem[]) => found.map((row) => row.id);

describe('global search model', () => {
  it('shows recent Sessions in All without a query', () => {
    expect(ids(searchGlobalItems(items, 'all', ''))).toEqual(['p1', 'p2']);
  });

  it('lists a whole type without a query', () => {
    expect(ids(searchGlobalItems(items, 'tasks', ''))).toEqual(['t1']);
    expect(ids(searchGlobalItems(items, 'dispatch', ''))).toEqual(['d1']);
  });

  it('matches titles and where they live, ignoring case', () => {
    expect(ids(searchGlobalItems(items, 'sessions', 'OPS'))).toEqual(['p2']);
    expect(ids(searchGlobalItems(items, 'all', 'research'))).toEqual([
      's1',
      'p1',
      't1',
    ]);
  });

  it('puts titles that start with the query first, then the newest', () => {
    expect(ids(searchGlobalItems(items, 'all', 'report'))).toEqual([
      'p2',
      'p1',
      't1',
      'a1',
    ]);
  });

  it('keeps every type reachable in All', () => {
    const many = Array.from({ length: 20 }, (_, index) =>
      item(`p${index}`, 'sessions', `Plan ${index}`, 100 + index)
    );
    const found = searchGlobalItems(
      [...many, item('s1', 'spaces', 'Plans', 1)],
      'all',
      'plan'
    );
    expect(found.filter((row) => row.type === 'sessions')).toHaveLength(
      GLOBAL_SEARCH_RECENT_LIMIT
    );
    expect(ids(found)).toContain('s1');
  });

  it('steps through types and wraps at the ends', () => {
    expect(stepGlobalSearchType('all', 1)).toBe('accounts');
    expect(stepGlobalSearchType('all', -1)).toBe('dispatch');
    expect(stepGlobalSearchType('dispatch', 1)).toBe('all');
  });

  it('offers source types only while a source has them', () => {
    const builtIn = visibleGlobalSearchTypes(new Set());
    expect(builtIn).toEqual([
      'all',
      'spaces',
      'sessions',
      'tasks',
      'files',
      'automations',
      'dispatch',
    ]);
    expect(stepGlobalSearchType('all', 1, builtIn)).toBe('spaces');
    expect(
      visibleGlobalSearchTypes(new Set(['accounts', 'claims', 'drafts']))
    ).toEqual([
      'all',
      'accounts',
      'claims',
      'drafts',
      'spaces',
      'sessions',
      'tasks',
      'files',
      'automations',
      'dispatch',
    ]);
  });

  it('matches hidden keywords, such as a draft body', () => {
    const draft: GlobalSearchItem = {
      id: 'g1',
      type: 'drafts',
      title: 'Faster dispatch',
      keywords: 'Worth a short chat?',
      time: 0,
    };
    expect(ids(searchGlobalItems([draft], 'all', 'short chat'))).toEqual([
      'g1',
    ]);
  });

  it("shows a self-searching source's rows unfiltered, in their order", () => {
    const searched = Array.from({ length: 10 }, (_, index) =>
      item(`g${index}`, 'accounts', `acme${index}.io · Acme`, index)
    );
    // "corp" is in none of these titles; the source matched it elsewhere.
    expect(ids(searchGlobalItems(items, 'accounts', 'corp', searched))).toEqual(
      ids(searched)
    );
    const inAll = searchGlobalItems(items, 'all', 'corp', searched);
    expect(ids(inAll)).toEqual(
      ids(searched).slice(0, GLOBAL_SEARCH_RECENT_LIMIT)
    );
    expect(ids(searchGlobalItems(items, 'sessions', 'corp', searched))).toEqual(
      []
    );
  });
});
