// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import AlertDialog from '@/components/ui/alertDialog';
import { Input } from '@/components/ui/input';
import { useSpaceStore, type Space } from '@/store/spaceStore';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

/** Legacy and archived Spaces keep their names. */
export function canRenameSpace(space: Space | null | undefined): boolean {
  return Boolean(
    space &&
    space.status === 'active' &&
    space.sourceType !== 'legacy' &&
    space.metadata?.legacy !== true
  );
}

interface SpaceRenameDialogProps {
  /** The Space to rename; `null` keeps the dialog closed. */
  spaceId: string | null;
  onClose: () => void;
}

export function SpaceRenameDialog({
  spaceId,
  onClose,
}: SpaceRenameDialogProps) {
  const { t } = useTranslation();
  const renameSpaceOnServer = useSpaceStore(
    (state) => state.renameSpaceOnServer
  );
  const [value, setValue] = useState('');
  const [renaming, setRenaming] = useState(false);

  useEffect(() => {
    if (!spaceId) return;
    setValue(useSpaceStore.getState().spaces[spaceId]?.name?.trim() || '');
  }, [spaceId]);

  const rename = useCallback(async () => {
    const nextName = value.trim();
    if (!spaceId || !nextName || renaming) return;
    setRenaming(true);
    try {
      await renameSpaceOnServer(spaceId, nextName);
      toast.success(t('layout.spaces-rename-success'));
      onClose();
    } catch (error) {
      console.warn('[SpaceRenameDialog] Failed to rename Space:', error);
      toast.error(t('layout.spaces-rename-failed'));
    } finally {
      setRenaming(false);
    }
  }, [onClose, renameSpaceOnServer, renaming, spaceId, t, value]);

  return (
    <AlertDialog
      isOpen={spaceId !== null}
      onClose={onClose}
      onConfirm={() => void rename()}
      closeOnConfirm={false}
      title={t('layout.spaces-rename-title')}
      confirmText={t('layout.save')}
      cancelText={t('layout.cancel')}
      confirmVariant="primary"
      confirmDisabled={!value.trim() || renaming}
    >
      <Input
        autoFocus
        value={value}
        placeholder={t('layout.spaces-rename-placeholder')}
        onChange={(event) => setValue(event.target.value)}
        onEnter={() => {
          if (value.trim() && !renaming) void rename();
        }}
      />
    </AlertDialog>
  );
}
