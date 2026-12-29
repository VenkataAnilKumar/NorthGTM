// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Scene } from '@/components/Scene';
import { SceneLayout } from '@/components/Scene/SceneLayout';
import WindowControls from '@/components/WindowControls';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { useHost } from '@/host';
import { NORTHGTM_RELEASES_URL } from '@/lib/projectLinks';
import type {
  StartupPartId,
  StartupPartState,
  StartupProblem,
  StartupReason,
  StartupStatus,
} from '@/shared/startup';
import { useScene } from '@/store/sceneStore';
import type { TFunction } from 'i18next';
import {
  Circle,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const SLOW_AFTER_MS = 2 * 60 * 1000;

const PART_KEYS: Record<StartupPartId, string> = {
  'python-packages': 'layout.startup-part-python-packages',
  database: 'layout.startup-part-database',
  'local-server': 'layout.startup-part-local-server',
  scheduler: 'layout.startup-part-scheduler',
  brain: 'layout.startup-part-brain',
};

const STATE_KEYS: Record<StartupPartState, string> = {
  waiting: 'layout.startup-state-waiting',
  starting: 'layout.startup-state-starting',
  'backing-up': 'layout.startup-state-backing-up',
  updating: 'layout.startup-state-updating',
  ready: 'layout.startup-state-ready',
  failed: 'layout.startup-state-failed',
};

const TURNING = {
  icon: LoaderCircle,
  className: 'animate-spin motion-reduce:animate-none',
};

const STATE_ICONS: Record<
  StartupPartState,
  { icon: LucideIcon; className: string }
> = {
  waiting: { icon: Circle, className: 'text-ds-ink-muted-default' },
  starting: TURNING,
  'backing-up': TURNING,
  updating: TURNING,
  ready: {
    icon: CircleCheck,
    className: 'text-ds-text-status-completed-strong-default',
  },
  failed: {
    icon: CircleAlert,
    className: 'text-ds-text-status-error-strong-default',
  },
};

/** Covers the window until every part the app needs has started. */
export function StartupPanel({ status }: { status: StartupStatus }) {
  const { t } = useTranslation();
  const { problem } = status;
  const headingRef = useRef<HTMLHeadingElement>(null);
  useScene({ placement: 'full' });
  const slow = useSlow(status);
  const announcement = useReadyAnnouncement(status);

  useEffect(() => {
    if (problem) headingRef.current?.focus();
  }, [problem]);

  const text = problem
    ? problemText(t, problem)
    : status.updatingTo
      ? t('layout.startup-updating-data', { version: status.updatingTo })
      : status.firstLaunch
        ? t('layout.startup-first-launch')
        : null;

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-ds-frame-surface">
      <Scene />
      <div
        data-frame
        className="drag absolute top-0 right-0 left-0 z-50 flex !h-10 justify-end bg-ds-frame-bar"
      >
        <WindowControls />
      </div>
      <main className="relative flex h-full flex-col pt-10">
        <SceneLayout
          titleRef={headingRef}
          title={headingText(t, problem)}
          text={text ? <DsText role="body-large">{text}</DsText> : null}
          card={
            <Card className="scrollbar-always-visible flex min-h-0 flex-col gap-ds-16 overflow-y-auto p-ds-card-inset">
              {!problem || problem.kind === 'part' ? (
                <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-ds-24 gap-y-ds-12">
                  {status.parts.map(({ id, state }) => (
                    <PartRow key={id} id={id} state={state} />
                  ))}
                </dl>
              ) : null}
              {problem ? (
                <ProblemActions problem={problem} />
              ) : slow ? (
                <SlowNotice status={status} />
              ) : null}
            </Card>
          }
        />
      </main>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}

function PartRow({
  id,
  state,
}: {
  id: StartupPartId;
  state: StartupPartState;
}) {
  const { t } = useTranslation();
  const { icon, className } = STATE_ICONS[state];
  return (
    <>
      <dt className="flex items-center">
        <DsText as="span">{t(PART_KEYS[id])}</DsText>
      </dt>
      <dd className="m-0 flex items-center gap-ds-8">
        <DsIcon icon={icon} className={className} />
        <DsText as="span">{t(STATE_KEYS[state])}</DsText>
      </dd>
    </>
  );
}

function SlowNotice({ status }: { status: StartupStatus }) {
  const { t } = useTranslation();
  const electronAPI = useHost()?.electronAPI;
  const part = status.parts.find(({ state }) => state !== 'ready');
  if (!part) return null;
  // Changing the data, or installing packages, mustn't be cut short.
  const canRetry = part.state === 'starting' && part.id !== 'python-packages';
  return (
    <Alert tone="warning">
      <AlertDescription className="flex flex-wrap items-center justify-between gap-ds-12">
        <span>{t('layout.startup-slow', { part: t(PART_KEYS[part.id]) })}</span>
        {electronAPI ? (
          <span className="flex gap-ds-8">
            {canRetry ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void electronAPI.retryStartup()}
              >
                {t('layout.startup-try-again')}
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void electronAPI.openStartupFolder('logs')}
            >
              {t('layout.startup-open-logs')}
            </Button>
          </span>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

function ProblemActions({ problem }: { problem: StartupProblem }) {
  const { t } = useTranslation();
  const electronAPI = useHost()?.electronAPI;
  const { kind } = problem;
  const tryAgain = (
    <Button onClick={() => void electronAPI.retryStartup()}>
      {t('layout.startup-try-again')}
    </Button>
  );
  const openLogs = (
    <Button
      variant="outline"
      onClick={() => void electronAPI.openStartupFolder('logs')}
    >
      {t('layout.startup-open-logs')}
    </Button>
  );
  const downloadPage = (
    <Button
      variant={kind === 'newer-data' ? 'primary' : 'outline'}
      onClick={() => void electronAPI.openExternal(NORTHGTM_RELEASES_URL)}
    >
      {t('layout.startup-open-download-page')}
    </Button>
  );

  return (
    <>
      {kind === 'part' ? (
        <Alert tone="error">
          <AlertDescription>
            {t('layout.startup-part-problem', {
              part: t(PART_KEYS[problem.part]),
              reason: reasonText(t, problem.reason),
            })}
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-wrap gap-ds-8">
        {kind === 'part' ? (
          <>
            {tryAgain}
            {openLogs}
          </>
        ) : kind === 'update-failed' ? (
          <>
            {tryAgain}
            {downloadPage}
            {openLogs}
          </>
        ) : kind === 'newer-data' ? (
          <>
            {downloadPage}
            <Button
              variant="outline"
              onClick={() => electronAPI.closeWindow(false)}
            >
              {t('layout.startup-quit')}
            </Button>
          </>
        ) : (
          <>
            {openLogs}
            <Button
              variant="outline"
              onClick={() => void electronAPI.openStartupFolder('backup')}
            >
              {t('layout.startup-open-folder')}
            </Button>
          </>
        )}
      </div>
    </>
  );
}

function headingText(t: TFunction, problem: StartupProblem | null) {
  switch (problem?.kind) {
    case undefined:
      return t('layout.startup-title');
    case 'part':
      return t('layout.startup-problem-title');
    case 'newer-data':
      return t('layout.startup-newer-data-title');
    case 'update-failed':
    case 'restore-failed':
      return t('layout.startup-update-failed-title');
  }
}

function problemText(t: TFunction, problem: StartupProblem) {
  switch (problem.kind) {
    case 'part':
      return null;
    case 'newer-data':
      return t('layout.startup-newer-data', {
        newer: problem.dataVersion,
        current: problem.appVersion,
      });
    case 'update-failed':
      return t('layout.startup-update-failed', {
        previous: problem.previousVersion,
      });
    case 'restore-failed':
      return t('layout.startup-restore-failed', { folder: problem.folder });
  }
}

function reasonText(t: TFunction, reason: StartupReason) {
  switch (reason.kind) {
    case 'disk-full':
      return t('layout.startup-reason-disk-full', { drive: reason.drive });
    case 'not-writable':
      return t('layout.startup-reason-not-writable', { folder: reason.folder });
    case 'missing-file':
      return t('layout.startup-reason-missing-file', { file: reason.file });
    case 'damaged-version':
      return t('layout.startup-reason-damaged-version', { file: reason.file });
    case 'no-free-port':
      return t('layout.startup-reason-no-free-port', {
        from: reason.from,
        to: reason.to,
      });
    case 'package-install':
      return t('layout.startup-reason-package-install');
    case 'stopped':
      return t('layout.startup-reason-stopped', { code: reason.code });
  }
}

/** True once this attempt has taken 2 minutes. */
function useSlow({ phase, startedAt }: StartupStatus) {
  const [slowSince, setSlowSince] = useState<number | null>(null);
  useEffect(() => {
    if (phase !== 'starting') return;
    const timer = setTimeout(
      () => setSlowSince(startedAt),
      startedAt + SLOW_AFTER_MS - Date.now()
    );
    return () => clearTimeout(timer);
  }, [phase, startedAt]);
  return phase === 'starting' && slowSince === startedAt;
}

/** Says each part once, as it becomes ready. */
function useReadyAnnouncement({ parts }: StartupStatus) {
  const { t } = useTranslation();
  const ready = parts.filter(({ state }) => state === 'ready').at(-1);
  return ready
    ? t('layout.startup-part-ready', { part: t(PART_KEYS[ready.id]) })
    : '';
}
