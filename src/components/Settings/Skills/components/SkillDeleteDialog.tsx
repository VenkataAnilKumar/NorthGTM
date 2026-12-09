// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import ConfirmModal from '@/components/ui/alertDialog';
import { useSkillsStore, type Skill } from '@/store/skillsStore';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

interface SkillDeleteDialogProps {
  open: boolean;
  skill: Skill | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function SkillDeleteDialog({
  open,
  skill,
  onConfirm,
  onCancel,
}: SkillDeleteDialogProps) {
  const { t } = useTranslation();
  const { deleteSkill } = useSkillsStore();

  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const handleDelete = async () => {
    if (!skill || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await deleteSkill(skill.id);
      toast.success(t('agents.skill-deleted-success'));
      onConfirm();
    } catch {
      toast.error(t('agents.library-delete-failed'));
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  return (
    <ConfirmModal
      isOpen={open}
      onClose={() => {
        if (!deletingRef.current) onCancel();
      }}
      onConfirm={() => void handleDelete()}
      confirmDisabled={deleting}
      title={t('agents.delete-skill')}
      message={t('agents.delete-skill-confirmation', {
        name: skill?.name || '',
      })}
      confirmText={t('layout.delete')}
      cancelText={t('layout.cancel')}
      confirmVariant="primary"
      confirmTone="error"
    />
  );
}
