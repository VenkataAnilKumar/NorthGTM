// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/client/platform', () => ({ isDesktop: () => false }));

import { SessionAccountTag } from '@/components/Session/SessionAccountTag';
import { useAuthStore } from '@/store/authStore';
import { useSessionLinkStore } from '@/store/sessionLinkStore';
import { SessionGtmContext } from './SessionGtmContext';

const agent = (name: string, tasks: number) =>
  ({ name, tasks: Array.from({ length: tasks }, () => ({})) }) as Agent;

beforeEach(() => {
  useSessionLinkStore.setState({
    status: 'ready',
    links: [
      {
        space_id: 's1',
        project_id: 'p-linked',
        kind: 'account',
        ref: 'acme.example',
        created_at: '2026-12-01T09:30:00Z',
      },
    ],
  });
  useAuthStore.setState({
    email: 'me@example.com',
    workerListData: {
      'me@example.com': [
        {
          name: 'Researcher',
          workerInfo: { name: 'Researcher', role: 'researcher' },
        },
        { name: 'Writer', workerInfo: { name: 'Writer', role: 'writer' } },
      ] as Agent[],
    },
  } as never);
});

describe('SessionGtmContext', () => {
  it('shows the account and the roles that worked', () => {
    render(
      <SessionGtmContext
        projectId="p-linked"
        tasks={{
          t1: { taskAssigning: [agent('Writer', 1), agent('Researcher', 2)] },
        }}
      />
    );
    expect(screen.getByText('Account: acme.example')).toBeTruthy();
    expect(screen.getByText('Researcher · Writer')).toBeTruthy();
  });

  it('shows nothing for an open-ended Session', () => {
    const { container } = render(
      <SessionGtmContext
        projectId="p-other"
        tasks={{ t1: { taskAssigning: [agent('Browser Agent', 1)] } }}
      />
    );
    expect(container.textContent).toBe('');
  });
});

describe('SessionAccountTag', () => {
  it('shows only the domain in a row but names it in full for screen readers', () => {
    render(<SessionAccountTag projectId="p-linked" display="compact" />);
    expect(screen.getByText('acme.example').getAttribute('aria-hidden')).toBe(
      'true'
    );
    expect(screen.getByText('Account: acme.example').className).toContain(
      'sr-only'
    );
  });
});
