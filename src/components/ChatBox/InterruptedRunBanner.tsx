// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { RotateCcw, X } from 'lucide-react';

export type InterruptedRunBannerAction = 'resuming' | 'cancelling' | null;

interface InterruptedRunBannerProps {
  title: string;
  description: string;
  attemptNumber?: number;
  action: InterruptedRunBannerAction;
  resumeLabel: string;
  resumingLabel: string;
  cancelLabel: string;
  cancellingLabel: string;
  onResume: () => void;
  onCancel: () => void;
  compact?: boolean;
  readOnly?: boolean;
  disabledReason?: string;
  /** Why Resume alone is unavailable; Cancel stays available. */
  resumeDisabledReason?: string;
}

export function InterruptedRunBanner({
  title,
  description,
  attemptNumber,
  action,
  resumeLabel,
  resumingLabel,
  cancelLabel,
  cancellingLabel,
  onResume,
  onCancel,
  compact = false,
  readOnly = false,
  disabledReason,
  resumeDisabledReason,
}: InterruptedRunBannerProps) {
  const resumeUnavailableReason = disabledReason ?? resumeDisabledReason;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        compact ? 'mb-2' : 'mb-3'
      } rounded-ds-card border border-x border-y border-solid border-ds-border-warning-default-default bg-ds-bg-warning-subtle-default px-4 py-3 text-ds-text-warning-strong-default shadow-ds-elevation-control`}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <span className="block text-ds-text-base font-semibold">
              {title}
            </span>
            {attemptNumber != null && (
              <span className="shrink-0 text-ds-text-meta font-normal opacity-60">
                #{attemptNumber}
              </span>
            )}
          </div>
          <span className="mt-1 block text-ds-text-meta font-normal opacity-80">
            {disabledReason ?? description}
          </span>
          {!readOnly && (
            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                tone="warning"
                size="sm"
                onClick={onCancel}
                disabled={action !== null || Boolean(disabledReason)}
                title={disabledReason}
              >
                <DsIcon icon={X} aria-hidden="true" />
                <span>
                  {action === 'cancelling' ? cancellingLabel : cancelLabel}
                </span>
              </Button>
              <Button
                type="button"
                variant="primary"
                tone="warning"
                size="sm"
                onClick={onResume}
                disabled={action !== null || Boolean(resumeUnavailableReason)}
                title={resumeUnavailableReason}
              >
                <DsIcon icon={RotateCcw} aria-hidden="true" />
                <span>
                  {action === 'resuming' ? resumingLabel : resumeLabel}
                </span>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
