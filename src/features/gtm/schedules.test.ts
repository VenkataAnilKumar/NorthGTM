// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { ExecutionStatus, type Trigger, type TriggerExecution } from '@/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const triggerApi = vi.hoisted(() => ({
  proxyFetchSpaceTriggers: vi.fn(),
  proxyFetchExecutions: vi.fn(),
}));
vi.mock('@/service/triggerApi', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...triggerApi,
}));
const api = vi.hoisted(() => ({ getScheduleFiring: vi.fn() }));
vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...api,
}));

import { listSchedules } from './schedules';

const digest = {
  id: 1,
  name: 'Digest',
  created_at: '2026-12-18T16:00:00Z',
  config: { timezone: 'UTC', gtm: { kind: 'hubspot_digest' } },
} as unknown as Trigger;

function newest(status: ExecutionStatus): TriggerExecution {
  return {
    execution_id: 'ex-1',
    trigger_id: 1,
    status,
    created_at: '2026-12-18T16:29:48Z',
  } as unknown as TriggerExecution;
}

describe('listSchedules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    triggerApi.proxyFetchSpaceTriggers.mockResolvedValue({ items: [digest] });
    api.getScheduleFiring.mockResolvedValue({ execution_id: 'ex-1' });
  });

  it('asks the Brain for a firing only once the server has the ack', async () => {
    triggerApi.proxyFetchExecutions.mockResolvedValue([
      newest(ExecutionStatus.Pending),
    ]);
    const [waiting] = await listSchedules('space_a', {
      kind: 'hubspot_digest',
    });
    expect(waiting.running).toBeNull();
    expect(api.getScheduleFiring).not.toHaveBeenCalled();

    triggerApi.proxyFetchExecutions.mockResolvedValue([
      newest(ExecutionStatus.Running),
    ]);
    const [running] = await listSchedules('space_a', {
      kind: 'hubspot_digest',
    });
    expect(api.getScheduleFiring).toHaveBeenCalledWith('ex-1');
    expect(running.running).toEqual({ execution_id: 'ex-1' });
  });
});
