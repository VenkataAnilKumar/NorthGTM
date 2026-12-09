// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { DesignTokenKey } from './types';

export function tokenKeyToCssVarName(tokenKey: DesignTokenKey): string {
  return `--ds-${tokenKey.replace(/\./g, '-')}`;
}

export function tokenKeyToCssVarValue(tokenKey: DesignTokenKey): string {
  return `var(${tokenKeyToCssVarName(tokenKey)})`;
}
