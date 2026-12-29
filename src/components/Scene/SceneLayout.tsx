// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DsText } from '@/components/ui/ds-text';
import type { ReactNode, Ref } from 'react';
import './scene.css';

/**
 * A page on the full scene: a headline and text on the left and one card on the right, or
 * the card under the text when the page is narrow. Set the scene to `full`
 * with `useScene`.
 */
export function SceneLayout({
  title,
  titleRef,
  text,
  card,
}: {
  title: ReactNode;
  /** The headline takes focus when the page opens. */
  titleRef: Ref<HTMLHeadingElement>;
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
          {/* DsText does not forward refs, so the focusable heading wraps it. */}
          <h1 ref={titleRef} tabIndex={-1} className="m-0 outline-none">
            <DsText
              as="span"
              serif
              role="page"
              className="flex flex-col text-ds-ink-default-default @min-[960px]:!text-ds-text-display"
            >
              {title}
            </DsText>
          </h1>
          {text}
        </div>
        <div className="relative flex max-h-full min-h-0 w-full flex-col self-start @min-[960px]:max-w-[540px]">
          {card}
        </div>
      </div>
    </div>
  );
}
