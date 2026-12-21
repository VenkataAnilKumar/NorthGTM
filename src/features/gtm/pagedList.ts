// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { useCallback, useEffect, useRef, useState } from 'react';
import type { GtmApiError } from './api';
import { usePoll } from './campaigns';
import { asApiError } from './runsPoll';

/** Rows a list shows at first, and adds with each Show more. */
export const PAGE_SIZE = 100;
/** A refresh reads again at most this many rows (ADR 0012). */
export const REFRESH_LIMIT = 1000;

export interface FetchedPage<T> {
  items: T[];
  total: number;
  next_after: string | null;
}

export interface PagedListOptions<T> {
  /** Changes when the list is another list; null reads nothing. */
  key: string | null;
  /**
   * Lists with the same `hold` are one list filtered differently (a search):
   * moving between them keeps the rows shown until the new list answers.
   */
  hold?: string;
  /** Read up to `limit` rows after the cursor, newest first. */
  fetchPage: (after: string | null, limit: number) => Promise<FetchedPage<T>>;
  /** The most rows one request may ask for. */
  maxLimit: number;
  keyOf: (item: T) => string;
  /** How often to read again, from the rows shown. */
  pollMs: (items: T[]) => number;
}

interface PagedState<T> {
  key: string | null;
  hold: string | undefined;
  /** The rows shown are the previous list's, held until this one answers. */
  held: boolean;
  items: T[];
  total: number;
  next: string | null;
  loading: boolean;
  error: GtmApiError | null;
}

// Every mounted list, so a change made here (a run started, an import, a
// move) shows in every list at once instead of at its next poll.
const mounted = new Set<() => Promise<void>>();

/** Read every mounted list again now. */
export function refreshLists(): Promise<void> {
  return Promise.all([...mounted].map((refresh) => refresh())).then(
    () => undefined
  );
}

const empty = <T>(key: string | null, hold?: string): PagedState<T> => ({
  key,
  hold,
  held: false,
  items: [],
  total: 0,
  next: null,
  loading: key !== null,
  error: null,
});

/**
 * A long list read from the Brain 100 rows at a time (L-1, L-6, L-8).
 * `showMore` adds the next page after the last row's cursor. A refresh
 * reads again from the newest, as many rows as are shown (at most 1,000),
 * and, unless it read to the end, keeps the loaded rows after the last one
 * it read, so rows loaded with Show more stay, and a record added
 * elsewhere appears at the top
 * without one being shown twice or one dropping out. Show more and
 * refreshes run one after another, each from the rows the last left.
 * A failed read keeps the rows shown and sets `error`.
 */
