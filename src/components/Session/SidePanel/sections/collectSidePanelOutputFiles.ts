// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Output files from agent runs can arrive from multiple places:
 * `taskAssigning[].tasks[].fileList` for WRITE_FILE events, `messages[].fileList`
 * for final-summary extraction, the durable Artifact manifest, and
 * occasionally task-level mirrors.
 * The chat task's top-level `fileList` is not kept in sync, so SidePanel
 * must aggregate every known source.
 */
import { isVisibleAgentFile } from '@/lib/agentFileFilters';

type SidePanelOutputTask = {
  taskAssigning?: Agent[];
  taskInfo?: TaskInfo[];
  taskRunning?: TaskInfo[];
  fileList?: FileInfo[];
  artifactManifestFiles?: FileInfo[];
  messages?: Pick<Message, 'fileList'>[];
};

function outputFileSources(
  task: SidePanelOutputTask | null | undefined
): FileInfo[][] {
  if (!task) return [];
  return [
    task.artifactManifestFiles ?? [],
    task.fileList ?? [],
    ...(task.taskAssigning ?? []).flatMap((agent) =>
      (agent.tasks ?? []).map((assignedTask) => assignedTask.fileList ?? [])
    ),
    ...(task.taskInfo ?? []).map((plannedTask) => plannedTask.fileList ?? []),
    ...(task.taskRunning ?? []).map(
      (runningTask) => runningTask.fileList ?? []
    ),
    ...(task.messages ?? []).map((message) => message.fileList ?? []),
  ];
}

function fileInfoDedupKey(f: FileInfo): string {
  const rel = (f.relativePath ?? '').trim();
  if (rel) return rel;
  const p = (f.path ?? '').trim();
  if (p) return p;
  return (f.name ?? '').trim();
}

export function mergeSidePanelOutputFiles(
  ...sources: FileInfo[][]
): FileInfo[] {
  const seen = new Set<string>();
  const out: FileInfo[] = [];
  for (const f of sources.flat()) {
    if (!isVisibleAgentFile(f)) continue;
    const k = fileInfoDedupKey(f);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(f);
  }
  return out;
}

export function collectSidePanelOutputFiles(
  task: SidePanelOutputTask | null | undefined
): FileInfo[] {
  return mergeSidePanelOutputFiles(...outputFileSources(task));
}

/**
 * A stable signal for filesystem refreshes. Unlike the displayed list, this
 * intentionally keeps duplicate references: writing the same path twice is a
 * meaningful change even though the UI still shows a single file row.
 */
export function getSidePanelOutputFilesRevision(
  task: SidePanelOutputTask | null | undefined
): string {
  return JSON.stringify(
    outputFileSources(task).map((files) =>
      files.map((file) => [
        file.relativePath ?? '',
        file.path ?? '',
        file.name ?? '',
        file.size ?? null,
        file.modifiedAt ?? null,
        file.artifactChange ?? '',
      ])
    )
  );
}
