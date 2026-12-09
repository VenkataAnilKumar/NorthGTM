// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export function normalizeLegacySandboxPath(
  filePath: string,
  platform: NodeJS.Platform = process.platform
): string {
  const withoutSandboxScheme = filePath.replace(
    /^sandbox:(?=(?:[A-Za-z]:)?[\\/])/i,
    ''
  );
  const hadSandboxScheme = withoutSandboxScheme !== filePath;

  if (platform === 'win32') return withoutSandboxScheme;

  const normalized = withoutSandboxScheme.replace(/\\/g, '/');
  if (/^x:\//i.test(normalized)) return normalized.slice(2);
  return hadSandboxScheme ? normalized : filePath;
}
