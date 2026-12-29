// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { TooltipSimple } from '@/components/ui/tooltip';
import { useHost } from '@/host';
import { NORTHGTM_RELEASES_URL } from '@/lib/projectLinks';
import { cn } from '@/lib/utils';
import { useDesktopUpdateStore } from '@/store/updateStore';
import {
  Download,
  ExternalLink,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface UpdateControlProps {
  className?: string;
  /** Shows when there's no newer version. */
  fallback?: ReactNode;
}

/** The one button that gets a newer version, from offer to restart. */
export function UpdateControl({
  className,
  fallback = null,
}: UpdateControlProps) {
  const { t, i18n } = useTranslation();
  const host = useHost();
  const { phase, offer, percent, errorMessage, setDownloading } =
    useDesktopUpdateStore();

  if (!host?.ipcRenderer || !offer || phase === 'idle') return fallback;
  const { ipcRenderer, electronAPI } = host;
  const { version, size } = offer;

  if (phase === 'downloading') {
    const rounded = Math.round(percent);
    const label = t('update.downloading');
    return (
      <TooltipSimple content={label} side="bottom" align="end">
        <div
          className={cn(
            'flex h-7 shrink-0 items-center gap-1.5 px-2',
            className
          )}
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={rounded}
        >
          <div className="h-1.5 w-16 shrink-0 overflow-hidden rounded-ds-circle bg-ds-neutral-subtle-default">
            <div
              className="h-full w-full origin-left rounded-ds-circle bg-ds-accent-default-default transition-transform duration-200 ease-out motion-reduce:transition-none"
              style={{ transform: `scaleX(${rounded / 100})` }}
            />
          </div>
          <span className="text-xs text-ds-ink-subtle-default tabular-nums">
            {rounded}%
          </span>
        </div>
      </TooltipSimple>
    );
  }

  const button = (
    label: string,
    tooltip: string,
    onClick: () => void,
    icon?: LucideIcon,
    accessibleName?: string
  ) => (
    <TooltipSimple content={tooltip} side="bottom" align="end">
      <Button
        type="button"
        variant="primary"
        size="sm"
        className={cn('shrink-0', className)}
        onClick={onClick}
        aria-label={accessibleName}
      >
        {icon && <DsIcon icon={icon} aria-hidden />}
        {label}
      </Button>
    </TooltipSimple>
  );
  const download = () => {
    setDownloading();
    void ipcRenderer.invoke('start-download');
  };

  if (phase === 'downloaded')
    return button(
      t('update.restart-to-update'),
      t(
        electronAPI?.getPlatform?.() === 'linux'
          ? 'update.restart-tooltip-ubuntu'
          : 'update.restart-tooltip',
        { version }
      ),
      () => void ipcRenderer.invoke('quit-and-install')
    );
  if (phase === 'failed') {
    const label = t('update.update-failed-retry');
    return button(
      t('layout.retry'),
      errorMessage ?? label,
      download,
      RefreshCw,
      label
    );
  }
  if (offer.opensDownloadPage)
    return button(
      t('update.update'),
      t('update.download-page-tooltip', { version }),
      () =>
        void electronAPI.openExternal(
          `${NORTHGTM_RELEASES_URL}/tag/v${version}`
        ),
      ExternalLink
    );
  return button(
    t('update.update'),
    t(size ? 'update.download-tooltip' : 'update.download-tooltip-no-size', {
      version,
      size: new Intl.NumberFormat(i18n.language, {
        style: 'unit',
        unit: 'megabyte',
        maximumFractionDigits: 0,
      }).format((size ?? 0) / 1e6),
    }),
    download,
    Download
  );
}
