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
 * reads again from the newest, as many rows as are shown (at most 1,000;
 * rows past those are kept), so rows loaded with Show more stay, and a
 * record added elsewhere appears at the top without one being shown twice.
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
  const latest = useRef(0);
  // The rows shown, read by refresh without re-creating it.
  const shown = useRef<PagedState<T>>(state);
  useEffect(() => {
    shown.current = state;
  }, [state]);
  const fetchRef = useRef(fetchPage);
  const keyOfRef = useRef(keyOf);
  useEffect(() => {
    fetchRef.current = fetchPage;
    keyOfRef.current = keyOf;
  });

  const refresh = useCallback(async () => {
    if (key === null) return;
    const request = ++latest.current;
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
      if (request !== latest.current) return;
      // Past the refresh limit, rows shown further down stay as they are.
      const fresh = new Set(items.map(keyOfRef.current));
      const kept =
        before.items.length > REFRESH_LIMIT
          ? before.items
              .slice(REFRESH_LIMIT)
              .filter((item) => !fresh.has(keyOfRef.current(item)))
          : [];
      setState({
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
      if (request !== latest.current) return;
      setState((prev) => ({
        ...switched(prev),
        loading: false,
        error: asApiError(error),
      }));
    }
  }, [key, hold, maxLimit, switched]);

  useEffect(() => {
    // Another list never shows the previous list's rows.
    setState(switched);
    shown.current = switched(shown.current);
    void refresh();
    return () => {
      latest.current += 1;
    };
  }, [key, refresh, switched]);

  useEffect(() => {
    if (key === null) return;
    mounted.add(refresh);
    return () => {
      mounted.delete(refresh);
    };
  }, [key, refresh]);

  const showMore = useCallback(async () => {
    const current = shown.current;
    if (current.key !== key || current.held || current.next === null) return;
    const request = ++latest.current;
    try {
      const page = await fetchRef.current(
        current.next,
        Math.min(maxLimit, PAGE_SIZE)
      );
      if (request !== latest.current) return;
      setState((prev) => {
        const have = new Set(prev.items.map(keyOfRef.current));
        return {
          ...prev,
          items: [
            ...prev.items,
            ...page.items.filter((item) => !have.has(keyOfRef.current(item))),
          ],
          total: page.total,
          next: page.next_after,
          error: null,
        };
      });
    } catch (error) {
      if (request !== latest.current) return;
      setState((prev) => ({ ...prev, error: asApiError(error) }));
    }
  }, [key, maxLimit]);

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
