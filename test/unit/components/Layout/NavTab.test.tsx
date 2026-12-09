// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NavTab } from '@/components/Layout/AppSidebar/NavTab';

describe('NavTab', () => {
  afterEach(cleanup);

  it('keeps disabled navigation focusable and exposes its reason', () => {
    render(
      <>
        <span id="context-description">
          Start a task or select a project to bind a folder
        </span>
        <NavTab
          active={false}
          disabled
          onClick={vi.fn()}
          leading={<span aria-hidden>icon</span>}
          label="Context"
          ariaLabel="Context"
          ariaDescribedBy="context-description"
          tooltip="Start a task or select a project to bind a folder"
        />
      </>
    );

    const contextTab = screen.getByRole('button', { name: 'Context' });
    expect(contextTab).toHaveAttribute('aria-disabled', 'true');
    expect(contextTab).not.toBeDisabled();
    expect(contextTab).toHaveAttribute(
      'aria-describedby',
      'context-description'
    );
    expect(contextTab).toHaveAccessibleDescription(
      'Start a task or select a project to bind a folder'
    );
  });
});
