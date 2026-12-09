// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import AppShellLayout from '@/components/Layout/AppShellLayout';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const columns = (container: HTMLElement) =>
  container.querySelector('[data-app-shell-columns]');

describe('AppShellLayout', () => {
  it('rounds its top-left corner beside the app rail', () => {
    const { container } = render(
      <AppShellLayout sidebar={null}>Page</AppShellLayout>
    );
    expect(columns(container)).toHaveClass('rounded-tl-ds-panel');
  });

  it('stays square in a window without the rail', () => {
    const { container } = render(
      <AppShellLayout sidebar={null} besideAppRail={false}>
        Page
      </AppShellLayout>
    );
    expect(columns(container)).not.toHaveClass('rounded-tl-ds-panel');
  });
});
