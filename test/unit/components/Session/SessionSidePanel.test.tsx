// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { SessionSidePanel } from '@/components/Session/SidePanel';
import { SessionMode } from '@/types/constants';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/Session/SidePanel/components/ActivityPanel', () => ({
  SessionActivityPanel: ({ header }: { header?: ReactNode }) => (
    <div data-testid="activity-panel">{header}</div>
  ),
}));
vi.mock('@/hooks/useProjectEventRuntime', () => ({
  useProjectEventRuntime: () => ({
    projectId: null,
    hydration: { status: 'ready' },
  }),
}));

describe('SessionSidePanel', () => {
  it('renders Activity content without its own fold or expand controls', () => {
    render(
      <SessionSidePanel
        mode={SessionMode.SINGLE_AGENT}
        workforcePanelKey=""
        isSidePanelVisible
        onToggleSidePanel={vi.fn()}
        isExpandedOverlayOpen={false}
        onToggleExpandedOverlay={vi.fn()}
        onCloseExpandedOverlay={vi.fn()}
      />
    );
    expect(screen.getByTestId('activity-panel')).toHaveTextContent('Activity');
    // Summary folds from the Session header on every Session page.
    expect(
      screen.queryByRole('button', { name: /side panel/i })
    ).not.toBeInTheDocument();
  });
});
