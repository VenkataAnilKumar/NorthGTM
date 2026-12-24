// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import AlertDialog from '@/components/ui/alertDialog';
import type { CloseExecutionClass, CloseIntent } from '@/shared/windowClose';
import { useTranslation } from 'react-i18next';

interface Props {
  open: boolean;
  intent: CloseIntent;
  executionClass: CloseExecutionClass;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export default function CloseNoticeDialog({
  open,
  intent,
  executionClass,
  onOpenChange,
  onConfirm,
}: Props) {
  const { t } = useTranslation();
  const isQuit = intent !== 'close-window';
  const action =
    intent === 'restart-to-update'
      ? t('update.restart-to-update')
      : t(isQuit ? 'layout.shortcuts.quit' : 'layout.shortcuts.close-window');
  // A task started in this version streams live and is also recorded as a
  // Run, so it reads as mixed. The Run is what decides what happens on quit.
  const message =
    executionClass === 'canonical-durable' || executionClass === 'mixed'
      ? t(
          isQuit
            ? 'layout.close-durable-quit-message'
            : 'layout.close-durable-window-message'
        )
      : executionClass === 'unknown'
        ? t(
            isQuit
              ? 'layout.close-unknown-quit-message'
              : 'layout.close-unknown-window-message'
          )
        : t(
            isQuit
              ? 'layout.close-legacy-quit-message'
              : 'layout.close-legacy-window-message'
          );

  return (
    <AlertDialog
      isOpen={open}
      onClose={() => onOpenChange(false)}
      onConfirm={onConfirm}
      title={action}
      message={message}
      confirmText={action}
      cancelText={t('layout.cancel')}
    />
  );
}
