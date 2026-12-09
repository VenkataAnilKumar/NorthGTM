// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { isCloudModelAvailable } from '@/service/orchestration/cloudModelAvailability';
import {
  cloudModelRequestExtraParams,
  type CloudModel,
} from '@/store/cloudModelStore';
import { describe, expect, it } from 'vitest';

function modelWithCapabilities(
  capabilities: Record<string, unknown> | null
): Pick<CloudModel, 'capabilities'> {
  return { capabilities };
}

describe('cloudModelRequestExtraParams', () => {
  it('forwards a server-declared Responses transport without model-name checks', () => {
    expect(
      cloudModelRequestExtraParams(
        modelWithCapabilities({
          request_compatibility: {
            preferred_transport: 'responses',
          },
        })
      )
    ).toEqual({ api_mode: 'responses' });
  });

  it('preserves legacy Chat transport when declared by the server', () => {
    expect(
      cloudModelRequestExtraParams(
        modelWithCapabilities({
          request_compatibility: {
            preferred_transport: 'chat_completions',
          },
        })
      )
    ).toEqual({ api_mode: 'chat_completions' });
  });

  it('ignores malformed or absent compatibility metadata', () => {
    expect(cloudModelRequestExtraParams(modelWithCapabilities(null))).toEqual(
      {}
    );
    expect(
      cloudModelRequestExtraParams(
        modelWithCapabilities({
          request_compatibility: {
            preferred_transport: 'invented_transport',
          },
        })
      )
    ).toEqual({});
  });
});

describe('isCloudModelAvailable', () => {
  it('allows unrestricted models but waits for the plan before paid choices', () => {
    expect(isCloudModelAvailable({ min_plan_key: null }, 'free')).toBe(true);
    expect(isCloudModelAvailable({ min_plan_key: 'plus' }, null)).toBe(false);
    expect(isCloudModelAvailable({ min_plan_key: 'pro' }, 'future-plan')).toBe(
      false
    );
  });

  it('applies the catalog minimum plan to free and paid accounts', () => {
    expect(isCloudModelAvailable({ min_plan_key: 'plus' }, 'free')).toBe(false);
    expect(isCloudModelAvailable({ min_plan_key: 'plus' }, 'plus')).toBe(true);
    expect(isCloudModelAvailable({ min_plan_key: 'plus' }, 'pro')).toBe(true);
    expect(isCloudModelAvailable({ min_plan_key: 'pro' }, 'plus')).toBe(false);
  });
});
