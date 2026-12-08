// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({
  fetchPost: vi.fn(),
  proxyFetchPost: vi.fn(),
  proxyFetchPut: vi.fn(),
}));
vi.mock('@/api/http', () => http);
vi.mock('@/lib/providerModels', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/providerModels')>()),
  fetchProviderModels: vi.fn(async () => []),
}));

import { ModelConfigurationDialog } from '@/components/Settings/Models/ModelConfigurationDialog';
import type { ConfiguredProvider } from '@/lib/configuredModels';
import type { Provider } from '@/types';

const CHECKING =
  'Checking the model. A local model can take a few minutes the first time it loads.';

function provider(id: string, name: string, apiHost: string): Provider {
  return { id, name, apiKey: '', apiHost, description: '' };
}

const record = (id: string) =>
  ({
    provider_name: id,
    model_type: 'qwen2.5:7b',
    endpoint_url: 'http://localhost:11434/v1',
    api_key: 'not-required',
  }) as unknown as ConfiguredProvider;

describe('Model check message', () => {
  beforeEach(() => {
    // The check never answers, so the dialog stays busy.
    http.fetchPost.mockReset().mockReturnValue(new Promise(() => {}));
  });

  it('tells the user a local model check can take minutes', async () => {
    const user = userEvent.setup();
    render(
      <ModelConfigurationDialog
        provider={provider('ollama', 'Ollama', 'http://localhost:11434/v1')}
        record={record('ollama')}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(http.fetchPost).toHaveBeenCalledWith(
      '/model/validate',
      expect.objectContaining({ model_platform: 'ollama' })
    );
    expect(screen.getByRole('status')).toHaveTextContent(CHECKING);
  });

  it('shows no such message for a cloud model', async () => {
    const user = userEvent.setup();
    render(
      <ModelConfigurationDialog
        provider={provider('openai', 'OpenAI', 'https://api.openai.com/v1')}
        record={
          {
            ...record('openai'),
            api_key: 'sk-test',
            endpoint_url: 'https://api.openai.com/v1',
          } as ConfiguredProvider
        }
        onClose={vi.fn()}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(http.fetchPost).toHaveBeenCalled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
