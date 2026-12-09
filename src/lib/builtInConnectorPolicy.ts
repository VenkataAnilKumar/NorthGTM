// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Built-in connectors whose new-user flow is owned by Connector Gateway.
 *
 * Keep their local toolkit and stored config support for existing workers and
 * trigger credentials, but do not offer them as a second, misleading connected
 * source while the hosted Gateway runtime is active.
 */
const GATEWAY_OWNED_BUILT_INS = new Set(['slack']);

export function shouldExposeBuiltInConnector(
  key: string,
  connectorGatewayEnabled: boolean
): boolean {
  if (!connectorGatewayEnabled) return true;
  return !GATEWAY_OWNED_BUILT_INS.has(key.trim().toLowerCase());
}
