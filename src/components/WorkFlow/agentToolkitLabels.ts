// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

const agentToolkits: Record<string, string[]> = {
  developer_agent: ['# Terminal & Shell ', '# Screen Capture '],
  browser_agent: ['# Web Browser ', '# Search Engines '],
  multi_modal_agent: [
    '# Image Analysis ',
    '# Video Processing ',
    '# Audio Processing ',
    '# Image Generation ',
  ],
  document_agent: [
    '# File Management ',
    '# Data Processing ',
    '# Document Creation ',
  ],
};

/**
 * Toolkit label strings shown on workflow nodes and folded workforce cards.
 * Mirrors `node.tsx` logic.
 */
export function getAgentToolkitLabels(
  agent: Pick<Agent, 'type' | 'tools'> | undefined
): string[] {
  const customToolkits =
    agent?.tools
      ?.map((tool) => (tool ? '# ' + String(tool).replace(/_/g, ' ') : ''))
      .filter(Boolean) || [];
  const preset =
    agent?.type && agentToolkits[agent.type]
      ? agentToolkits[agent.type]
      : undefined;
  return (
    preset ?? (customToolkits.length > 0 ? customToolkits : ['No Toolkits'])
  );
}
