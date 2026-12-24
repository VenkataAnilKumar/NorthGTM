// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useAppOpened } from '@/hooks/useAppOpened';
import { useStartupStore } from '@/store/startupStore';
import { TriggerType } from '@/types';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  startupHomeOpened: vi.fn(),
  fetchTriggers: vi.fn(),
  warning: vi.fn(),
}));
vi.mock('@/host', () => {
  const host = { electronAPI: { startupHomeOpened: mocks.startupHomeOpened } };
  return { useHost: () => host };
});
vi.mock('@/service/triggerApi', () => ({
  proxyFetchTriggers: mocks.fetchTriggers,
}));
vi.mock('sonner', () => ({ toast: { warning: mocks.warning } }));
vi.mock('react-i18next', () => {
  const t = (key: string, values?: object) =>
    values ? `${key} ${JSON.stringify(values)}` : key;
  return { useTranslation: () => ({ t }) };
});

const movedPort = (portChange?: { from: number; to: number }) =>
  useStartupStore.setState({
    status: portChange ? ({ portChange } as never) : null,
  });

describe('useAppOpened', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    movedPort();
  });

  it('says once that the pages opened', () => {
    const { rerender } = renderHook(() => useAppOpened());
    rerender();
    expect(mocks.startupHomeOpened).toHaveBeenCalledOnce();
    expect(mocks.fetchTriggers).not.toHaveBeenCalled();
  });

  it('warns about a new port when a webhook uses the old one', async () => {
    movedPort({ from: 3001, to: 3100 });
    mocks.fetchTriggers.mockResolvedValue({ total: 1 });
    renderHook(() => useAppOpened());
    await waitFor(() => expect(mocks.warning).toHaveBeenCalledOnce());
    expect(mocks.warning.mock.calls[0][0]).toBe(
      'layout.startup-port-changed {"from":3001,"to":3100}'
    );
    expect(mocks.fetchTriggers).toHaveBeenCalledWith(
      TriggerType.Webhook,
      undefined,
      1,
      1
    );
  });

  it.each([
    ['there are no webhooks', () => Promise.resolve({ total: 0 })],
    ["they can't be read", () => Promise.reject(new Error('offline'))],
  ])('says nothing about a new port when %s', async (_, answer) => {
    movedPort({ from: 3001, to: 3100 });
    mocks.fetchTriggers.mockImplementation(answer);
    renderHook(() => useAppOpened());
    await waitFor(() => expect(mocks.fetchTriggers).toHaveBeenCalled());
    await Promise.resolve();
    expect(mocks.warning).not.toHaveBeenCalled();
  });
});
