// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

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
import {
  CampaignNoticeTracker,
  useCampaignRuns,
  type CampaignNotice,
} from '../campaigns';
import { useGtmRuns } from '../hooks';
import {
  RunNoticeTracker,
  runNoticeOpensReview,
  runNoticeTarget,
  type RunNotice,
} from '../runNotifications';
import { PIPELINE_DIGEST_PLAYBOOK_ID } from '../types';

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
  return isDesktop() ? (
    <>
      <RunNotifier />
      <CampaignNotifier />
    </>
  ) : null;
}

/**
 * Opens a GTM address from a notice, switching to the notice's Space first:
 * GTM shows the current Space.
 */
function useOpenInSpace() {
  const navigate = useNavigate();
  const location = useLocation();
  // Read when a notice is clicked, which may be long after it was shown.
  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);
  return useCallback(
    (spaceId: string | null, target: string) => {
      void runAfterWorkspaceConfigurationSave(() => {
        const spaces = useSpaceStore.getState();
        if (
          spaceId &&
          spaceId !== spaces.activeSpaceId &&
          spaces.spaces[spaceId]
        ) {
          spaces.setActiveSpace(spaceId);
        }
        const { pathname, search, state } = locationRef.current;
        navigate(target, {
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
}

function RunNotifier() {
  const { t } = useTranslation();
  const openInSpace = useOpenInSpace();
  const { data, loading, error } = useGtmRuns(null);
  const tracker = useRef<RunNoticeTracker | null>(null);

  const open = useCallback(
    (notice: RunNotice) => openInSpace(notice.spaceId, runNoticeTarget(notice)),
    [openInSpace]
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
            : notice.opensRunPage
              ? t('layout.gtm-notify-open-run')
              : t('layout.gtm-notify-open-account'),
          onClick: () => open(notice),
        },
      };
      const digest = notice.playbookId === PIPELINE_DIGEST_PLAYBOOK_ID;
      const title = t(
        `layout.gtm-notify-${digest ? 'digest-' : ''}${notice.kind}`,
        {
          domain: notice.domain,
        }
      );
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

/**
 * One notice when a campaign run finishes, and one per app start for a run
 * paused because NorthGTM restarted. The runs a campaign starts give none of
 * their own.
 */
function CampaignNotifier() {
  const { t } = useTranslation();
  const openInSpace = useOpenInSpace();
  // Each answer of the shared runs poll reads the campaign runs once.
  const { data } = useGtmRuns(null);
  const runs = useCampaignRuns(data);
  const tracker = useRef<CampaignNoticeTracker | null>(null);

  const show = useCallback(
    ({ kind, run }: CampaignNotice) => {
      const options = {
        id: `gtm-campaign-${kind}-${run.id}`,
        duration: RUN_NOTICE_DURATION_MS,
        closeButton: true,
        action: {
          label: t('layout.gtm-campaign-open'),
          onClick: () =>
            openInSpace(
              run.space_id,
              `/gtm?${new URLSearchParams({
                view: 'campaigns',
                campaign: run.campaign_id,
              }).toString()}`
            ),
        },
      };
      if (kind === 'finished') {
        toast.success(
          t('layout.gtm-campaign-notify-finished', {
            name: run.campaign_name,
            review: run.counts.in_review,
            failed: run.counts.failed,
          }),
          options
        );
      } else {
        toast.message(
          t('layout.gtm-campaign-notify-paused', { name: run.campaign_name }),
          options
        );
      }
    },
    [openInSpace, t]
  );

  useEffect(() => {
    if (!runs) return;
    tracker.current ??= new CampaignNoticeTracker(APP_STARTED_AT);
    for (const notice of tracker.current.observe(runs)) show(notice);
  }, [runs, show]);

  return null;
}
