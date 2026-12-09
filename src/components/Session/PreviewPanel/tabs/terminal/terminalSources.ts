// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * One terminal stream shown in the preview panel's terminal tab. Streams map
 * 1:1 to agent subtasks that produced command output (`AgentStep.TERMINAL`
 * events append to `TaskInfo.terminal`).
 */
export interface TerminalSource {
  /** Stable identity across turns: chat, turn task, and subtask ids. */
  id: string;
  /** Display name of the agent that ran the commands. */
  agentName: string;
  /** The subtask the commands ran for (may be empty on single-agent runs). */
  taskLabel: string;
  /**
   * Append-only output lines. The chat store mutates this array in place
   * (`addTerminal` pushes), so consumers must track a written count rather
   * than rely on array identity.
   */
  lines: string[];
  /**
   * `running` while the owning subtask is still executing (a started server
   * or long-running script); `idle` once it finished.
   */
  status: 'running' | 'idle';
}

/** The slice of a chat store's state the collector needs. */
export interface TerminalChatEntry {
  chatId: string;
  tasks: Record<string, { taskAssigning?: Agent[] } | undefined>;
}

const AGENT_TYPE_LABELS: Record<string, string> = {
  developer_agent: 'Developer Agent',
  browser_agent: 'Browser Agent',
  document_agent: 'Document Agent',
  multi_modal_agent: 'Multi Modal Agent',
  social_media_agent: 'Social Media Agent',
  single_agent: 'Single Agent',
};

/**
 * Flatten every subtask with terminal output across the project's chats into
 * an ordered list of streams. Entries are expected oldest-first (as returned
 * by `getAllChatStores`), so the last source is the most recent stream.
 */
export function collectTerminalSources(
  entries: TerminalChatEntry[]
): TerminalSource[] {
  const sources: TerminalSource[] = [];
  for (const { chatId, tasks } of entries) {
    for (const [taskId, task] of Object.entries(tasks)) {
      for (const agent of task?.taskAssigning ?? []) {
        for (const subtask of agent.tasks ?? []) {
          if (!subtask.terminal || subtask.terminal.length === 0) continue;
          sources.push({
            id: `${chatId}:${taskId}:${subtask.id}`,
            agentName:
              agent.name || AGENT_TYPE_LABELS[agent.type] || agent.type,
            taskLabel: (subtask.content || '').trim(),
            lines: subtask.terminal,
            status: subtask.status === 'running' ? 'running' : 'idle',
          });
        }
      }
    }
  }
  return sources;
}
