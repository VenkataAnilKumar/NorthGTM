// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { createHost } from '@/host/createHost';
import { fetchOllamaModels } from '@/shared/ollama';

/** The models an Ollama server has, or null when it doesn't answer. */
export function listOllamaModels(
  url = 'http://localhost:11434',
  key = ''
): Promise<string[] | null> {
  const list: typeof fetchOllamaModels =
    createHost().electronAPI?.listOllamaModels ?? fetchOllamaModels;
  return list(url, key);
}
