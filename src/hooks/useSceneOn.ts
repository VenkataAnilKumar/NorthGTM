// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useAuthStore } from '@/store/authStore';

/** Whether the scene shows: the person's switch, unless the system asks for high contrast. */
export function useSceneOn(): boolean {
  const enabled = useAuthStore((state) => state.sceneEnabled);
  const forcedColors = useMediaQuery('(forced-colors: active)');
  const moreContrast = useMediaQuery('(prefers-contrast: more)');
  return enabled && !forcedColors && !moreContrast;
}
