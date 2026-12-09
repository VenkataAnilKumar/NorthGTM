// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { TooltipSimple } from '@/components/ui/tooltip';
import { Maximize, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface WorkforceHeaderActionProps {
  isExpandedOverlayOpen: boolean;
  onToggleExpandedOverlay: () => void;
}

export function WorkforceHeaderAction({
  isExpandedOverlayOpen,
  onToggleExpandedOverlay,
}: WorkforceHeaderActionProps) {
  const { t } = useTranslation();
  return (
    <TooltipSimple
      content={
        isExpandedOverlayOpen
          ? t('layout.close')
          : t('layout.expand-workforce', {
              defaultValue: 'Expand workforce',
            })
      }
      variant="instant"
      side="bottom"
    >
      <Button
        variant="ghost"
        size="sm"
        buttonContent="icon-only"
        buttonRadius="lg"
        className="shrink-0"
        onClick={onToggleExpandedOverlay}
        aria-pressed={isExpandedOverlayOpen}
        aria-label={
          isExpandedOverlayOpen
            ? t('layout.close')
            : t('layout.expand-workforce', {
                defaultValue: 'Expand workforce',
              })
        }
      >
        {isExpandedOverlayOpen ? (
          <DsIcon icon={X} />
        ) : (
          <DsIcon icon={Maximize} />
        )}
      </Button>
    </TooltipSimple>
  );
}
