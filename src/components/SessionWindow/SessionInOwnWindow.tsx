// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { isWeb } from '@/client/platform';
import { SessionWindowNotice } from '@/components/SessionWindow/SessionWindowNotice';
import { Button } from '@/components/ui/button';
import {
  openSessionWindow,
  postSessionWindowMessage,
  type SessionWindowTarget,
} from '@/lib/sessionWindows';
import { useSessionWindowsStore } from '@/store/sessionWindowsStore';
import { AppWindow } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * Main window, in place of a Session that is open in its own window: a
 * Session is shown in one place at a time.
 */
export function SessionInOwnWindow({
  target,
}: {
  target: SessionWindowTarget;
}) {
  const { t } = useTranslation();
  const inTab = isWeb();

  const bringBack = () => {
    postSessionWindowMessage({ type: 'close-window', ...target });
    useSessionWindowsStore.getState().markClosed(target.projectId);
  };

  return (
    <SessionWindowNotice
      icon={AppWindow}
      title={
        inTab
          ? t('layout.session-open-in-tab', {
              defaultValue: 'This session is open in another tab',
            })
          : t('layout.session-open-in-window', {
              defaultValue: 'This session is open in its own window',
            })
      }
      actions={
        <>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void openSessionWindow(target)}
          >
            {inTab
              ? t('layout.show-session-tab', { defaultValue: 'Show tab' })
              : t('layout.show-session-window', {
                  defaultValue: 'Show window',
                })}
          </Button>
          <Button variant="ghost" size="sm" onClick={bringBack}>
            {t('layout.bring-session-back', {
              defaultValue: 'Bring back here',
            })}
          </Button>
        </>
      }
    />
  );
}
