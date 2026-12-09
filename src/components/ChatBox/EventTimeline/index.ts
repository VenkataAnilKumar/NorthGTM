// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export { groupRepeatedToolCalls } from './activityGrouping';
export type {
  ChatTimelineDisplayRow,
  PresentedToolCall,
  RepeatedToolCallGroupRow,
} from './activityGrouping';
export { EventRenderer } from './EventRenderer';
export type { EventRendererProps } from './EventRenderer';
export {
  EventRendererBoundary,
  type EventRendererErrorDetails,
  type EventRendererErrorHandler,
} from './EventRendererBoundary';
export { EventTimeline } from './EventTimeline';
export type { EventTimelineProps } from './EventTimeline';
export {
  chatTimelineDetailLevels,
  createChatTimelinePresentationPolicyRegistry,
  defaultChatTimelinePresentationPolicyRegistry,
  resolveChatTimelinePresentation,
} from './presentationPolicy';
export type {
  ChatTimelineDetailLevel,
  ChatTimelinePresentationPolicy,
  ChatTimelinePresentationPolicyContext,
  ChatTimelinePresentationPolicyRegistry,
  ResolvedChatTimelinePresentation,
} from './presentationPolicy';
export {
  createEventRendererRegistry,
  createEventTypeRendererRegistry,
  defaultEventRendererRegistry,
  defaultEventTypeRendererRegistry,
} from './rendererRegistry';
export type {
  ChatProjectionNodeKind,
  ChatProjectionNodeOfKind,
  EventRendererComponent,
  EventRendererRegistry,
  EventTypeRendererRegistry,
} from './rendererRegistry';
export { RepeatedToolCallGroup } from './RepeatedToolCallGroup';
export { UnknownEventFallback } from './UnknownEventFallback';
