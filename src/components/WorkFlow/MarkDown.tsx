// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { MarkDown as SharedMarkDown } from '@/components/ChatBox/MessageItem/MarkDown';

/**
 * Compact compatibility wrapper for tool calls, trajectories, and workflow
 * details. Keeping one renderer means code blocks, tables, sanitization, and
 * theme behavior no longer drift between chat and diagnostic surfaces.
 */
export const MarkDown = ({
  content,
  speed = 15,
  onTyping,
  enableTypewriter = true,
}: {
  content: string;
  speed?: number;
  onTyping?: () => void;
  enableTypewriter?: boolean;
  /** @deprecated The compact profile now owns its typography. */
  pTextSize?: string;
  /** @deprecated The compact profile now owns its list spacing. */
  olPadding?: string;
}) => (
  <SharedMarkDown
    content={content}
    speed={speed}
    onTyping={onTyping}
    enableTypewriter={enableTypewriter}
    profile="compact"
  />
);
