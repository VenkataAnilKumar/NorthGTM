// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type * as monaco from 'monaco-editor';

/**
 * Release a DiffEditor model pair in the order required by Monaco 0.52+.
 *
 * @monaco-editor/react 4.7 disposes the text models before its widget. Monaco
 * rejects that ordering because the widget is still subscribed to the models.
 * Detaching the pair first lets the wrapper dispose its widget afterward while
 * keeping model ownership explicit and leak-free here.
 */
export function releaseDiffEditorModels(
  editor: Pick<monaco.editor.IStandaloneDiffEditor, 'getModel' | 'setModel'>
): void {
  const models = editor.getModel();
  editor.setModel(null);
  if (!models) return;

  for (const model of [models.original, models.modified]) {
    if (!model.isDisposed() && !model.isAttachedToEditor()) model.dispose();
  }
}
