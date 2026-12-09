// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useSessionPageTabStore } from '@/hooks/useSessionPageTabStore';
import { useProjectRuntimeStore } from '@/store/projectRuntimeStore';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { selectLatestReviewRunId } from './reviewSources';

/** Live latest task id for the project that owns the Session preview panel. */
export function useLatestReviewRunId(): string | undefined {
  const projectId = useSessionPageTabStore(
    (state) => state.sessionPreviewProjectId
  );
  const projectChatStores = useProjectRuntimeStore((state) =>
    projectId ? state.projects[projectId]?.chatStores : undefined
  );
  const chatStores = useMemo(
    () => Object.values(projectChatStores ?? {}),
    [projectChatStores]
  );
  const computeLatestRunId = useCallback(
    () =>
      selectLatestReviewRunId(
        chatStores.map((chatStore) => {
          const state = chatStore.getState();
          return {
            tasks: state.tasks,
          };
        })
      ) ?? undefined,
    [chatStores]
  );
  const [latestRunId, setLatestRunId] = useState<string | undefined>(
    computeLatestRunId
  );

  useEffect(() => {
    const update = () => {
      const next = computeLatestRunId();
      setLatestRunId((current) => (current === next ? current : next));
    };
    update();
    const unsubscribes = chatStores.map((chatStore) =>
      chatStore.subscribe(update)
    );
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, [chatStores, computeLatestRunId]);

  return latestRunId;
}
