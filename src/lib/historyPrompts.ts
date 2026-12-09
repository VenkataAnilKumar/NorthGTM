// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export type HistoryTaskPromptLike = {
  task_id?: string | null;
  question?: string | null;
};

export const buildTaskQuestionsById = (
  tasks?: HistoryTaskPromptLike[] | null
): Record<string, string> => {
  const result: Record<string, string> = {};
  for (const task of tasks ?? []) {
    if (!task?.task_id || !task.question) continue;
    result[task.task_id] = task.question;
  }
  return result;
};
