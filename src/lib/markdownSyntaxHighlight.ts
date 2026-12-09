// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  codeThemeForAppearance,
  registerCodeThemes,
} from '@/lib/codePresentation';
import * as monaco from 'monaco-editor';

function resolveLanguage(language: string): string | null {
  const aliases: Record<string, string> = {
    bash: 'shell',
    csharp: 'csharp',
    cs: 'csharp',
    html: 'html',
    js: 'javascript',
    jsx: 'javascript',
    md: 'markdown',
    py: 'python',
    rb: 'ruby',
    sh: 'shell',
    ts: 'typescript',
    tsx: 'typescript',
    yml: 'yaml',
  };
  const candidate = aliases[language] ?? language;
  const match = monaco.languages
    .getLanguages()
    .find(
      (item) =>
        item.id.toLowerCase() === candidate ||
        item.aliases?.some((alias) => alias.toLowerCase() === candidate)
    );
  return match?.id ?? null;
}

/** Lazily loaded only after a streaming Markdown response becomes stable. */
export async function highlightMarkdownCode(
  source: string,
  requestedLanguage: string,
  appearance: string
): Promise<string | null> {
  const language = resolveLanguage(requestedLanguage);
  if (!language) return null;
  registerCodeThemes(monaco);
  monaco.editor.setTheme(codeThemeForAppearance(appearance));
  return monaco.editor.colorize(source, language, { tabSize: 2 });
}
