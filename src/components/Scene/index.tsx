// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import dusk from '@/assets/scene/dusk.webp';
import windowsLit from '@/assets/scene/windows-lit.webp';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useSceneOn } from '@/hooks/useSceneOn';
import { useSceneStore } from '@/store/sceneStore';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import './scene.css';

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

const isWindowVisible = () => document.visibilityState === 'visible';

const GLOW_PERIOD_MS = 5000;
const GLOW_STEP_MS = 250;

/**
 * The cabin's light. Its strength changes four times a second: a CSS animation
 * redraws at every frame, which takes 16% of a processor core on a computer
 * with no graphics card.
 */
function LitWindows({ glowing }: { glowing: boolean }) {
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const image = ref.current;
    if (!image || !glowing) return;
    let elapsed = 0;
    const timer = setInterval(() => {
      elapsed += GLOW_STEP_MS;
      const wave = Math.cos((elapsed / GLOW_PERIOD_MS) * 2 * Math.PI);
      image.style.opacity = (0.775 + 0.225 * wave).toFixed(3);
    }, GLOW_STEP_MS);
    return () => {
      clearInterval(timer);
      image.style.opacity = '';
    };
  }, [glowing]);

  return (
    <img
      ref={ref}
      src={windowsLit}
      alt=""
      draggable={false}
      className="scene-windows"
    />
  );
}

/** The dusk picture behind the window. Put it first in a `relative` window root. */
export function Scene() {
  const on = useSceneOn();
  const { placement, lit, covered } = useSceneStore();
  const windowVisible = useSyncExternalStore(
    subscribeToVisibility,
    isWindowVisible
  );
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  if (!on) return null;

  return (
    <div className="scene" data-placement={placement} aria-hidden>
      <div className="scene-picture">
        <img src={dusk} alt="" draggable={false} className="scene-dusk" />
        {lit ? (
          <LitWindows glowing={windowVisible && !covered && !reducedMotion} />
        ) : null}
      </div>
    </div>
  );
}
