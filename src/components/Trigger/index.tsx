// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';
import { useTriggerStore } from '@/store/triggerStore';
import Overview from './Triggers';

type TriggerPanelProps = {
  className?: string;
  selectedTriggerId: number | null;
  onSelectedTriggerIdChange: (id: number | null) => void;
  isDialogOpen: boolean;
  onDialogOpenChange: (open: boolean) => void;
};

export default function TriggerPanel({
  className,
  selectedTriggerId,
  onSelectedTriggerIdChange,
  isDialogOpen,
  onDialogOpenChange,
}: TriggerPanelProps) {
  const wsConnectionStatus = useTriggerStore(
    (state) => state.wsConnectionStatus
  );

  return (
    <div
      className={cn(
        'flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden',
        wsConnectionStatus === 'disconnected' &&
          'pointer-events-none opacity-50 grayscale',
        className
      )}
    >
      <Overview
        selectedTriggerId={selectedTriggerId}
        onSelectedTriggerIdChange={onSelectedTriggerIdChange}
        isDialogOpen={isDialogOpen}
        onDialogOpenChange={onDialogOpenChange}
      />
    </div>
  );
}
