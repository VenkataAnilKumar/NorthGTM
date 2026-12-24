// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { fetchOllamaModels } from '@/shared/ollama';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';

let server: http.Server | null = null;
const serve = (answer: http.RequestListener) =>
  new Promise<string>((resolve) => {
    server = http.createServer(answer).listen(0, '127.0.0.1', () => {
      const { port } = server!.address() as AddressInfo;
      resolve(`http://127.0.0.1:${port}`);
    });
  });

describe('asking Ollama for its models', () => {
  afterEach(() => {
    server?.closeAllConnections();
    server?.close();
  });

  it('returns their names and sends a key only when there is one', async () => {
    const seen: Array<string | undefined> = [];
    const url = await serve(({ headers, url: path }, response) => {
      seen.push(path, headers.authorization);
      response.end(JSON.stringify({ models: [{ name: 'qwen2.5:7b' }] }));
    });
    expect(await fetchOllamaModels(url, '')).toEqual(['qwen2.5:7b']);
    expect(await fetchOllamaModels(url, 'k')).toEqual(['qwen2.5:7b']);
    expect(seen).toEqual(['/api/tags', undefined, '/api/tags', 'Bearer k']);
  });

  it('returns null when nothing, or something else, answers', async () => {
    const url = await serve((_request, response) => response.end('<html>'));
    expect(await fetchOllamaModels(url, '')).toBeNull();
    server!.close();
    expect(await fetchOllamaModels('http://127.0.0.1:1', '')).toBeNull();
  });

  it('gives up after 2 seconds', async () => {
    const url = await serve(() => undefined);
    const started = Date.now();
    expect(await fetchOllamaModels(url, '')).toBeNull();
    expect(Date.now() - started).toBeLessThan(3000);
  });
});
