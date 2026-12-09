// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { ChatProjectionNode } from '@/lib/projector/chat';

import {
  EventRendererBoundary,
  type EventRendererErrorHandler,
} from './EventRendererBoundary';
import type { ChatTimelineDetailLevel } from './presentationPolicy';
import {
  defaultEventRendererRegistry,
  defaultEventTypeRendererRegistry,
  resolveEventRenderer,
  type EventRendererRegistry,
  type EventTypeRendererRegistry,
} from './rendererRegistry';
import { UnknownEventFallback } from './UnknownEventFallback';

interface EventRendererProps {
  detailLevel?: ChatTimelineDetailLevel;
  eventTypeRegistry?: EventTypeRendererRegistry;
  node: ChatProjectionNode;
  onRendererError?: EventRendererErrorHandler;
  registry?: EventRendererRegistry;
}

export function EventRenderer({
  detailLevel = 'trajectory',
  eventTypeRegistry = defaultEventTypeRendererRegistry,
  node,
  onRendererError,
  registry = defaultEventRendererRegistry,
}: EventRendererProps) {
  const Renderer = resolveEventRenderer(registry, node, eventTypeRegistry);
  if (!Renderer) {
    return <UnknownEventFallback node={node} reason="missing-renderer" />;
  }

  const resetKey = `${node.id}:${node.kind}:${node.eventId}:${node.runSequence}:${node.eventType}:${detailLevel}`;

  return (
    <EventRendererBoundary
      details={{ nodeId: node.id, nodeKind: node.kind }}
      fallback={<UnknownEventFallback node={node} reason="renderer-error" />}
      onError={onRendererError}
      resetKey={resetKey}
    >
      <Renderer detailLevel={detailLevel} node={node} />
    </EventRendererBoundary>
  );
}

export type { EventRendererProps };
