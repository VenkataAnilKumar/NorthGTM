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

import { isDesktop } from '@/client/platform';
import { runAfterWorkspaceConfigurationSave } from '@/lib/workspaceConfigurationNavigationGuard';
import {
  isSettingsRoutePath,
  shellBackState,
} from '@/service/orchestration/shellRoutes';
import { useSpaceStore } from '@/store/spaceStore';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useGtmRuns } from '../hooks';
import {
  RunNoticeTracker,
  runNoticeOpensReview,
  runNoticeTarget,
  type RunNotice,
} from '../runNotifications';

/** When this window loaded the app; runs finished before it stay quiet. */
const APP_STARTED_AT = Date.now();

/** How long a run notice stays, in milliseconds. */
export const RUN_NOTICE_DURATION_MS = 10000;

/** Longest failure reason a notice shows. */
const REASON_LIMIT = 160;

function shortReason(reason: string | null): string | undefined {
  if (!reason) return undefined;
  const text = reason.trim();
  return text.length > REASON_LIMIT
    ? `${text.slice(0, REASON_LIMIT - 1)}…`
    : text;
}

/**
 * Shows a notice when a GTM run finishes with a draft ready for review,
 * fails, or is cancelled. Reads the newest runs of every Space while the
 * main window shows the app, through the same poll as the GTM page
 * (`useGtmRuns`), so the two never run separate request loops. Desktop app
 * only: the web build has no local Brain for `/gtm`.
 */
export default function GtmRunNotifications() {
  return isDesktop() ? <RunNotifier /> : null;
}

function RunNotifier() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  // Read when a notice is clicked, which may be long after it was shown.
  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);
  const { data, loading, error } = useGtmRuns(null);
  const tracker = useRef<RunNoticeTracker | null>(null);

  const open = useCallback(
    (notice: RunNotice) => {
      void runAfterWorkspaceConfigurationSave(() => {
        // GTM shows the current Space, so a run in another Space switches
        // to it first.
        const spaces = useSpaceStore.getState();
        if (
          notice.spaceId &&
          notice.spaceId !== spaces.activeSpaceId &&
          spaces.spaces[notice.spaceId]
        ) {
          spaces.setActiveSpace(notice.spaceId);
        }
        const { pathname, search, state } = locationRef.current;
        navigate(runNoticeTarget(notice), {
          // As the Agents sidebar's GTM entry: remember where GTM was opened
          // from, keeping the shell's own origin when already in it.
          state: isSettingsRoutePath(pathname)
            ? state
            : shellBackState(`${pathname}${search}`),
        });
      });
    },
    [navigate]
  );

  const show = useCallback(
    (notice: RunNotice) => {
      const options = {
        // One notice per run, even if it were raised twice.
        id: `gtm-run-${notice.runId}`,
        duration: RUN_NOTICE_DURATION_MS,
        closeButton: true,
        description: shortReason(notice.reason),
        action: {
          label: runNoticeOpensReview(notice)
            ? t('layout.gtm-notify-open-review')
            : t('layout.gtm-notify-open-account'),
          onClick: () => open(notice),
        },
      };
      const title = t(`layout.gtm-notify-${notice.kind}`, {
        domain: notice.domain,
      });
      if (notice.kind === 'failed') toast.error(title, options);
      else if (notice.kind === 'draft-ready') toast.success(title, options);
      else toast.message(title, options);
    },
    [open, t]
  );

  useEffect(() => {
    // The first answer is the baseline; a failed poll changes nothing.
    if (loading || error) return;
    tracker.current ??= new RunNoticeTracker(APP_STARTED_AT);
    for (const notice of tracker.current.observe(data)) show(notice);
  }, [data, error, loading, show]);

  return null;
}
