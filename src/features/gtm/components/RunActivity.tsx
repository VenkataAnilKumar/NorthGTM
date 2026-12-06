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

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { accountDomain } from '../accounts';
import { gtmErrorMessage } from '../api';
import type { RunRecord, RunState } from '../types';

/**
 * The polite live region of a view that lists runs. It announces a change of
 * run state ("acme.example: research completed") and a newly started run,
 * never the runs already there when the view opened, and never a poll that
 * changed nothing.
 */
export function RunStateAnnouncer({
  runs,
  ready,
}: {
  runs: RunRecord[];
  /** False until the first runs response arrives; that one is the baseline. */
  ready: boolean;
}) {
  const { t } = useTranslation();
  const previous = useRef<Map<string, RunState> | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!ready) return;
    const before = previous.current;
    previous.current = new Map(runs.map((run) => [run.id, run.state]));
    if (!before) return;
    const changes = runs.filter((run) =>
      before.has(run.id)
        ? before.get(run.id) !== run.state
        : run.state === 'running'
    );
    if (changes.length === 0) return;
    setMessage(
      changes
        .map((run) =>
          t(`layout.gtm-announce-${run.state}`, { domain: accountDomain(run) })
        )
        .join('. ')
    );
  }, [runs, ready, t]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
      data-gtm-run-announcer
    >
      {message}
    </div>
  );
}

/**
 * Cancel for a running run: which runs are being cancelled, and the
 * translated error of the last cancel that failed. `onCancelled` runs after
 * a cancel succeeds, so the view can put focus back where it belongs once the
 * Cancel button is gone.
 */
export function useRunCancel(
  onCancel: (runId: string) => Promise<unknown>,
  onCancelled?: (runId: string) => void
) {
  const { t } = useTranslation();
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const cancel = useCallback(
    async (runId: string) => {
      setPending((prev) => new Set(prev).add(runId));
      setError(null);
      try {
        await onCancel(runId);
        onCancelled?.(runId);
      } catch (caught) {
        setError(
          t('layout.gtm-cancel-failed', { message: gtmErrorMessage(caught) })
        );
      } finally {
        setPending((prev) => {
          const next = new Set(prev);
          next.delete(runId);
          return next;
        });
      }
    },
    [onCancel, onCancelled, t]
  );

  return {
    cancel,
    cancelling: (runId: string) => pending.has(runId),
    error,
    clearError: () => setError(null),
  };
}
