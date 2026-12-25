// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { createHost } from '@/host/createHost';
import { listLocalOllamaModels, listOllamaModels } from '@/service/ollama';
import { fetchOllamaModels } from '@/shared/ollama';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/host/createHost');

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
    expect(await fetchOllamaModels(url, '', 1000)).toEqual(['qwen2.5:7b']);
    expect(await fetchOllamaModels(url, 'k', 1000)).toEqual(['qwen2.5:7b']);
    expect(seen).toEqual(['/api/tags', undefined, '/api/tags', 'Bearer k']);
  });

  it('returns null when nothing, or something else, answers', async () => {
    const url = await serve((_request, response) => response.end('<html>'));
    expect(await fetchOllamaModels(url, '', 1000)).toBeNull();
    server!.close();
    expect(await fetchOllamaModels('http://127.0.0.1:1', '', 1000)).toBeNull();
  });

  it('waits as long as it was told to', async () => {
    const url = await serve((_request, response) =>
      setTimeout(() => response.end('{"models":[]}'), 300)
    );
    expect(await fetchOllamaModels(url, '', 100)).toBeNull();
    expect(await fetchOllamaModels(url, '', 5000)).toEqual([]);
  });

  it('waits longer for another computer than for this one', async () => {
    const list = vi.fn(async () => []);
    vi.mocked(createHost).mockReturnValue({
      electronAPI: { listOllamaModels: list },
    } as unknown as ReturnType<typeof createHost>);
    await listLocalOllamaModels();
    await listOllamaModels('http://studio:11434', 'k');
    expect(list.mock.calls).toEqual([
      ['http://localhost:11434', '', 2000],
      ['http://studio:11434', 'k', 60_000],
    ]);
  });
});
