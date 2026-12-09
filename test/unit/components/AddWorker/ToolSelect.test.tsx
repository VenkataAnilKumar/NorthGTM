// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import '@/api/http';

import ToolSelect from '@/components/AddWorker/ToolSelect';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/api/http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/http')>()),
  proxyFetchGet: vi.fn().mockResolvedValue([]),
}));

describe('ToolSelect', () => {
  it('explains that only local connectors are picked per agent', () => {
    render(<ToolSelect onShowEnvConfig={vi.fn()} />);

    const note = screen.getByText(
      'Add your local connectors here. Remote connectors are added to every agent automatically.'
    );
    expect(screen.getByRole('textbox', { name: 'Agent Tool' })).toHaveAttribute(
      'aria-describedby',
      note.id
    );
  });
});
