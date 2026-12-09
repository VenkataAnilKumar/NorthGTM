// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { SettingsHeaderProvider } from '@/components/Settings/SettingsHeaderContext';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GtmSettingsSpace from './GtmSettingsSpace';

const current = vi.hoisted(() => ({
  space: null as { id: string; name: string } | null,
}));
vi.mock('./GtmSpaceSwitcher', () => ({
  default: () => <button type="button">Space switcher</button>,
  useGtmSpace: () => current.space,
}));
vi.mock('./GtmSpaceSettings', () => ({
  default: ({ spaceId }: { spaceId: string }) => (
    <div data-testid="space-gtm-settings">{spaceId}</div>
  ),
}));

beforeEach(() => {
  current.space = null;
});

describe('Settings > Space GTM settings', () => {
  it("shows the current GTM Space's settings", () => {
    current.space = { id: 'space_a', name: 'Fintech EU' };
    render(
      <SettingsHeaderProvider activeSection="gtm-space">
        <GtmSettingsSpace />
      </SettingsHeaderProvider>
    );
    expect(screen.getByTestId('space-gtm-settings')).toHaveTextContent(
      'space_a'
    );
  });

  it('says what to do when there is no Space', () => {
    render(
      <SettingsHeaderProvider activeSection="gtm-space">
        <GtmSettingsSpace />
      </SettingsHeaderProvider>
    );
    expect(screen.getByText(/^No Space yet\./)).toBeInTheDocument();
    expect(screen.queryByTestId('space-gtm-settings')).not.toBeInTheDocument();
  });
});
