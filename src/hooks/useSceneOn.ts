// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useAuthStore } from '@/store/authStore';
import { useSyncExternalStore } from 'react';

const HIGH_CONTRAST = ['(forced-colors: active)', '(prefers-contrast: more)'];

function subscribe(onChange: () => void) {
  const queries = HIGH_CONTRAST.map((query) => window.matchMedia(query));
  queries.forEach((query) => query.addEventListener('change', onChange));
  return () =>
    queries.forEach((query) => query.removeEventListener('change', onChange));
}

const isHighContrast = () =>
  HIGH_CONTRAST.some((query) => window.matchMedia(query).matches);

/** Whether the scene shows: the person's switch, unless the system asks for high contrast. */
export function useSceneOn(): boolean {
  const enabled = useAuthStore((state) => state.sceneEnabled);
  const highContrast = useSyncExternalStore(subscribe, isHighContrast);
  return enabled && !highContrast;
}