export function usePagedList<T>({
  key,
  hold,
  fetchPage,
  maxLimit,
  keyOf,
  pollMs,
}: PagedListOptions<T>) {
  const [state, setState] = useState<PagedState<T>>(() => empty<T>(key, hold));
  // Another list starts empty; the same list filtered differently keeps
  // the rows shown, marked held, until its first answer.
  const switched = useCallback(
    (prev: PagedState<T>): PagedState<T> =>
      prev.key === key
        ? prev
        : hold !== undefined && prev.hold === hold && key !== null
          ? { ...prev, key, held: true, next: null, loading: true, error: null }
          : empty<T>(key, hold),
    [key, hold]
  );
  // Bumped when the list changes or goes: answers for the old one are
  // dropped. Reads of one list wait for each other in `queue`.
  const generation = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const enqueue = useCallback((task: (gen: number) => Promise<void>) => {
    const gen = generation.current;
    const run = queue.current.then(() => task(gen));
    queue.current = run.catch(() => undefined);
    return run;
  }, []);
  // The rows shown, set with the state so the next read starts from them.
  const shown = useRef<PagedState<T>>(state);
  const commit = useCallback((next: PagedState<T>) => {
    shown.current = next;
    setState(next);
  }, []);
  const fetchRef = useRef(fetchPage);
  const keyOfRef = useRef(keyOf);
  useEffect(() => {
    fetchRef.current = fetchPage;
    keyOfRef.current = keyOf;
  });

  const refresh = useCallback(
    () =>
      enqueue(async (gen) => {
        if (key === null || gen !== generation.current) return;
        const before =
          shown.current.key === key && !shown.current.held
            ? shown.current
            : empty<T>(key, hold);
        const want = Math.min(
          Math.max(before.items.length, PAGE_SIZE),
          REFRESH_LIMIT
        );
        try {
          const items: T[] = [];
          let total = 0;
          let next: string | null = null;
          do {
            const page = await fetchRef.current(
              items.length ? next : null,
              Math.min(maxLimit, want - items.length)
            );
            if (!items.length) total = page.total;
            items.push(...page.items);
            next = page.next_after;
          } while (next !== null && items.length < want);
          if (gen !== generation.current) return;
          // A read that reached the end leaves nothing past it.
          const kept =
            next === null
              ? []
              : keptAfter(before.items, items, keyOfRef.current);
          commit({
            key,
            hold,
            held: false,
            items: [...items, ...kept],
            total,
            next: kept.length ? before.next : next,
            loading: false,
            error: null,
          });
        } catch (error) {
          if (gen !== generation.current) return;
          commit({
            ...switched(shown.current),
            loading: false,
            error: asApiError(error),
          });
        }
      }),
    [key, hold, maxLimit, switched, enqueue, commit]
  );

  useEffect(() => {
    // Another list never shows the previous list's rows.
    generation.current += 1;
    queue.current = Promise.resolve();
    commit(switched(shown.current));
    void refresh();
    return () => {
      generation.current += 1;
    };
  }, [key, refresh, switched, commit]);

  useEffect(() => {
    if (key === null) return;
    mounted.add(refresh);
    return () => {
      mounted.delete(refresh);
    };
  }, [key, refresh]);

  const showMore = useCallback(
    () =>
      enqueue(async (gen) => {
        const before = shown.current;
        if (
          gen !== generation.current ||
          before.key !== key ||
          before.held ||
          before.next === null
        ) {
          return;
        }
        try {
          const page = await fetchRef.current(
            before.next,
            Math.min(maxLimit, PAGE_SIZE)
          );
          if (gen !== generation.current) return;
          const now = shown.current;
          const have = new Set(now.items.map(keyOfRef.current));
          commit({
            ...now,
            items: [
              ...now.items,
              ...page.items.filter((item) => !have.has(keyOfRef.current(item))),
            ],
            total: page.total,
            next: page.next_after,
            error: null,
          });
        } catch (error) {
          if (gen !== generation.current) return;
          commit({ ...shown.current, error: asApiError(error) });
        }
      }),
    [key, maxLimit, enqueue, commit]
  );

  const current = switched(state);
  usePoll(refresh, key !== null, pollMs(current.items));
  return {
    items: current.items,
    total: current.total,
    loading: current.loading,
    /** The rows are the previous list's, shown until this one answers. */
    held: current.held,
    error: current.error,
    /** Rows the next Show more adds: at most 100, 0 at the end. */
    moreCount:
      current.next !== null
        ? Math.max(0, Math.min(PAGE_SIZE, current.total - current.items.length))
        : 0,
    refresh,
    showMore,
  };
}

/**
 * The rows loaded before a refresh that come after the last of them the
 * refresh read again: those past the refreshed rows, not dropped by it.
 */
function keptAfter<T>(
  before: T[],
  fresh: T[],
  keyOf: (item: T) => string
): T[] {
  const read = new Set(fresh.map(keyOf));
  const position = new Map(before.map((item, index) => [keyOf(item), index]));
  for (let i = fresh.length - 1; i >= 0; i -= 1) {
    const at = position.get(keyOf(fresh[i]));
    if (at !== undefined) {
      return before.slice(at + 1).filter((item) => !read.has(keyOf(item)));
    }
  }
  return [];
}
