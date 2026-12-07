// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import { describe, expect, it } from 'vitest';
import {
  AGENT_ROLE_PRESETS,
  agentRolePreset,
  agentRoleSelectedTools,
  sessionAgentRoles,
} from './agentRolePresets';

// Toolkits a custom worker can really get (backend/app/agent/tools.py).
const CUSTOM_WORKER_TOOLKITS = new Set([
  'search_toolkit',
  'file_write_toolkit',
]);
// Toolkits that can send or post somewhere.
const SENDING_TOOLKITS = /gmail|slack|lark|twitter|whatsapp|linkedin|reddit/;

describe('agent role presets', () => {
  it('offers the Researcher and Writer', () => {
    expect(AGENT_ROLE_PRESETS.map((preset) => preset.id)).toEqual([
      'researcher',
      'writer',
    ]);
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
    expect(agentRolePreset('analyst')).toBeNull();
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
