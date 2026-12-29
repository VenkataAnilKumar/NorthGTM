// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useLayoutEffect } from 'react';
import { create } from 'zustand';

/** What the page in front asks of the scene. */
export interface SceneView {
  /** `frame`: the page's sheet covers it. `full`: the page sits on it. */
  placement: 'frame' | 'full';
  /** At least one account is being researched in the Space. */
  lit: boolean;
  /** The cabin is scrolled out of sight, so its light can stop. */
  covered: boolean;
}

const FRAME: SceneView = { placement: 'frame', lit: false, covered: false };

export const useSceneStore = create<SceneView>(() => FRAME);

/** Sets the scene while the page is mounted. Without a page it's the frame. */
export function useScene({
  placement = 'frame',
  lit = false,
  covered = false,
}: Partial<SceneView>) {
  useLayoutEffect(() => {
    const view: SceneView = { placement, lit, covered };
    useSceneStore.setState(view);
    return () => useSceneStore.setState(FRAME);
  }, [placement, lit, covered]);
}
