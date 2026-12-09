// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export const PROVIDER_VALID_STATUS = {
  notValid: 1,
  valid: 2,
} as const;

export const normalizeProviderValid = (value: unknown): boolean => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === PROVIDER_VALID_STATUS.valid;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return (
      normalized === String(PROVIDER_VALID_STATUS.valid) ||
      normalized === 'true' ||
      normalized === 'valid' ||
      normalized === 'is_valid'
    );
  }
  return false;
};

export const getProviderValid = (
  provider?: { is_valid?: unknown; is_vaild?: unknown } | null
): boolean => normalizeProviderValid(provider?.is_valid ?? provider?.is_vaild);

export const toProviderValidStatus = (isValid: boolean): number =>
  isValid ? PROVIDER_VALID_STATUS.valid : PROVIDER_VALID_STATUS.notValid;
