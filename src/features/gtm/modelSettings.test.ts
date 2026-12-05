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

const http = vi.hoisted(() => ({ proxyFetchGet: vi.fn() }));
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
  it('uses the first valid configured provider', async () => {
    http.proxyFetchGet.mockResolvedValue({
      items: [{ ...provider, is_valid: false }, provider],
    });
    await expect(resolveModelSettings()).resolves.toEqual({
      model_platform: 'ollama',
      model_type: 'llama3',
      api_key: '',
      api_url: 'http://localhost:11434/v1',
    });
  });

  it('throws when no valid provider is configured', async () => {
    http.proxyFetchGet.mockResolvedValue([{ ...provider, is_valid: false }]);
    await expect(resolveModelSettings()).rejects.toBeInstanceOf(
      NoModelConfiguredError
    );
  });
});
