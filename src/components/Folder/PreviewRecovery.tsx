// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { FileAccessDeniedError } from '@/lib/filePreviewLoader';
import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Why a preview did not load: a general failure, or an expired file grant
 * (the preview was open too long, or NorthGTM restarted since it opened). */
export type PreviewLoadFailure = 'failed' | 'access-expired';

export function previewLoadFailure(error: unknown): PreviewLoadFailure {
  return error instanceof FileAccessDeniedError ? 'access-expired' : 'failed';
}

export function PreviewFailure({ message }: { message?: string }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="scrollbar-always-visible flex min-h-0 min-w-0 flex-1 flex-col items-center gap-ds-stack-related overflow-y-auto p-ds-panel-inset text-center text-ds-ink-muted-default"
    >
      <div className="my-auto flex min-w-0 flex-col items-center gap-ds-stack-related">
        <DsIcon icon={AlertTriangle} recipe="illustration" />
        <DsText
          role="body-large"
          weight="semibold"
          className="text-ds-ink-default-default"
        >
          {t('folder.preview-not-loaded', {
            defaultValue: 'Preview not loaded',
          })}
        </DsText>
        <DsText>
          {message ||
            t('folder.preview-load-failed', {
              defaultValue:
                'This file could not be previewed. Try again or open it externally.',
            })}
        </DsText>
      </div>
    </div>
  );
}
