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

/**
 * GTM agent roles offered as presets in Add agent. A preset only fills the
 * form: the result is an ordinary custom worker (name, description, tools),
 * with `workerInfo.role` set so a Session header can name the role even
 * after the app language changes.
 *
 * The description becomes the worker's instructions, so it carries the GTM
 * rules: cite only research, never send. Tools are existing toolkits only;
 * neither preset gets a connector that can send. Connectors a Session uses
 * stay gated by the Space's approval mode.
 */

export type AgentRoleId = 'researcher' | 'writer';

/** A local toolkit, in the shape the Add agent tool picker selects. */
export interface AgentRoleTool {
  /** The integration key the tool picker lists it under. */
  key: string;
  name: string;
  /** The Brain toolkit that a custom worker gets. */
  toolkit: string;
}

export interface AgentRolePreset {
  id: AgentRoleId;
  /** `layout.json` key of the role name, also the worker's default name. */
  nameKey: string;
  /** `layout.json` key of the worker's description and instructions. */
  descriptionKey: string;
  tools: readonly AgentRoleTool[];
}

export const AGENT_ROLE_PRESETS: readonly AgentRolePreset[] = [
  {
    id: 'researcher',
    nameKey: 'layout.gtm-role-researcher',
    descriptionKey: 'layout.gtm-role-researcher-description',
    tools: [{ key: 'Search', name: 'Search', toolkit: 'search_toolkit' }],
  },
  {
    id: 'writer',
    nameKey: 'layout.gtm-role-writer',
    descriptionKey: 'layout.gtm-role-writer-description',
    tools: [
      { key: 'File Write', name: 'File Write', toolkit: 'file_write_toolkit' },
    ],
  },
];

export function agentRolePreset(
  id: string | null | undefined
): AgentRolePreset | null {
  return AGENT_ROLE_PRESETS.find((preset) => preset.id === id) ?? null;
}

/** The tool-picker items a preset selects, as Add agent stores them. */
export function agentRoleSelectedTools(preset: AgentRolePreset) {
  return preset.tools.map((tool) => ({
    id: 0,
    key: tool.key,
    name: tool.name,
    description: '',
    toolkit: tool.toolkit,
    isLocal: true,
  }));
}

/**
 * The roles that worked in a Session, in preset order: agents with at least
 * one assigned task whose name is a worker created from a preset.
 */
export function sessionAgentRoles(
  agents: readonly { name: string; tasks?: readonly unknown[] }[],
  workers: readonly {
    name: string;
    workerInfo?: { name?: string; role?: string };
  }[]
): AgentRoleId[] {
  const roleByName = new Map<string, string>();
  for (const worker of workers) {
    const role = worker.workerInfo?.role;
    if (!role) continue;
    roleByName.set(worker.name, role);
    if (worker.workerInfo?.name) roleByName.set(worker.workerInfo.name, role);
  }
  const worked = new Set<string>();
  for (const agent of agents) {
    if (!agent.tasks?.length) continue;
    const role = roleByName.get(agent.name);
    if (role) worked.add(role);
  }
  return AGENT_ROLE_PRESETS.map((preset) => preset.id).filter((id) =>
    worked.has(id)
  );
}
