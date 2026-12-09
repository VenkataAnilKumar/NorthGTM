// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  getSessionDisplayName,
  getSessionMetaDisplayName,
} from '@/service/orchestration/spaceLabel';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';

const t = ((key: string) =>
  key === 'layout.new-project' ? 'New session' : key) as unknown as TFunction;

describe('getSessionDisplayName', () => {
  it.each([
    ['new project'],
    ['New Project'],
    ['  new project  '],
    [''],
    [null],
    [undefined],
    ['Project session-1'],
  ])('shows the localized label for the system default name %j', (name) => {
    expect(getSessionDisplayName(name, 'session-1', t)).toBe('New session');
  });

  it('keeps names the user chose', () => {
    expect(getSessionDisplayName('Launch plan', 'session-1', t)).toBe(
      'Launch plan'
    );
    expect(getSessionDisplayName('  Launch plan ', 'session-1', t)).toBe(
      'Launch plan'
    );
    expect(getSessionDisplayName('Project session-2', 'session-1', t)).toBe(
      'Project session-2'
    );
  });

  it('keeps a chosen name that reads like a default', () => {
    expect(getSessionDisplayName('New Project', 'session-1', t, 'manual')).toBe(
      'New Project'
    );
    expect(
      getSessionDisplayName('Project session-1', 'session-1', t, 'initial')
    ).toBe('Project session-1');
    expect(getSessionDisplayName('', 'session-1', t, 'manual')).toBe(
      'New session'
    );
  });
});

describe('getSessionMetaDisplayName', () => {
  it('shows the history title that stands in for a default name', () => {
    expect(
      getSessionMetaDisplayName(
        {
          id: 'session-1',
          name: 'new project',
          metadata: { historyDisplayName: '  Plan the launch ' },
        },
        t
      )
    ).toBe('Plan the launch');
  });

  it('keeps a name the user chose over the history title', () => {
    expect(
      getSessionMetaDisplayName(
        {
          id: 'session-1',
          name: 'Launch plan',
          metadata: { historyDisplayName: 'Plan the launch' },
        },
        t
      )
    ).toBe('Launch plan');
    expect(
      getSessionMetaDisplayName(
        {
          id: 'session-1',
          name: 'new project',
          metadata: {
            historyDisplayName: 'Plan the launch',
            nameSource: 'manual',
          },
        },
        t
      )
    ).toBe('new project');
  });

  it('falls back to New session without a history title', () => {
    expect(
      getSessionMetaDisplayName(
        { id: 'session-1', name: 'new project', metadata: {} },
        t
      )
    ).toBe('New session');
  });
});
