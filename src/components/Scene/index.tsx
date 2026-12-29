// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import dusk from '@/assets/scene/dusk.webp';
import windowsLit from '@/assets/scene/windows-lit.webp';
import { useSceneOn } from '@/hooks/useSceneOn';
import { useSceneStore } from '@/store/sceneStore';
import { useSyncExternalStore } from 'react';
import './scene.css';

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

const isWindowVisible = () => document.visibilityState === 'visible';

/** The dusk picture behind the window. Put it first in a `relative` window root. */
export function Scene() {
  const on = useSceneOn();
  const { placement, lit, covered } = useSceneStore();
  const windowVisible = useSyncExternalStore(
    subscribeToVisibility,
    isWindowVisible
  );
  if (!on) return null;

  return (
    <div className="scene" data-placement={placement} aria-hidden>
      <div className="scene-picture">
        <img src={dusk} alt="" draggable={false} className="scene-dusk" />
        {lit ? (
          <img
            src={windowsLit}
            alt=""
            draggable={false}
            className="scene-windows"
            data-glow={windowVisible && !covered ? '' : undefined}
          />
        ) : null}
      </div>
    </div>
  );
}
