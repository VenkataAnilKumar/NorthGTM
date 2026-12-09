// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
}));

vi.mock('@/api/http', () => ({
  proxyFetchGet: http.get,
  proxyFetchPut: http.put,
}));

import SettingPrivacy from '@/components/Settings/Privacy';

describe('Privacy settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    http.get.mockResolvedValue({ help_improve: false });
    http.put.mockResolvedValue({});
  });

  it('names the data-handling disclosure button after its row title', async () => {
    render(<SettingPrivacy />);

    const toggle = screen.getByRole('button', {
      name: 'How we handle your data',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAttribute('aria-controls', 'how-we-handle-your-data');
    expect(document.getElementById('how-we-handle-your-data')).toBeVisible();
    expect(await screen.findByRole('switch')).toBeInTheDocument();
  });
});
