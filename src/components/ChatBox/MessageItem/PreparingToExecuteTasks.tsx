// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import ShinyText from '@/components/ui/ShinyText/ShinyText';
import { useTranslation } from 'react-i18next';

/** Shown after the user confirms the task plan while the start request is in flight (before the work log appears). */
export function PreparingToExecuteTasks() {
  const { t } = useTranslation();

  return (
    <div
      className="flex w-full min-w-0 items-center"
      role="status"
      aria-live="polite"
    >
      <ShinyText
        text={t('chat.preparing-to-execute-tasks')}
        className="!text-ds-text-base !font-normal"
        speed={2.5}
      />
    </div>
  );
}
