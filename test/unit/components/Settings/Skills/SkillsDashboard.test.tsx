// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import SkillsDashboard from '@/components/Settings/Skills/components/SkillsDashboard';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

describe('Skills dashboard data availability', () => {
  it.each([
    { loading: true, hasErrors: false },
    { loading: false, hasErrors: true },
  ])('hides incomplete totals: %o', ({ loading, hasErrors }) => {
    render(
      <SkillsDashboard entries={[]} loading={loading} hasErrors={hasErrors} />
    );
    expect(screen.queryByRole('definition')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Skills overview')).not.toBeInTheDocument();
  });

  it('shows real zero totals for an empty, successfully loaded library', () => {
    render(<SkillsDashboard entries={[]} loading={false} hasErrors={false} />);
    expect(
      screen.getAllByRole('definition').map((node) => node.textContent)
    ).toEqual(['0', '0', '0', '0']);
  });
});
