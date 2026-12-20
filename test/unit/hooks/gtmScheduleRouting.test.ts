// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

/**
 * A GTM schedule's firing reaches GtmScheduleRunner, never the Session
 * executor, and only once the server confirms the acknowledgement (ADR 0011).
 */

vi.mock('@/store/sessionExecutionStore', () => ({
  requireLegacyExecution: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/api/http', () => ({
  proxyFetchGet: vi.fn(() => Promise.resolve({ tasks: [] })),
  proxyFetchPost: vi.fn(() => Promise.resolve({})),
  fetchPost: vi.fn(() => Promise.resolve({})),
}));

vi.mock('@/service/triggerApi', () => ({
  proxyFetchTriggerConfig: vi.fn(() => Promise.resolve({})),
  proxyUpdateTriggerExecution: vi.fn(() => Promise.resolve()),
  proxyFetchPendingExecutions: vi.fn(() => Promise.resolve([])),
  proxyFetchTrigger: vi.fn(),
}));

vi.mock('@/lib/sessionWindows', () => ({
  getSessionWindowRole: () => 'main',
  postSessionWindowMessage: () => undefined,
  onSessionWindowMessage: () => () => undefined,
}));

vi.mock('sonner', () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

import { fetchPost } from '@/api/http';
import { useExecutionSubscription } from '@/hooks/useExecutionSubscription';
import { useTriggerTaskExecutor } from '@/hooks/useTriggerTaskExecutor';
import {
  proxyFetchPendingExecutions,
  proxyFetchTrigger,
  proxyUpdateTriggerExecution,
} from '@/service/triggerApi';
import { useAuthStore } from '@/store/authStore';
import { useInstallationStore } from '@/store/installationStore';
import { GTM_ACK_WAIT_MS, useTriggerStore } from '@/store/triggerStore';
import {
  ExecutionStatus,
  ExecutionType,
  TriggerStatus,
  TriggerType,
  type GtmScheduleSpec,
  type Trigger,
} from '@/types';
import { act, renderHook } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: FakeWebSocket[] = [];

  readyState = FakeWebSocket.CONNECTING;
  sent: any[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;

  constructor(readonly url: string) {
    FakeWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(JSON.parse(data));
  }

  close(code = 1000, reason = '') {
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.({ code, reason });
  }

  serverOpen() {
    this.readyState = FakeWebSocket.OPEN;
    this.onopen?.();
    this.serverSend({
      type: 'connected',
      session_id: this.sent[0]?.session_id,
      timestamp: new Date().toISOString(),
    });
  }

  serverSend(message: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}

const GTM: GtmScheduleSpec = {
  kind: 'campaign_run',
  campaign_id: 'cmp_1',
  run: {
    playbook_id: 'account-outreach',
    persona: 'VP Sales',
    angle: '',
    title_words: 'sales',
    seniority: 'director',
    scope: 'without_draft',
  },
};

/** The execution_created event the server publishes for a GTM schedule. */
const gtmCreated = (executionId: string) => ({
  type: 'execution_created',
  execution_id: executionId,
  trigger_id: 7,
  trigger_type: 'schedule',
  trigger_name: 'Weekly outreach',
  status: 'pending',
  input_data: { scheduled_at: '2026-12-18T09:00:00Z' },
  execution_type: 'scheduled',
  user_id: '42',
  project_id: null,
  gtm: GTM,
});

const gtmTrigger = {
  id: 7,
  name: 'Weekly outreach',
  trigger_type: TriggerType.Schedule,
  status: TriggerStatus.Active,
  project_id: null,
  space_id: 'space-1',
  config: { gtm: GTM },
} as Trigger;

function useBackgroundWorkHooks() {
  useExecutionSubscription(true);
  useTriggerTaskExecutor();
}

async function mountConnected() {
  const view = renderHook(() => useBackgroundWorkHooks());
  await act(async () => {
    vi.advanceTimersByTime(100);
  });
  const socket = FakeWebSocket.instances[FakeWebSocket.instances.length - 1];
  await act(async () => {
    socket.serverOpen();
  });
  return { view, socket };
}

describe('GTM schedule firings on the execution websocket', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('VITE_PROXY_URL', 'https://dev.northgtm.ai');
    vi.stubEnv('VITE_BASE_URL', 'https://dev.northgtm.ai');
    vi.stubGlobal('WebSocket', FakeWebSocket);
    FakeWebSocket.instances = [];
    vi.mocked(fetchPost).mockClear();
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
    vi.mocked(proxyUpdateTriggerExecution).mockClear();
    vi.mocked(proxyFetchPendingExecutions).mockReset().mockResolvedValue([]);
    vi.mocked(proxyFetchTrigger).mockReset().mockResolvedValue(gtmTrigger);
    useAuthStore.setState({ token: 'token' } as any);
    useInstallationStore.setState({ isBackendReady: true });
    useTriggerStore.setState({
      webSocketEvents: [],
      gtmEvents: [],
      triggers: [],
      executionAdmissionAvailable: false,
    });
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('acknowledges a GTM firing and holds it in the GTM queue', async () => {
    const { view, socket } = await mountConnected();

    await act(async () => {
      socket.serverSend(gtmCreated('gtm-1'));
    });

    expect(socket.sent.map((m) => m.type)).toEqual(['subscribe', 'ack']);
    expect(socket.sent[1]).toEqual({ type: 'ack', execution_id: 'gtm-1' });
    const state = useTriggerStore.getState();
    expect(state.webSocketEvents).toEqual([]);
    expect(state.gtmEvents).toEqual([
      {
        executionId: 'gtm-1',
        triggerId: 7,
        triggerName: 'Weekly outreach',
        gtm: GTM,
        confirmed: false,
        receivedAt: expect.any(Number),
      },
    ]);
    // Nothing is released before the server confirms the acknowledgement.
    expect(useTriggerStore.getState().takeConfirmedGtmEvents()).toEqual([]);
    expect(useTriggerStore.getState().gtmEvents).toHaveLength(1);
    // The Session executor never posts or claims it.
    expect(fetchPost).not.toHaveBeenCalled();
    expect(proxyUpdateTriggerExecution).not.toHaveBeenCalled();
    view.unmount();
  });

  it('releases a GTM firing only when its ack is confirmed', async () => {
    const { view, socket } = await mountConnected();

    await act(async () => {
      socket.serverSend(gtmCreated('gtm-1'));
      socket.serverSend(gtmCreated('gtm-2'));
    });
    await act(async () => {
      socket.serverSend({
        type: 'ack_confirmed',
        execution_id: 'gtm-2',
        status: 'running',
      });
    });

    expect(useTriggerStore.getState().takeConfirmedGtmEvents()).toEqual([
      {
        executionId: 'gtm-2',
        triggerId: 7,
        triggerName: 'Weekly outreach',
        gtm: GTM,
      },
    ]);
    expect(
      useTriggerStore.getState().gtmEvents.map((event) => event.executionId)
    ).toEqual(['gtm-1']);
    view.unmount();
  });

  it('drops a GTM firing never confirmed once the server would have marked it missed', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const store = useTriggerStore.getState();
    store.emitGtmEvent({
      executionId: 'late',
      triggerId: 7,
      triggerName: 'Weekly outreach',
      gtm: GTM,
    });
    now.mockReturnValue(1_000_000 + GTM_ACK_WAIT_MS);
    useTriggerStore.getState().emitGtmEvent({
      executionId: 'next',
      triggerId: 7,
      triggerName: 'Weekly outreach',
      gtm: GTM,
    });

    expect(
      useTriggerStore.getState().gtmEvents.map((event) => event.executionId)
    ).toEqual(['next']);
    now.mockRestore();
  });

  it('shows no Session notice when a GTM execution ends', async () => {
    const { view, socket } = await mountConnected();

    await act(async () => {
      socket.serverSend({
        type: 'execution_updated',
        execution_id: 'gtm-1',
        trigger_id: 7,
        status: 'completed',
        project_id: null,
      });
    });

    expect(toast.success).not.toHaveBeenCalled();
    view.unmount();
  });

  it('leaves a pending GTM execution to the GTM runner when reconciling', async () => {
    vi.mocked(proxyFetchPendingExecutions).mockResolvedValue([
      {
        id: 1,
        trigger_id: 7,
        execution_id: 'gtm-pending',
        execution_type: ExecutionType.Scheduled,
        status: ExecutionStatus.Pending,
        input_data: {},
        attempts: 0,
        max_retries: 3,
        created_at: new Date().toISOString(),
      },
    ]);
    const { view } = await mountConnected();
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });

    expect(fetchPost).not.toHaveBeenCalled();
    expect(proxyUpdateTriggerExecution).not.toHaveBeenCalled();
    view.unmount();
  });
});
