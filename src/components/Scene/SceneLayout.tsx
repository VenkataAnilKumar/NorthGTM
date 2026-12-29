// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { ReactNode } from 'react';
import './scene.css';

/**
 * A page on the full scene: text on the left and one card on the right, or
 * the card under the text when the page is narrow. Set the scene to `full`
 * with `useScene`.
 */
export function SceneLayout({
  text,
  card,
}: {
  text: ReactNode;
  card: ReactNode;
}) {
  return (
    <div className="scene-page scrollbar-always-visible @container min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
      <div className="box-border flex flex-col gap-ds-32 p-ds-32 @min-[960px]:h-full @min-[960px]:flex-row @min-[960px]:justify-between">
        <div
          data-frame
          className="scene-text flex min-w-0 flex-col items-start gap-ds-16 self-start @min-[960px]:max-w-[480px]"
        >
          {text}
        </div>
        <div className="relative flex max-h-full min-h-0 w-full flex-col self-start @min-[960px]:max-w-[540px]">
          {card}
        </div>
      </div>
    </div>
  );
}
