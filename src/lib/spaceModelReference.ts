// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export type SpaceModelIdentity =
  | { category: 'cloud'; modelId: string }
  | { category: 'custom' | 'local'; platform: string; modelId: string };

export const spaceModelReference = (identity: SpaceModelIdentity): string =>
  `provider://${identity.category}/${identity.category === 'cloud' ? '' : `${encodeURIComponent(identity.platform)}/`}${encodeURIComponent(identity.modelId)}`;

export function parseSpaceModelReference(
  ref: string
): SpaceModelIdentity | null {
  try {
    const parts = ref
      .replace(/^provider:\/\//, '')
      .split('/')
      .map(decodeURIComponent);
    const [category, platformOrModel, modelId] = parts;
    const identity: SpaceModelIdentity | null =
      category === 'cloud' && parts.length === 2
        ? { category, modelId: platformOrModel }
        : (category === 'custom' || category === 'local') &&
            parts.length === 3 &&
            /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(platformOrModel)
          ? { category, platform: platformOrModel, modelId }
          : null;
    return identity &&
      identity.modelId.length <= 512 &&
      /^[a-zA-Z0-9][a-zA-Z0-9._:/-]*$/.test(identity.modelId) &&
      spaceModelReference(identity) === ref
      ? identity
      : null;
  } catch {
    return null;
  }
}
