// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  configurationHint,
  type ConfiguredProvider,
} from '@/lib/configuredModels';
import {
  type AgentModelConfigSource,
  buildAgentModelConfigFromProvider,
} from '@/lib/modelConfig';

export interface WorkerModelOption extends AgentModelConfigSource {
  value: string;
  label: string;
  provider_id?: number;
}

/** The saved record ID keeps same-name configurations and credentials distinct. */
export function workerModelOption(
  provider: ConfiguredProvider,
  platformLabel: string,
  records: ConfiguredProvider[]
): WorkerModelOption {
  const config = buildAgentModelConfigFromProvider(provider);
  const modelType = config.model_type || '';
  const hint = configurationHint(provider, records);
  return {
    value: `provider:${provider.id}`,
    label: `${platformLabel}${modelType ? ` (${modelType})` : ''}${hint ? ` · ${hint}` : ''}`,
    model_platform: config.model_platform,
    model_type: modelType,
    provider_id: provider.id,
    api_key: config.api_key,
    api_url: config.api_url,
    model_config_dict: config.model_config_dict,
    extra_params: config.extra_params,
  };
}
