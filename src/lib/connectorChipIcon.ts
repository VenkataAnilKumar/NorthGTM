// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import ellipseIcon from '@/assets/mcp/Ellipse-25.svg';
import { integrationLeadingIconUrl } from '@/lib/connectorIcons';

/**
 * Logos for connector tags in chat text (`@Slack` shows as the Slack logo and
 * "Slack"). Hosted connectors carry their logo URL from the API, so the
 * composer's connector list records each one here when it loads; built-in
 * integrations resolve from the bundled logos by name.
 */
const rememberedIconUrls = new Map<string, string>();

/** Records the logo for a `@connector` token once the API reports it. */
export function rememberConnectorChipIcon(token: string, iconUrl: string) {
  rememberedIconUrls.set(token, iconUrl);
}

/** Logo URL for a `@connector` token; a neutral dot when none is known. */
export function connectorChipIconUrl(token: string): string {
  const remembered = rememberedIconUrls.get(token);
  if (remembered) return remembered;
  const name = token.replace(/^@/, '').replace(/_/g, ' ');
  return integrationLeadingIconUrl(name) ?? ellipseIcon;
}

/** The connector's display name inside its tag: the token without `@`. */
export function connectorChipLabel(token: string): string {
  return token.replace(/^@/, '');
}

/** Logo geometry inside an inline 13px / 20px tag. */
export const CONNECTOR_CHIP_ICON_CLASSES =
  'mr-1 inline-block h-3.5 w-3.5 object-contain align-text-bottom';
