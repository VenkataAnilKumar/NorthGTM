// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type {
  TimelineActionKind,
  TimelineCall,
} from '@/lib/projector/chat/presentation';
import { toolkitIconComponent } from '@/lib/toolkitIcons';
import {
  Bot,
  FilePenLine,
  FileSearch,
  Globe,
  ListChecks,
  MessageSquare,
  PencilLine,
  Search,
  SquareTerminal,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

const ACTION_ICONS: Record<TimelineActionKind, LucideIcon> = {
  search: Search,
  inspect: FileSearch,
  edit: PencilLine,
  write: FilePenLine,
  command: SquareTerminal,
  plan: ListChecks,
  message: MessageSquare,
  browse: Globe,
  subagent: Bot,
  generic: Wrench,
};

/** React performs only the final projection-category to icon match. */
export function actionIcon(kind: TimelineActionKind): LucideIcon {
  return ACTION_ICONS[kind];
}

/** A call leads with its toolkit's icon; unknown toolkits use the action. */
export function callIcon(
  call: Pick<TimelineCall, 'toolkitName' | 'actionKind'>
): LucideIcon {
  return toolkitIconComponent(call.toolkitName) ?? actionIcon(call.actionKind);
}
