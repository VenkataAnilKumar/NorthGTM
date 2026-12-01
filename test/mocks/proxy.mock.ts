// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import { vi } from 'vitest';

// Mock API calls for both relative and alias paths
const mockImplementation = {
  fetchPost: vi.fn((url, _data) => {
    if (url.includes('/task/')) {
      return Promise.resolve({ success: true });
    }
    return Promise.resolve({});
  }),
  fetchPut: vi.fn(() => Promise.resolve({ success: true })),
  getBaseURL: vi.fn(() => Promise.resolve('http://localhost:8000')),
  proxyFetchPost: vi.fn((url, _data) => {
    // Mock history creation
    if (url.includes('/chat/history')) {
      return Promise.resolve({ id: 'history-' + Date.now() });
    }
    // Mock provider info
    if (url.includes('/providers')) {
      return Promise.resolve({ items: [] });
    }
    return Promise.resolve({});
  }),
  proxyFetchPut: vi.fn(() => Promise.resolve({ success: true })),
  proxyFetchGet: vi.fn((url, _params) => {
    // Mock user key
    if (url.includes('/user/key')) {
      return Promise.resolve({
        value: 'test-api-key',
        api_url: 'https://api.openai.com',
      });
    }
    // Mock providers
    if (url.includes('/providers')) {
      return Promise.resolve({ items: [] });
    }
    // Mock privacy settings
    if (url.includes('/user/privacy')) {
      return Promise.resolve({
        dataCollection: true,
        analytics: true,
        marketing: true,
      });
    }
    // Mock configs
    if (url.includes('/configs')) {
      return Promise.resolve([]);
    }
    // Mock snapshots - return empty array to prevent the error
    if (url.includes('/chat/snapshots')) {
      return Promise.resolve([]);
    }
    return Promise.resolve({});
  }),
  uploadFile: vi.fn(),
  fetchDelete: vi.fn(),
  // Brain reads made while admitting a run: capability probe and per-Project
  // execution route. These fixtures use the legacy (non-durable) route.
  fetchGet: vi.fn((url: string) => {
    if (url === '/executions/capabilities') {
      return Promise.resolve({ local_single_session: false });
    }
    if (url.endsWith('/execution-route')) {
      return Promise.resolve({
        project_id: decodeURIComponent(url.split('/')[2]),
        route: 'legacy',
      });
    }
    return Promise.resolve({});
  }),
  waitForBackendReady: vi.fn(() => Promise.resolve(true)),
  // Mirrors the real transport: resolve the URL, then hand the stream to
  // fetchEventSource (mocked by sse.mock).
  sseTransport: vi.fn(async (options: any) => {
    const { fetchEventSource } = await import('@microsoft/fetch-event-source');
    const url = /^https?:\/\//.test(options.url)
      ? options.url
      : `http://localhost:8000${options.url}`;
    await fetchEventSource(url, {
      method: options.method || 'POST',
      signal: options.signal,
      body:
        typeof options.body === 'string'
          ? options.body
          : options.body
            ? JSON.stringify(options.body)
            : undefined,
      onmessage: (event: any) => {
        if (!options.signal?.aborted) return options.onmessage(event);
      },
      onopen: async (response: any) => options.onopen?.(response),
      onerror: (error: any) => options.onerror?.(error),
      onclose: () => options.onclose?.(),
    } as any);
  }),
};

// Mock both relative and alias paths
vi.mock('../../src/api/http', () => mockImplementation);
vi.mock('@/api/http', () => mockImplementation);

// Export the mocked functions for use in tests
export const { proxyFetchGet, proxyFetchPost, fetchPost } = mockImplementation;
