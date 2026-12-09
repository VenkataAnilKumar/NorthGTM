// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  getProjectIdentityCandidates,
  resolveProjectStoragePath,
} from '../../../../electron/main/utils/projectStoragePath';

describe('projectStoragePath', () => {
  it('prefers user-id project directories over legacy email directories', () => {
    const homeDir = '/Users/test';
    const userProjectPath = path.join(
      homeDir,
      'northgtm',
      'user_42',
      'project_p1'
    );
    const legacyProjectPath = path.join(
      homeDir,
      'northgtm',
      'alice',
      'project_p1'
    );
    const existsSync = vi.fn(
      (candidate: string) =>
        candidate === userProjectPath || candidate === legacyProjectPath
    );

    const resolved = resolveProjectStoragePath({
      homeDir,
      email: 'alice@example.com',
      projectId: 'p1',
      userId: 42,
      existsSync,
    });

    expect(resolved).toBe(userProjectPath);
    expect(existsSync.mock.calls.map(([candidate]) => candidate)).not.toContain(
      legacyProjectPath
    );
  });

  it('falls back to legacy email directories when user-id directories are missing', () => {
    const homeDir = '/Users/test';
    const legacyProjectPath = path.join(
      homeDir,
      'northgtm',
      'alice',
      'project_p1'
    );

    const resolved = resolveProjectStoragePath({
      homeDir,
      email: 'alice@example.com',
      projectId: 'p1',
      userId: 42,
      existsSync: (candidate) => candidate === legacyProjectPath,
    });

    expect(resolved).toBe(legacyProjectPath);
  });

  it('does not search user-id directories when no user id is supplied', () => {
    expect(getProjectIdentityCandidates('alice@example.com')).toEqual([
      'alice',
    ]);
  });
});
