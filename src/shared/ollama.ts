// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

const OLLAMA_CHECK_TIMEOUT_MS = 2000;

/**
 * Asks an Ollama server for the models it has; null when it doesn't answer.
 * The desktop app runs this in its main process, because Ollama refuses the
 * installed app's page.
 */
export async function fetchOllamaModels(
  url: string,
  key: string
): Promise<string[] | null> {
  try {
    const response = await fetch(`${url}/api/tags`, {
      headers: key ? { Authorization: `Bearer ${key}` } : undefined,
      signal: AbortSignal.timeout(OLLAMA_CHECK_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const { models } = (await response.json()) as {
      models?: Array<{ name: string }>;
    };
    return (models ?? []).map(({ name }) => name);
  } catch {
    return null;
  }
}
