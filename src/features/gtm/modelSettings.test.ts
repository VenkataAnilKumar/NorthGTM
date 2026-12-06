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

import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({
  proxyFetchGet: vi.fn(),
  proxyFetchPost: vi.fn(),
}));
vi.mock('@/api/http', () => http);

import { NoModelConfiguredError, resolveModelSettings } from './modelSettings';

beforeEach(() => http.proxyFetchGet.mockReset());

const provider = {
  provider_name: 'ollama',
  model_type: 'llama3',
  api_key: '',
  endpoint_url: 'http://localhost:11434/v1',
  is_valid: true,
  encrypted_config: {},
};

describe('resolveModelSettings', () => {
  it('lists every configured provider, not only the default one', async () => {
    http.proxyFetchGet.mockResolvedValue({ items: [provider] });
    await resolveModelSettings();
    const [url, params] = http.proxyFetchGet.mock.calls[0];
    expect(url).toBe('/api/v1/providers');
    expect(params).not.toHaveProperty('prefer');
  });

  it('uses the provider set as default when it is valid', async () => {
    http.proxyFetchGet.mockResolvedValue({
      items: [
        { ...provider, id: 1 },
        {
          ...provider,
          id: 2,
          provider_name: 'openai',
          model_type: 'gpt-4o',
          endpoint_url: 'https://api.openai.com/v1',
          prefer: true,
        },
      ],
    });
    await expect(resolveModelSettings()).resolves.toMatchObject({
      model_platform: 'openai',
      model_type: 'gpt-4o',
    });
  });

  it('falls back to the first valid provider when the default is not valid', async () => {
    http.proxyFetchGet.mockResolvedValue({
      items: [
        { ...provider, id: 1, prefer: true, is_valid: false },
        { ...provider, id: 2, is_valid: false },
        { ...provider, id: 3, model_type: 'qwen2.5' },
      ],
    });
    await expect(resolveModelSettings()).resolves.toMatchObject({
      model_platform: 'ollama',
      model_type: 'qwen2.5',
    });
  });

  it('uses the first valid configured provider when none is the default', async () => {
    http.proxyFetchGet.mockResolvedValue({
      items: [
        { ...provider, id: 1, is_valid: false },
        { ...provider, id: 2 },
      ],
    });
    await expect(resolveModelSettings()).resolves.toEqual({
      model_platform: 'ollama',
      model_type: 'llama3',
      api_key: '',
      api_url: 'http://localhost:11434/v1',
    });
  });

  it('throws when no valid provider is configured', async () => {
    http.proxyFetchGet.mockResolvedValue([
      { ...provider, id: 1, is_valid: false },
    ]);
    await expect(resolveModelSettings()).rejects.toBeInstanceOf(
      NoModelConfiguredError
    );
  });
});
