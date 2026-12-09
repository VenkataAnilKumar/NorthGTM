// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { type CloudModel, useCloudModelStore } from '@/store/cloudModelStore';
import { beforeEach, describe, expect, it } from 'vitest';

const cloud = (id: string, display_name: string): CloudModel => ({
  id,
  display_name,
  model_type: id,
  model_platform: 'openai-compatible-model',
  provider_family: 'google',
  kind: 'chat',
  sort_order: 1,
});

describe('NorthGTM Cloud model names', () => {
  beforeEach(() => {
    useCloudModelStore.setState({
      models: [
        cloud('openai/gemini-4-carbon', 'openai/gemini-4-carbon'),
        cloud('gpt-5.5', 'GPT-5.5'),
        cloud('openai/gemini-3.8-flash', ''),
      ],
      retired: [],
      defaultModelId: 'gpt-5.5',
    });
  });

  it('shows the model name when the catalog name carries a provider prefix', () => {
    expect(
      useCloudModelStore
        .getState()
        .getModelDisplayName('openai/gemini-4-carbon')
    ).toBe('gemini-4-carbon');
  });

  it('keeps a catalog display name that has no prefix', () => {
    expect(useCloudModelStore.getState().getModelDisplayName('gpt-5.5')).toBe(
      'GPT-5.5'
    );
  });

  it('names a model without a display name from its id, without the prefix', () => {
    expect(
      useCloudModelStore
        .getState()
        .getModelDisplayName('openai/gemini-3.8-flash')
    ).toBe('Gemini 3.8 Flash');
  });
});
