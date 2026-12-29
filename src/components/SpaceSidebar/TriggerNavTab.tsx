// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DsIcon } from '@/components/ui/ds-icon';
import { TooltipSimple } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { WebSocketConnectionStatus } from '@/store/triggerStore';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function triggerListenerLeadIconClass(
  status: WebSocketConnectionStatus
): string {
  switch (status) {
    case 'connected':
      return 'text-ds-ink-muted-default';
    case 'connecting':
      return 'text-ds-icon-warning-default-default animate-pulse';
    case 'unhealthy':
      return 'text-ds-icon-status-error-default-default';
    case 'disconnected':
    default:
      return '!text-ds-icon-status-error-default-default';
  }
}

export interface NavTabReconnectSuffixProps {
  wsConnectionStatus: WebSocketConnectionStatus;
  onReconnect: () => void;
}

/** Reconnect button for the triggers tab — direct click, no dropdown. */
export function NavTabReconnectSuffix({
  wsConnectionStatus,
  onReconnect,
}: NavTabReconnectSuffixProps) {
  const { t } = useTranslation();
  const reconnectLabel = t('layout.triggers-reconnect-hint');
  return (
    <TooltipSimple content={reconnectLabel} side="top" sideOffset={8}>
      <button
        type="button"
        className={cn(
          'no-drag flex h-8 w-8 shrink-0 items-center justify-center rounded-ds-shell-control text-ds-ink-muted-default transition-colors outline-none hover:bg-ds-neutral-strong-default',
          'focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ds-ring-focus focus-visible:outline-none focus-visible:ring-inset'
        )}
        aria-label={reconnectLabel}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onReconnect();
        }}
      >
        <DsIcon
          icon={RefreshCw}
          recipe="main-compact"
          className={cn(
            '',
            wsConnectionStatus === 'connecting' && 'animate-spin'
          )}
          aria-hidden
        />
      </button>
    </TooltipSimple>
  );
}
