// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { beforeEach, describe, expect, it } from 'vitest';
import {
  addDefaultTeamOnce,
  AGENT_ROLE_PRESETS,
  agentRolePreset,
  agentRoleSelectedTools,
  DEFAULT_NEW_SESSION_MODE,
  sessionAgentRoles,
  workersWithDefaultTeam,
} from './agentRolePresets';

// Toolkits a custom worker can really get (backend/app/agent/tools.py).
const CUSTOM_WORKER_TOOLKITS = new Set([
  'search_toolkit',
  'file_write_toolkit',
  'terminal_toolkit',
]);
// Toolkits that can send or post somewhere.
const SENDING_TOOLKITS = /gmail|slack|lark|twitter|whatsapp|linkedin|reddit/;

describe('agent role presets', () => {
  it('offers the Researcher, Writer and Analyst', () => {
    expect(AGENT_ROLE_PRESETS.map((preset) => preset.id)).toEqual([
      'researcher',
      'writer',
      'analyst',
    ]);
  });

  it('gives the Analyst the Terminal and File Write toolkits', () => {
    expect(agentRolePreset('analyst')).toEqual({
      id: 'analyst',
      nameKey: 'layout.gtm-role-analyst',
      descriptionKey: 'layout.gtm-role-analyst-description',
      tools: [
        { key: 'Terminal', name: 'Terminal', toolkit: 'terminal_toolkit' },
        {
          key: 'File Write',
          name: 'File Write',
          toolkit: 'file_write_toolkit',
        },
      ],
    });
  });

  it('use existing toolkits only, none that can send', () => {
    for (const preset of AGENT_ROLE_PRESETS) {
      for (const tool of preset.tools) {
        expect(CUSTOM_WORKER_TOOLKITS.has(tool.toolkit)).toBe(true);
        expect(tool.toolkit).not.toMatch(SENDING_TOOLKITS);
      }
    }
  });

  it('select tools the way the Add agent picker stores them', () => {
    const researcher = agentRolePreset('researcher');
    expect(researcher).not.toBeNull();
    expect(agentRoleSelectedTools(researcher!)).toEqual([
      {
        id: 0,
        key: 'Search',
        name: 'Search',
        description: '',
        toolkit: 'search_toolkit',
        isLocal: true,
      },
    ]);
    expect(agentRolePreset('reviewer')).toBeNull();
  });
});

describe('sessionAgentRoles', () => {
  const workers = [
    {
      name: 'Researcher',
      workerInfo: { name: 'Researcher', role: 'researcher' },
    },
    { name: 'Rédacteur', workerInfo: { name: 'Rédacteur', role: 'writer' } },
    { name: 'Helper', workerInfo: { name: 'Helper' } },
  ];

  it('names the preset roles that had tasks, in preset order', () => {
    expect(
      sessionAgentRoles(
        [
          { name: 'Rédacteur', tasks: [{}] },
          { name: 'Researcher', tasks: [{}] },
          { name: 'Helper', tasks: [{}] },
        ],
        workers
      )
    ).toEqual(['researcher', 'writer']);
  });

  it('leaves out roles without tasks and agents that are not presets', () => {
    expect(
      sessionAgentRoles(
        [
          { name: 'Researcher', tasks: [] },
          { name: 'Helper', tasks: [{}] },
        ],
        workers
      )
    ).toEqual([]);
  });
});

describe('default team', () => {
  const names: Record<string, string> = {
    'layout.gtm-role-researcher': 'Researcher',
    'layout.gtm-role-writer': 'Writer',
    'layout.gtm-role-researcher-description': 'Research rules',
    'layout.gtm-role-writer-description': 'Writing rules',
  };
  const t = (key: string) => names[key] ?? key;

  beforeEach(() => window.localStorage.clear());

  it('starts new Sessions as a team', () => {
    expect(DEFAULT_NEW_SESSION_MODE).toBe('workforce');
  });

  it('adds the Researcher and Writer as Add agent would save them', () => {
    const team = workersWithDefaultTeam([], t);
    expect(team?.map((worker) => worker.name)).toEqual([
      'Researcher',
      'Writer',
    ]);
    expect(team?.[0].workerInfo).toEqual({
      name: 'Researcher',
      description: 'Research rules',
      tools: ['search_toolkit'],
      mcp_tools: { mcpServers: {} },
      selectedTools: agentRoleSelectedTools(agentRolePreset('researcher')!),
      role: 'researcher',
    });
  });

  it('leaves a role that is already there, under any name', () => {
    const renamed = {
      ...workersWithDefaultTeam([], t)![1],
      name: 'Rédacteur',
    };
    const team = workersWithDefaultTeam([renamed], t);
    expect(team?.map((worker) => worker.name)).toEqual([
      'Rédacteur',
      'Researcher',
    ]);
    expect(workersWithDefaultTeam(team!, t)).toBeNull();
  });

  it('adds the team once per account', () => {
    expect(addDefaultTeamOnce('a@example.com', [], t)).toHaveLength(2);
    // Removed later: not added back.
    expect(addDefaultTeamOnce('a@example.com', [], t)).toBeNull();
    expect(addDefaultTeamOnce('b@example.com', [], t)).toHaveLength(2);
    expect(addDefaultTeamOnce(null, [], t)).toBeNull();
  });
});
