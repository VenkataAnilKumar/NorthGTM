// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { DsIcon } from '@/components/ui/ds-icon';
import { SplitButton } from '@/components/ui/split-button';
import { useHost } from '@/host';
import { Download, ExternalLink, FolderOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { FileViewerOpenAction } from './index';

export function FileOpenActions({
  canReveal,
  onReveal,
  onOpen,
  onDownload,
  destinations = [],
}: {
  canReveal: boolean;
  onReveal: () => void;
  onOpen?: () => void;
  onDownload?: () => void;
  destinations?: FileViewerOpenAction[];
}) {
  const { t } = useTranslation();
  const platform = useHost()?.electronAPI?.getPlatform?.();
  const revealLabel =
    platform === 'darwin'
      ? t('folder.show-in-finder', { defaultValue: 'Show in Finder' })
      : platform === 'win32'
        ? t('folder.show-in-explorer', {
            defaultValue: 'Show in File Explorer',
          })
        : t('folder.show-in-folder', { defaultValue: 'Show in folder' });
  const actions: FileViewerOpenAction[] = [...destinations];
  if (canReveal && !actions.some((action) => action.id === 'file-manager')) {
    actions.unshift({
      id: 'file-manager',
      label: revealLabel,
      icon: <DsIcon icon={FolderOpen} />,
      onSelect: onReveal,
    });
  }
  if (onOpen && !actions.some((action) => action.id === 'browser'))
    actions.push({
      id: 'default-app',
      label: t('folder.open-externally', { defaultValue: 'Open externally' }),
      icon: <DsIcon icon={ExternalLink} />,
      onSelect: onOpen,
    });
  if (onDownload)
    actions.push({
      id: 'download',
      label: t('folder.download', { defaultValue: 'Download' }),
      icon: <DsIcon icon={Download} />,
      onSelect: onDownload,
    });
  const primary =
    actions.find((action) => action.id === 'file-manager') ?? actions[0];
  if (!primary) return null;
  return (
    <SplitButton
      label={primary.label}
      icon={primary.icon}
      onClick={primary.onSelect}
      menuLabel={t('folder.open-in', { defaultValue: 'Open in' })}
    >
      {actions.map((action) => (
        <DropdownMenuItem key={action.id} onSelect={action.onSelect}>
          {action.icon}
          {action.label}
        </DropdownMenuItem>
      ))}
    </SplitButton>
  );
}
