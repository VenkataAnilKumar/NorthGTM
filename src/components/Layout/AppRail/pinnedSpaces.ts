// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useAuthStore } from '@/store/authStore';
import {
  getPinnedSpaceIds,
  getVisibleProjectMetasForSpace,
  isDisposableBlankSpace,
  pinnedSpaceOwnerKey,
  useSpaceStore,
  type PinSpaceResult,
  type Space,
  type SpaceProjectMeta,
} from '@/store/spaceStore';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

interface PinnedSpacesChooserState {
  open: boolean;
  setOpen: (open: boolean) => void;
}

/** The Choose pinned Spaces popover can be opened from any Space menu. */
export const usePinnedSpacesChooser = create<PinnedSpacesChooserState>(
  (set) => ({
    open: false,
    setOpen: (open) => set({ open }),
  })
);

/** Pin a Space, or open the chooser when every pin is taken. */
export function pinSpaceOrChoose(spaceId: string): PinSpaceResult {
  const result = useSpaceStore.getState().pinSpace(spaceId);
  if (result === 'full') usePinnedSpacesChooser.getState().setOpen(true);
  return result;
}

/** The signed-in account's pinned Spaces, in pin order. */
export function usePinnedSpaceIds(): string[] {
  const ownerKey = useAuthStore((state) => pinnedSpaceOwnerKey(state.user_id));
  return useSpaceStore(
    useShallow((state) => getPinnedSpaceIds(state, ownerKey))
  );
}

/**
 * Spaces a person can pick: not archived, and not an untouched placeholder
 * (the active Space is always listed). Newest first.
 */
export function getChoosableSpaces(
  spaces: Record<string, Space>,
  projectsBySpaceId: Record<string, Record<string, SpaceProjectMeta>>,
  activeSpaceId: string | null
): Space[] {
  return Object.values(spaces)
    .filter(
      (space) =>
        space.status !== 'archived' &&
        !(
          space.id === 'legacy_local' &&
          activeSpaceId !== 'legacy_local' &&
          getVisibleProjectMetasForSpace(projectsBySpaceId, space.id).length ===
            0
        ) &&
        (space.id === activeSpaceId ||
          !isDisposableBlankSpace(space, projectsBySpaceId))
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
