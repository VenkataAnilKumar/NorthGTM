// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

interface VersionInfo {
  update: boolean;
  version: string;
  newVersion?: string;
}

interface ErrorType {
  message: string;
  error: Error;
}
