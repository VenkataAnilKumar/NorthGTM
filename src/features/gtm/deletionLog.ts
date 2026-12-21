// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { useCallback, useEffect, useRef, useState } from 'react';
import { gtmErrorMessage, listDeletions } from './api';
import type { DeletionEntry } from './types';

/**
 * A Space's deletion log, or No Space's with null, newest first, 100 lines
 * at a time (D-7). The next page is read ahead, so Show more can say how
 * many lines it adds; the Brain gives no total.
 */
export function useDeletionLog(spaceId: string | null) {
  const [entries, setEntries] = useState<DeletionEntry[]>([]);
  const [ahead, setAhead] = useState<DeletionEntry[]>([]);
  const [after, setAfter] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);
  // The read that failed, for Retry.
  const failed = useRef<{
    shown: DeletionEntry[] | null;
    cursor: string | null;
  }>({ shown: null, cursor: null });

  /** Reads the page at `cursor` ahead, after showing `shown`. */
  const read = useCallback(
    async (shown: DeletionEntry[] | null, cursor: string | null) => {
      const request = ++latest.current;
      setLoading(true);
      setError(null);
      try {
        let rows = shown;
        let next = cursor;
        if (rows === null) {
          const first = await listDeletions(spaceId, null);
          rows = first.entries;
          next = first.next_after;
        }
        const page = next ? await listDeletions(spaceId, next) : null;
        if (request !== latest.current) return;
        setEntries(rows);
        setAhead(page?.entries ?? []);
        setAfter(page?.next_after ?? null);
      } catch (caught) {
        if (request !== latest.current) return;
        failed.current = { shown, cursor };
        setError(gtmErrorMessage(caught));
      } finally {
        if (request === latest.current) setLoading(false);
      }
    },
    [spaceId]
  );

  const refresh = useCallback(() => read(null, null), [read]);

  useEffect(() => {
    void refresh();
    return () => {
      latest.current += 1;
    };
  }, [refresh]);

  return {
    entries,
    moreCount: ahead.length,
    loading,
    error,
    refresh,
    /** Shows the page read ahead and reads the one after it. */
    showMore: () => read([...entries, ...ahead], after),
    /** Repeats the read that failed. */
    retry: () => read(failed.current.shown, failed.current.cursor),
  };
}

export type DeletionLogState = ReturnType<typeof useDeletionLog>;
