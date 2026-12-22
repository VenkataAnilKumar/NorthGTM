// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import WorkspaceSettingsRouteLayout from '@/routers/WorkspaceSettingsRouteLayout';
import { shellBackState } from '@/service/orchestration/shellRoutes';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

const notifier = vi.hoisted(() => ({
  mounts: 0,
  runnerMounts: 0,
  runtimeMounts: 0,
}));
// Run notices have their own tests; here, only where they are mounted.
vi.mock('@/features/gtm/components/GtmRunNotifications', async () => {
  const { useEffect } = await import('react');
  return {
    default: function GtmRunNotificationsProbe() {
      useEffect(() => {
        notifier.mounts += 1;
      }, []);
      return <span data-testid="gtm-run-notifications" />;
    },
  };
});

// The schedule runner has its own tests; here, only where it is mounted.
vi.mock('@/features/gtm/components/GtmScheduleRunner', async () => {
  const { useEffect } = await import('react');
  return {
    default: function GtmScheduleRunnerProbe() {
      useEffect(() => {
        notifier.runnerMounts += 1;
      }, []);
      return <span data-testid="gtm-schedule-runner" />;
    },
  };
});

// The MCP runtime sender has its own tests; here, only where it is mounted.
vi.mock('@/features/gtm/components/GtmMcpRuntime', async () => {
  const { useEffect } = await import('react');
  return {
    default: function GtmMcpRuntimeProbe() {
      useEffect(() => {
        notifier.runtimeMounts += 1;
      }, []);
      return <span data-testid="gtm-mcp-runtime" />;
    },
  };
});

function WorkspaceProbe() {
  const navigate = useNavigate();
  const [draft, setDraft] = useState('');

  return (
    <div>
      <label htmlFor="workspace-draft">Draft</label>
      <input
        id="workspace-draft"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <button
        type="button"
        onClick={() =>
          navigate('/home?section=settings', { state: shellBackState('/') })
        }
      >
        Open settings
      </button>
    </div>
  );
}

function SettingsProbe() {
  const navigate = useNavigate();
  return (
    <div>
      Settings page
      <button type="button" onClick={() => navigate(-1)}>
        Back to workspace
      </button>
    </div>
  );
}

describe('WorkspaceSettingsRouteLayout', () => {
  it('keeps workspace state mounted while Settings is active', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            element={
              <WorkspaceSettingsRouteLayout workspace={<WorkspaceProbe />} />
            }
          >
            <Route index element={null} />
            <Route path="/home" element={<SettingsProbe />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const draft = screen.getByLabelText('Draft');
    await user.type(draft, 'Keep this prompt');
    await user.click(screen.getByRole('button', { name: 'Open settings' }));

    expect(screen.getByText('Settings page')).toBeInTheDocument();
    expect(draft).toHaveValue('Keep this prompt');
    const retainedWorkspace = container.querySelector('[hidden][inert]');
    expect(retainedWorkspace).not.toBeNull();
    expect(retainedWorkspace).toContainElement(draft);

    await user.click(screen.getByRole('button', { name: 'Back to workspace' }));

    expect(screen.queryByText('Settings page')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Draft')).toHaveValue('Keep this prompt');
  });

  it('keeps GTM run notices, the schedule runner and the MCP runtime mounted while the shell pages change', async () => {
    notifier.mounts = 0;
    notifier.runnerMounts = 0;
    notifier.runtimeMounts = 0;
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            element={
              <WorkspaceSettingsRouteLayout workspace={<WorkspaceProbe />} />
            }
          >
            <Route index element={null} />
            <Route path="/home" element={<SettingsProbe />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('gtm-run-notifications')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open settings' }));
    expect(screen.getByTestId('gtm-run-notifications')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to workspace' }));
    // One poller for the whole visit, not one per page.
    expect(notifier.mounts).toBe(1);
    expect(screen.getByTestId('gtm-schedule-runner')).toBeInTheDocument();
    expect(notifier.runnerMounts).toBe(1);
    expect(screen.getByTestId('gtm-mcp-runtime')).toBeInTheDocument();
    expect(notifier.runtimeMounts).toBe(1);
  });

  it('does not initialize Workspace for a direct Settings load', () => {
    render(
      <MemoryRouter initialEntries={['/home?section=settings']}>
        <Routes>
          <Route
            element={
              <WorkspaceSettingsRouteLayout workspace={<WorkspaceProbe />} />
            }
          >
            <Route index element={null} />
            <Route path="/home" element={<SettingsProbe />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Settings page')).toBeInTheDocument();
    expect(screen.queryByLabelText('Draft')).not.toBeInTheDocument();
  });
});
