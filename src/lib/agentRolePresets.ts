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
 * stay gated by the Space's approval mode; in an account Session the Brain
 * also holds every message to another person for a person's approval.
 */

import { SessionMode, type SessionModeType } from '@/types/constants';

export type AgentRoleId = 'researcher' | 'writer';

/**
 * A new Session starts as a team so the Researcher and Writer take part.
 * Single agent stays one click away in the composer's mode toggle.
 */
export const DEFAULT_NEW_SESSION_MODE: SessionModeType = SessionMode.WORKFORCE;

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

/** A worker made from a preset, as Add agent saves one. */
export function agentRoleWorker(
  preset: AgentRolePreset,
  t: (key: string) => string
): Agent {
  const name = t(preset.nameKey);
  const selectedTools = agentRoleSelectedTools(preset);
  return {
    tasks: [],
    agent_id: name,
    name,
    type: name as AgentNameType,
    log: [],
    tools: selectedTools.map((tool) => tool.name),
    activeWebviewIds: [],
    workerInfo: {
      name,
      description: t(preset.descriptionKey),
      tools: preset.tools.map((tool) => tool.toolkit),
      mcp_tools: { mcpServers: {} },
      selectedTools,
      role: preset.id,
    },
  };
}

/**
 * The workers with the Researcher and Writer added, as the default team.
 * Returns null when nothing is missing: a role already present, under any
 * name, or a worker that already has the role's name, is left as it is.
 */
export function workersWithDefaultTeam(
  workers: readonly Agent[],
  t: (key: string) => string
): Agent[] | null {
  const roles = new Set(workers.map((worker) => worker.workerInfo?.role));
  const names = new Set(workers.map((worker) => worker.name));
  const added = AGENT_ROLE_PRESETS.filter(
    (preset) => !roles.has(preset.id) && !names.has(t(preset.nameKey))
  ).map((preset) => agentRoleWorker(preset, t));
  return added.length > 0 ? [...workers, ...added] : null;
}

const DEFAULT_TEAM_ADDED_KEY = 'northgtm.defaultTeamAdded';

/**
 * Whether the default team was already added for this account. It is added
 * once, so a role the person removes stays removed; they can add it again
 * from the presets in Add agent.
 */
export function defaultTeamAdded(account: string): boolean {
  try {
    const raw = window.localStorage.getItem(DEFAULT_TEAM_ADDED_KEY);
    const accounts: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(accounts) && accounts.includes(account);
  } catch {
    return false;
  }
}

export function markDefaultTeamAdded(account: string): void {
  try {
    const raw = window.localStorage.getItem(DEFAULT_TEAM_ADDED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const accounts = Array.isArray(parsed) ? parsed : [];
    if (accounts.includes(account)) return;
    window.localStorage.setItem(
      DEFAULT_TEAM_ADDED_KEY,
      JSON.stringify([...accounts, account])
    );
  } catch {
    // Without storage the team is offered again next time; harmless.
  }
}

/**
 * Adds the Researcher and Writer to the account's workers the first time it
 * opens a new Session. Returns the new list, or null when nothing changed.
 */
export function addDefaultTeamOnce(
  account: string | null | undefined,
  workers: readonly Agent[],
  t: (key: string) => string
): Agent[] | null {
  if (!account || defaultTeamAdded(account)) return null;
  const next = workersWithDefaultTeam(workers, t);
  markDefaultTeamAdded(account);
  return next;
}
