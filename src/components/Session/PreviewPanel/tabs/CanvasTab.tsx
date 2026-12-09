// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  addEdge,
  Background,
  BackgroundVariant,
  type Connection,
  Controls,
  type Edge,
  MiniMap,
  type Node,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useCallback } from 'react';

const INITIAL_NODES: Node[] = [
  {
    id: 'start',
    type: 'input',
    position: { x: 0, y: 40 },
    data: { label: 'Start' },
  },
  {
    id: 'idea',
    position: { x: 220, y: 160 },
    data: { label: 'Idea' },
  },
];

const INITIAL_EDGES: Edge[] = [
  { id: 'start-idea', source: 'start', target: 'idea' },
];

function CanvasFlow() {
  const [nodes, , onNodesChange] = useNodesState(INITIAL_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState(INITIAL_EDGES);

  const onConnect = useCallback(
    (connection: Connection) => setEdges((eds) => addEdge(connection, eds)),
    [setEdges]
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      fitView
      proOptions={{ hideAttribution: true }}
      className="bg-ds-neutral-default-default"
    >
      <Background variant={BackgroundVariant.Dots} gap={16} size={1} />
      <MiniMap pannable zoomable className="!bg-ds-neutral-subtle-default" />
      <Controls />
    </ReactFlow>
  );
}

/**
 * Free-form React Flow canvas. Each canvas tab keeps its own flow state in its
 * own ReactFlowProvider so it stays isolated from the workspace workflow graph.
 */
export function CanvasTab() {
  return (
    <div className="h-full min-h-0 w-full overflow-hidden">
      <ReactFlowProvider>
        <CanvasFlow />
      </ReactFlowProvider>
    </div>
  );
}

export default CanvasTab;
