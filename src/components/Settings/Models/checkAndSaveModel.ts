// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { fetchPost, proxyFetchPost, proxyFetchPut } from '@/api/http';
import {
  fetchConfiguredProviders,
  notifyModelConfigurationsChanged,
  type ConfiguredProvider,
} from '@/lib/configuredModels';
import { buildProviderConfig } from '@/lib/modelConfig';
import { toProviderValidStatus } from '@/lib/providerStatus';
import { getAuthStore } from '@/store/authStore';
import type { TFunction } from 'i18next';
import {
  appendV1ToEndpoint,
  canAutoFixOllamaEndpoint,
  LOCAL_MODEL_OPTIONS,
  toEndpointBaseUrl,
} from './localModels';

interface ModelToSave {
  providerId: string;
  /** The saved model being edited, if any. */
  record?: ConfiguredProvider;
  model: string;
  endpoint: string;
  key?: string;
  config?: ReturnType<typeof import('@/lib/modelConfig').parseModelConfigJson>;
  extra?: Record<string, unknown>;
  /** False once the person has left; nothing is saved then. */
  isActive: () => boolean;
  t: TFunction;
}

/**
 * Asks the model for an answer with a tool call, then saves it. Returns
 * whether it was saved; throws the reason when the check or the save fails.
 */
export async function checkAndSaveModel({
  providerId,
  record,
  model,
  endpoint,
  key = '',
  config = {},
  extra = {},
  isActive,
  t,
}: ModelToSave): Promise<boolean> {
  const { user_id: savingAccount, email: savingEmail } = getAuthStore();
  const mayContinue = () =>
    isActive() &&
    getAuthStore().user_id === savingAccount &&
    getAuthStore().email === savingEmail;
  const local = LOCAL_MODEL_OPTIONS.some((item) => item.id === providerId);
  const url =
    providerId === 'ollama' && canAutoFixOllamaEndpoint(endpoint)
      ? appendV1ToEndpoint(endpoint)
      : endpoint.trim();
  const apiKey = key.trim() || (local ? 'not-required' : '');
  if (providerId === 'llama.cpp') {
    // Preserve llama.cpp's health-check path: its tool-call validation is not compatible.
    const health = await fetch(`${toEndpointBaseUrl(url)}/v1/health`, {
      headers: key ? { Authorization: `Bearer ${key}` } : undefined,
    });
    if (!health.ok) throw new Error(t('setting.models-connection-failed'));
  } else {
    const validation = await fetchPost('/model/validate', {
      model_platform: providerId,
      model_type: model.trim(),
      api_key: apiKey || null,
      url,
      model_config_dict: config,
      extra_params: Object.fromEntries(
        Object.entries(extra).filter(
          ([name]) =>
            !['model_platform', 'model_type', 'api_key', 'url'].includes(name)
        )
      ),
    });
    if (!validation.is_valid || !validation.is_tool_calls) {
      const message =
        validation.message ??
        validation.detail?.message ??
        validation.detail?.error?.message;
      throw new Error(
        typeof message === 'string' ? message : t('setting.validate-failed')
      );
    }
  }
  if (!mayContinue()) return false;
  // Editing model fields must not resurrect a removed record or overwrite a
  // default that changed while this dialog was open.
  const currentRecord = record
    ? (await fetchConfiguredProviders()).find((item) => item.id === record.id)
    : undefined;
  if (record && !currentRecord)
    throw new Error(t('setting.model-list.missing-configuration'));
  if (!mayContinue()) return false;
  const payload = {
    provider_name: providerId,
    model_type: model.trim(),
    api_key: apiKey,
    endpoint_url: url,
    is_valid: toProviderValidStatus(true),
    prefer: currentRecord?.prefer ?? false,
    encrypted_config: buildProviderConfig(
      local
        ? { ...extra, model_platform: providerId, model_type: model.trim() }
        : extra,
      config
    ),
  };
  if (record) await proxyFetchPut(`/api/v1/provider/${record.id}`, payload);
  else await proxyFetchPost('/api/v1/provider', payload);
  notifyModelConfigurationsChanged();
  return true;
}
