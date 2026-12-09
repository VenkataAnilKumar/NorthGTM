// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/** Default workflow agents shown before / alongside task assignment (same data as WorkFlow). */
export const BASE_WORKFLOW_AGENTS: Agent[] = [
  {
    tasks: [],
    agent_id: 'developer_agent',
    tools: ['Human Toolkit', 'Terminal Toolkit', 'Note Taking Toolkit'],
    name: 'Developer Agent',
    type: 'developer_agent',
    log: [],
    activeWebviewIds: [],
  },
  {
    tasks: [],
    agent_id: 'browser_agent',
    name: 'Browser Agent',
    type: 'browser_agent',
    tools: [
      'Search Toolkit',
      'Browser Toolkit',
      'Human Toolkit',
      'Note Taking Toolkit',
      'Terminal Toolkit',
    ],
    log: [],
    activeWebviewIds: [],
  },
  {
    tasks: [],
    tools: [
      'Video Downloader Toolkit',
      'Audio Analysis Toolkit',
      'Screenshot Toolkit',
      'Open AI Image Toolkit',
      'Human Toolkit',
      'Terminal Toolkit',
      'Note Taking Toolkit',
      'Search Toolkit',
    ],
    agent_id: 'multi_modal_agent',
    name: 'Multi Modal Agent',
    type: 'multi_modal_agent',
    log: [],
    activeWebviewIds: [],
  },
  {
    tasks: [],
    agent_id: 'document_agent',
    name: 'Document Agent',
    tools: [
      'File Write Toolkit',
      'Pptx Toolkit',
      'Human Toolkit',
      'Mark It Down Toolkit',
      'Excel Toolkit',
      'Note Taking Toolkit',
      'Terminal Toolkit',
      'Google Drive Mcp Toolkit',
    ],
    type: 'document_agent',
    log: [],
    activeWebviewIds: [],
  },
];
