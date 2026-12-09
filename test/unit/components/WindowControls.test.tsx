// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import WindowControls from '@/components/WindowControls';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const electronAPI = {
  getPlatform: vi.fn(),
  minimizeWindow: vi.fn(),
  toggleMaximizeWindow: vi.fn(),
  closeWindow: vi.fn(),
};

vi.mock('@/host', () => ({
  useHost: () => ({ electronAPI }),
}));

describe('WindowControls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders accessible controls on Linux', async () => {
    const user = userEvent.setup();
    electronAPI.getPlatform.mockReturnValue('linux');

    render(<WindowControls />);

    await user.click(screen.getByRole('button', { name: 'Minimize' }));
    await user.click(screen.getByRole('button', { name: 'Maximize' }));
    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(electronAPI.minimizeWindow).toHaveBeenCalledOnce();
    expect(electronAPI.toggleMaximizeWindow).toHaveBeenCalledOnce();
    expect(electronAPI.closeWindow).toHaveBeenCalledWith(false);
  });

  it.each(['darwin', 'win32'])(
    'keeps native window controls on %s',
    (platform) => {
      electronAPI.getPlatform.mockReturnValue(platform);

      render(<WindowControls />);

      expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    }
  );
});
