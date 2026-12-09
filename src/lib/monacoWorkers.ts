// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';

/**
 * Language-service workers Monaco may request. We don't bundle them, so each
 * gets a no-op worker: diagnostics/completions for those languages stay off,
 * but Monaco never throws for a missing worker.
 */
const LANGUAGE_WORKER_LABELS = new Set([
  'json',
  'css',
  'scss',
  'less',
  'html',
  'handlebars',
  'razor',
  'typescript',
  'javascript',
]);

function noopWorker(): Worker {
  return new Worker(
    URL.createObjectURL(
      new Blob([`self.onmessage = function () {};`], {
        type: 'application/javascript',
      })
    )
  );
}

/**
 * Install Monaco's worker environment. The base editor worker is real (it
 * computes diffs — the DiffEditor never renders changes without it); language
 * workers are no-ops. Safe to call repeatedly; every Monaco entry point should
 * call it before creating an editor so the last-loaded module can't downgrade
 * the environment.
 */
export function ensureMonacoWorkers(): void {
  (globalThis as { MonacoEnvironment?: unknown }).MonacoEnvironment = {
    getWorker(_moduleId: string, label: string): Worker {
      if (LANGUAGE_WORKER_LABELS.has(label)) return noopWorker();
      return new EditorWorker();
    },
  };
}
