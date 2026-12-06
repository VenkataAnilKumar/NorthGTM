// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import {
  fetchConfiguredProviders,
  type ConfiguredProvider,
} from '@/lib/configuredModels';
import { buildAgentModelConfigFromProvider } from '@/lib/modelConfig';
import { getProviderValid } from '@/lib/providerStatus';
import type { ModelSettings } from './types';

/** No model of the user's own is configured, so a run cannot start. */
export class NoModelConfiguredError extends Error {
  constructor() {
    super('No model configured');
    this.name = 'NoModelConfiguredError';
  }
}

/**
 * The provider a GTM run uses: the one set as default under Settings → Models
 * (`prefer`) when it is valid, otherwise the first valid one.
 */
export function pickProvider(
  providers: ConfiguredProvider[]
): ConfiguredProvider | undefined {
  const valid = providers.filter((provider) => getProviderValid(provider));
  return valid.find((provider) => provider.prefer === true) ?? valid[0];
}

/**
 * The model for a GTM run is the one the user already set up under Settings →
 * Models (own key or local). Cloud and subscription models are not offered to
 * the Brain's GTM endpoints yet.
 */
export async function resolveModelSettings(): Promise<ModelSettings> {
  // Every record, not only the default: a default that is not valid falls
  // back to another configured provider.
  const provider = pickProvider(await fetchConfiguredProviders());
  if (!provider) throw new NoModelConfiguredError();
  const config = buildAgentModelConfigFromProvider(
    provider as Parameters<typeof buildAgentModelConfigFromProvider>[0]
  );
  if (!config.model_platform || !config.model_type) {
    throw new NoModelConfiguredError();
  }
  return {
    model_platform: config.model_platform,
    model_type: config.model_type,
    api_key: config.api_key ?? '',
    api_url: config.api_url ?? '',
  };
}
