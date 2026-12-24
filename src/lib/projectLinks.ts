// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Public project links. The Electron main process keeps its own copy in
 * `electron/main/commands/catalog.ts`; keep the two in step.
 */
export const NORTHGTM_GITHUB_REPOSITORY_URL =
  'https://github.com/VenkataAnilKumar/NorthGTM';

/** Opens a new GitHub issue (no template chooser). */
export const NORTHGTM_NEW_ISSUE_URL = `${NORTHGTM_GITHUB_REPOSITORY_URL}/issues/new`;

/** Every release, newest first, with its installers. */
export const NORTHGTM_RELEASES_URL = `${NORTHGTM_GITHUB_REPOSITORY_URL}/releases`;
