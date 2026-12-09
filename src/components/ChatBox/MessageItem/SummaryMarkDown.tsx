// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { MarkDown } from './MarkDown';

/** Legacy import kept for compatibility; summaries now use the same GitHub-
 * style renderer as every other assistant response. */
export const SummaryMarkDown = ({
  content,
  speed = 15,
  onTyping,
  enableTypewriter = true,
}: {
  content: string;
  speed?: number;
  onTyping?: () => void;
  enableTypewriter?: boolean;
}) => (
  <MarkDown
    content={content}
    speed={speed}
    onTyping={onTyping}
    enableTypewriter={enableTypewriter}
    profile="conversation"
  />
);
