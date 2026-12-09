// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  CODE_FONT_FAMILY,
  READ_ONLY_CODE_OPTIONS,
  codeThemeForAppearance,
  languageForPath,
  registerCodeThemes,
} from '@/lib/codePresentation';
import { ensureMonacoWorkers } from '@/lib/monacoWorkers';
import loader from '@monaco-editor/loader';
import { Editor } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import { useMemo } from 'react';
import type { SourceCodeViewerProps } from './SourceCodeViewer';

ensureMonacoWorkers();
loader.config({ monaco });
registerCodeThemes(monaco);

export default function MonacoSourceCodeViewer({
  value,
  path,
  appearance,
  ariaLabel,
}: SourceCodeViewerProps) {
  const language = useMemo(
    () => languageForPath(path, monaco.languages.getLanguages()),
    [path]
  );
  const options = useMemo(
    () => ({ ...READ_ONLY_CODE_OPTIONS, ariaLabel: ariaLabel || path }),
    [ariaLabel, path]
  );

  return (
    <div
      className="code-editor-surface file-source-surface h-full min-h-0 w-full"
      style={
        {
          '--code-font-family': CODE_FONT_FAMILY,
        } as React.CSSProperties
      }
    >
      <Editor
        height="100%"
        value={value}
        language={language}
        theme={codeThemeForAppearance(appearance)}
        options={options}
        loading={
          <div className="h-full w-full animate-pulse bg-ds-neutral-subtle-default" />
        }
      />
    </div>
  );
}
