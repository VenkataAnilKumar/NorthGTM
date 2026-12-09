// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { TriggerDialog } from '@/components/Trigger/TriggerDialog';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { motion } from 'framer-motion';
import { Plus, X } from 'lucide-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
interface TaskCompletionCardProps {
  taskPrompt?: string;
  onRerun?: () => void;
  onDismiss?: () => void;
}

export const TaskCompletionCard: React.FC<TaskCompletionCardProps> = ({
  taskPrompt = '',
  onDismiss,
}) => {
  const { t } = useTranslation();
  const [isTriggerDialogOpen, setIsTriggerDialogOpen] = useState(false);

  const handleAddTrigger = () => {
    setIsTriggerDialogOpen(true);
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="group relative flex w-full flex-row items-center rounded-xl bg-ds-neutral-default-default p-3"
      >
        {onDismiss && (
          <Button
            type="button"
            variant="secondary"
            tone="default"
            emphasis="default"
            size="xs"
            buttonRadius="full"
            buttonContent="icon-only"
            onClick={onDismiss}
            className="pointer-events-none absolute -top-2 -right-2 z-10 shrink-0 opacity-0 transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"
            aria-label={t('chat.close')}
          >
            <DsIcon icon={X} />
          </Button>
        )}
        <div
          className={`flex w-full min-w-0 flex-col gap-0.5 ${onDismiss ? 'pr-10' : ''}`}
        >
          <div className="text-ds-text-base leading-normal font-bold text-ds-ink-default-default">
            {t('chat.task-completed-card-title')}
          </div>
          <div className="text-ds-text-base leading-normal font-medium text-ds-ink-subtle-default">
            {t('chat.task-completed-card-subtitle')}
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={handleAddTrigger}
          className="h-fit rounded-lg"
        >
          <DsIcon icon={Plus} />
          {t('triggers.add-trigger')}
        </Button>
      </motion.div>

      {/* Trigger Dialog */}
      <TriggerDialog
        selectedTrigger={null}
        isOpen={isTriggerDialogOpen}
        onOpenChange={setIsTriggerDialogOpen}
        initialTaskPrompt={taskPrompt}
      />
    </>
  );
};

export default TaskCompletionCard;
