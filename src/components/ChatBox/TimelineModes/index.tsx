// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { ChatTimelineDetailLevel } from '@/types/chatTimeline';
import type { SessionModeType } from '@/types/constants';

import { NarrativeTimeline } from './NarrativeTimeline';
import type { TimelineModeProps } from './shared';
import { TrajectoryTimeline } from './TrajectoryTimeline';

export interface TimelineModeRendererProps extends TimelineModeProps {
  detailLevel: ChatTimelineDetailLevel;
  sessionMode?: SessionModeType;
}

/**
 * Only the work band differs between modes. The user query, plan, interrupts,
 * artifacts, and final response are rendered identically by both renderers so
 * toggling never moves the row the reader was looking at.
 */
export function TimelineModeRenderer({
  detailLevel,
  sessionMode,
  ...props
}: TimelineModeRendererProps) {
  if (detailLevel === 'trajectory') return <TrajectoryTimeline {...props} />;
  return <NarrativeTimeline sessionMode={sessionMode} {...props} />;
}

export { CallRow } from './CallRow';
export { NarrativeTimeline } from './NarrativeTimeline';
export { TrajectoryTimeline } from './TrajectoryTimeline';
