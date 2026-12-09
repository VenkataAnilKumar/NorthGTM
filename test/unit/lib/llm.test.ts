// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { describe, expect, it } from 'vitest';

import metaImage from '@/assets/model/meta.svg';
import { INIT_PROVODERS } from '@/lib/llm';
import { getModelImage } from '@/shared/modelProviderImages';

describe('INIT_PROVODERS', () => {
  it('includes Meta Model API with Muse Spark model discovery', () => {
    const provider = INIT_PROVODERS.find((item) => item.id === 'meta');

    expect(provider).toMatchObject({
      name: 'Meta',
      apiHost: 'https://api.meta.ai/v1',
      model_type: '',
      modelsEndpoint: '/models',
      modelIdPrefix: 'muse-spark-',
      websiteUrl: 'https://dev.meta.ai/docs/quickstart',
    });
    expect(getModelImage('meta')).toBe(metaImage);
  });

  it('includes Nebius Token Factory as an OpenAI-compatible BYOK provider', () => {
    const provider = INIT_PROVODERS.find((item) => item.id === 'nebius');

    expect(provider).toMatchObject({
      name: 'Nebius Token Factory',
      apiHost: 'https://api.tokenfactory.nebius.com/v1',
      modelsEndpoint: '/models',
      websiteUrl: 'https://docs.tokenfactory.nebius.com/quickstart',
    });
  });
});
