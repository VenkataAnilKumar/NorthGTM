// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { HostProvider } from '@/host';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const listLocalOllamaModels = vi.hoisted(() => vi.fn());
vi.mock('@/service/ollama', () => ({ listLocalOllamaModels }));
const checkAndSaveModel = vi.hoisted(() => vi.fn());
vi.mock('@/components/Settings/Models/checkAndSaveModel', () => ({
  checkAndSaveModel,
}));

import { OllamaSetup } from './OllamaSetup';

const onSaved = vi.fn();
const onUseAnotherAddress = vi.fn();

async function setup(platform = 'win32') {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(
    <HostProvider
      host={{ electronAPI: { getPlatform: () => platform }, ipcRenderer: null }}
    >
      <OllamaSetup
        onSaved={onSaved}
        onUseAnotherAddress={onUseAnotherAddress}
      />
    </HostProvider>
  );
  return user;
}
const nextCheck = () => act(() => vi.advanceTimersByTimeAsync(5000));
const button = (name: string) => screen.getByRole('button', { name });

// jsdom has no pointer capture or scrolling; the Select's list uses both.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.scrollIntoView ??= () => undefined;

describe('OllamaSetup', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.clearAllMocks();
    checkAndSaveModel.mockReset();
    listLocalOllamaModels.mockReset().mockResolvedValue(null);
  });
  afterEach(() => vi.useRealTimers());

  it('moves on by itself as Ollama is installed, opened and gets a model', async () => {
    listLocalOllamaModels.mockReturnValueOnce(
      new Promise((resolve) => setTimeout(resolve, 100, null))
    );
    const user = await setup();
    const status = screen.getAllByRole('status')[0];
    expect(status).toHaveTextContent('Checking for Ollama…');

    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(status).toHaveTextContent(
      "Ollama isn't running on this computer. If you have it, open it. If not, download it: it's free and needs no key."
    );
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await user.click(button('Download Ollama'));
    expect(open.mock.calls[0][0]).toBe('https://ollama.com/download');

    listLocalOllamaModels.mockResolvedValue([]);
    await nextCheck();
    expect(status).toHaveTextContent(
      'Ollama is running, but has no model yet. Get qwen2.5:7b, a 4.7 GB download.'
    );
    expect(
      screen.getByText(
        'In the Ollama app, choose qwen2.5:7b and send it a message; it downloads first. Or run this in a terminal:'
      )
    ).toBeInTheDocument();
    await user.click(button('Copy'));
    expect(await navigator.clipboard.readText()).toBe('ollama pull qwen2.5:7b');

    listLocalOllamaModels.mockResolvedValue(['llama3:latest', 'qwen2.5:7b']);
    await nextCheck();
    expect(status).toHaveTextContent('Ollama is running.');
    expect(screen.getByRole('combobox', { name: 'Model' })).toHaveTextContent(
      'qwen2.5:7b'
    );
  });

  it('says on Ubuntu that Ollama needs a terminal', async () => {
    await setup('linux');
    expect(
      await screen.findByText(
        'On Ubuntu, that page gives a command to run in a terminal. A cloud provider needs no terminal.'
      )
    ).toBeInTheDocument();
    listLocalOllamaModels.mockResolvedValue([]);
    await nextCheck();
    expect(screen.getByText('Run this in a terminal:')).toBeInTheDocument();
  });

  it('checks the chosen model, then saves it', async () => {
    listLocalOllamaModels.mockResolvedValue(['llama3:latest', 'mistral:7b']);
    let finish!: (saved: boolean) => void;
    checkAndSaveModel.mockReturnValue(
      new Promise((resolve) => (finish = resolve))
    );
    const user = await setup();
    await user.click(await screen.findByRole('combobox', { name: 'Model' }));
    await user.click(screen.getByRole('option', { name: 'mistral:7b' }));
    await user.click(button('Use this model'));
    expect(checkAndSaveModel).toHaveBeenCalledWith(
      expect.objectContaining({
        providerId: 'ollama',
        model: 'mistral:7b',
        endpoint: 'http://localhost:11434/v1',
      })
    );
    expect(
      screen.getByText(
        'Checking the model. The first time can take a few minutes.'
      )
    ).toBeInTheDocument();
    expect(button('Use this model')).toBeDisabled();
    await act(async () => finish(true));
    expect(onSaved).toHaveBeenCalled();
  });

  it('says why a model can’t be used', async () => {
    listLocalOllamaModels.mockResolvedValue(['llama3:latest']);
    checkAndSaveModel.mockRejectedValue(new Error('It has no tool support.'));
    const user = await setup();
    await user.click(
      await screen.findByRole('button', { name: 'Use this model' })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "llama3:latest didn't pass the check: It has no tool support. Choose another model."
    );
    expect(onSaved).not.toHaveBeenCalled();
    expect(button('Use this model')).toBeEnabled();
  });

  it('offers another address in every state', async () => {
    const user = await setup();
    await user.click(button('Use another address'));
    expect(onUseAnotherAddress).toHaveBeenCalled();
  });
});
