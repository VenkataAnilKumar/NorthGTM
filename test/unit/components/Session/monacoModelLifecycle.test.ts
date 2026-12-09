// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { releaseDiffEditorModels } from '@/components/Session/PreviewPanel/tabs/review/monacoModelLifecycle';
import type * as monaco from 'monaco-editor';
import { describe, expect, it, vi } from 'vitest';

function model(
  label: string,
  calls: string[],
  attached = false
): monaco.editor.ITextModel {
  return {
    isDisposed: () => false,
    isAttachedToEditor: () => attached,
    dispose: vi.fn(() => calls.push(`dispose:${label}`)),
  } as unknown as monaco.editor.ITextModel;
}

describe('releaseDiffEditorModels', () => {
  it('detaches the widget before disposing its unshared models', () => {
    const calls: string[] = [];
    const original = model('original', calls);
    const modified = model('modified', calls);
    const editor = {
      getModel: () => ({ original, modified }),
      setModel: vi.fn((value) => calls.push(`set:${String(value)}`)),
    } as unknown as Pick<
      monaco.editor.IStandaloneDiffEditor,
      'getModel' | 'setModel'
    >;

    releaseDiffEditorModels(editor);

    expect(calls).toEqual(['set:null', 'dispose:original', 'dispose:modified']);
  });

  it('does not dispose a model still shared with another editor', () => {
    const calls: string[] = [];
    const original = model('original', calls, true);
    const modified = model('modified', calls);
    const editor = {
      getModel: () => ({ original, modified }),
      setModel: vi.fn(),
    } as unknown as Pick<
      monaco.editor.IStandaloneDiffEditor,
      'getModel' | 'setModel'
    >;

    releaseDiffEditorModels(editor);

    expect(original.dispose).not.toHaveBeenCalled();
    expect(modified.dispose).toHaveBeenCalledOnce();
  });
});
