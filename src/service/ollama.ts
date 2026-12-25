// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { createHost } from '@/host/createHost';
import { fetchOllamaModels } from '@/shared/ollama';

const LOCAL_TIMEOUT_MS = 2000;
// Another computer can be asleep, or far away.
const REMOTE_TIMEOUT_MS = 60_000;

const list: typeof fetchOllamaModels = (url, key, timeoutMs) =>
  (createHost().electronAPI?.listOllamaModels ?? fetchOllamaModels)(
    url,
    key,
    timeoutMs
  );

/** The models of Ollama on this computer, or null when it isn't running. */
export const listLocalOllamaModels = () =>
  list('http://localhost:11434', '', LOCAL_TIMEOUT_MS);

/** The models an Ollama server has, or null when it doesn't answer. */
export const listOllamaModels = (url: string, key: string) =>
  list(url, key, REMOTE_TIMEOUT_MS);
