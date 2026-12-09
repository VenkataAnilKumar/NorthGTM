// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { SidebarScrollArea } from '@/components/Layout/AppSidebar';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

describe('SidebarScrollArea', () => {
  it('always reserves its scrollbar track in the rail padding', () => {
    const { container } = render(
      <SidebarScrollArea className="pt-ds-4">
        <div>Navigation</div>
      </SidebarScrollArea>
    );
    const scrollArea = container.querySelector('[data-sidebar-scroll-area]');

    // The track replaces the right padding, so rows never shift when the
    // content starts to overflow.
    expect(scrollArea).toHaveClass(
      'scrollbar-always-visible',
      'overflow-y-auto',
      '-mr-ds-8',
      'pt-ds-4'
    );
  });
});
