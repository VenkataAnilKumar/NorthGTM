// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import path from 'node:path';

export function sanitizeStorageIdentity(identity: string): string {
  return identity
    .split('@')[0]
    .replace(/[\\/*?:"<>|\s]/g, '_')
    .replace(/^\.+|\.+$/g, '');
}

export function getProjectIdentityCandidates(
  email: string,
  userId?: string | number | null
): string[] {
  const candidates: string[] = [];
  if (userId !== undefined && userId !== null && userId !== '') {
    const rawUserId = String(userId);
    candidates.push(
      sanitizeStorageIdentity(
        rawUserId.startsWith('user_') ? rawUserId : `user_${rawUserId}`
      )
    );
  }
  candidates.push(sanitizeStorageIdentity(email));
  return [...new Set(candidates.filter(Boolean))];
}

export function resolveProjectStoragePath({
  homeDir,
  email,
  projectId,
  userId,
  existsSync,
}: {
  homeDir: string;
  email: string;
  projectId: string;
  userId?: string | number | null;
  existsSync: (path: string) => boolean;
}): string {
  const identities = getProjectIdentityCandidates(email, userId);
  const fallbackIdentity = identities[0] || sanitizeStorageIdentity(email);
  const fallbackPath = path.join(
    homeDir,
    'northgtm',
    fallbackIdentity,
    `project_${projectId}`
  );

  for (const identity of identities) {
    const projectPath = path.join(
      homeDir,
      'northgtm',
      identity,
      `project_${projectId}`
    );
    if (existsSync(projectPath)) {
      return projectPath;
    }
  }
  return fallbackPath;
}
