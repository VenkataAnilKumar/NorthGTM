// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { syncProjectDisplayName } from '@/store/chatStore';
import { useProjectStore } from '@/store/projectStore';
import { useSpaceStore } from '@/store/spaceStore';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.restoreAllMocks());

it('keeps an assigned session name through follow-up and Stop metadata', () => {
  const project = { name: 'New project', metadata: {} };
  const meta = { name: 'New project', metadata: {} };
  vi.spyOn(useProjectStore, 'getState').mockReturnValue({
    getProjectById: () => project,
    updateProject: (_id: string, update: object) =>
      Object.assign(project, update),
  } as any);
  vi.spyOn(useSpaceStore, 'getState').mockReturnValue({
    getProjectMeta: () => meta,
    updateProjectMeta: (_id: string, update: object) =>
      Object.assign(meta, update),
  } as any);
  syncProjectDisplayName('session', 'Original request');
  syncProjectDisplayName('session', 'Follow-up title');
  syncProjectDisplayName('session', 'Stopped task title');
  expect(project.name).toBe('Original request');
  expect(meta.name).toBe('Original request');
  Object.assign(project, {
    name: 'New project',
    metadata: { nameSource: 'manual' },
  });
  Object.assign(meta, {
    name: 'New project',
    metadata: { nameSource: 'manual' },
  });
  syncProjectDisplayName('session', 'Delayed summary');
  expect(project.name).toBe('New project');
  expect(meta.name).toBe('New project');
});
