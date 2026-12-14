// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { proxyFetchGet } from '@/api/http';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResearchAccountForm } from '../hooks';
import ResearchAccountDialog from './ResearchAccountDialog';

const PREFILL: ResearchAccountForm = {
  playbookId: 'account-outreach',
  companyDomain: 'beta.example',
  persona: 'Head of Operations',
  angle: 'Faster month-end close',
  contactName: 'Dana Lee',
  contactTitle: 'VP Operations',
  contactEmail: 'dana@beta.example',
  seniority: 'vp',
};

const DEFAULTS = { persona: 'Space persona', angle: 'Space offer' };

// The platform server's configs, read for the search provider.
vi.mock('@/api/http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/http')>()),
  proxyFetchGet: vi.fn(),
}));
beforeEach(() => {
  vi.mocked(proxyFetchGet).mockReset();
  vi.mocked(proxyFetchGet).mockResolvedValue([]);
});

const NO_SEARCH_NOTE =
  'Research opens the company website and pages it links to. To find more pages, set up search in Settings, Connectors, Web search.';

function field(name: string) {
  return screen.getByRole('textbox', { name }) as HTMLInputElement;
}

describe('ResearchAccountDialog', () => {
  it('starts from the Space defaults', () => {
    render(
      <ResearchAccountDialog
        open
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
        defaults={DEFAULTS}
      />
    );
    expect(field('Company website').value).toBe('');
    expect(field('Who to write to').value).toBe('Space persona');
    expect(field('Offer').value).toBe('Space offer');
  });

  it('starts from a prefill, replacing what was typed before', async () => {
    const user = userEvent.setup();
    const props = {
      onOpenChange: vi.fn(),
      onSubmit: vi.fn(),
      defaults: DEFAULTS,
    };
    const { rerender } = render(<ResearchAccountDialog open {...props} />);
    await user.type(field('Company website'), 'other.example');

    rerender(<ResearchAccountDialog open={false} {...props} />);
    rerender(<ResearchAccountDialog open prefill={PREFILL} {...props} />);

    expect(field('Company website').value).toBe('beta.example');
    expect(field('Who to write to').value).toBe('Head of Operations');
    expect(field('Offer').value).toBe('Faster month-end close');
    expect(field('Contact name').value).toBe('Dana Lee');
    expect(field('Contact title').value).toBe('VP Operations');
  });

  it('submits the prefilled form as it is', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => undefined);
    render(
      <ResearchAccountDialog
        open
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
        defaults={DEFAULTS}
        prefill={PREFILL}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Start research' }));
    expect(onSubmit).toHaveBeenCalledWith(PREFILL);
  });

  it('gives focus back to the button that opened it', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Research account
          </button>
          <ResearchAccountDialog
            open={open}
            onOpenChange={setOpen}
            onSubmit={vi.fn()}
            defaults={DEFAULTS}
          />
        </>
      );
    }
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Research account' });
    opener.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(opener).toHaveFocus();
  });

  describe('search note', () => {
    const open = () =>
      render(
        <ResearchAccountDialog open onOpenChange={vi.fn()} onSubmit={vi.fn()} />
      );

    it('says research only opens linked pages when no search provider is set', async () => {
      open();
      expect(await screen.findByText(NO_SEARCH_NOTE)).toBeInTheDocument();
      expect(proxyFetchGet).toHaveBeenCalledWith('/api/v1/configs');
    });

    it('shows nothing with a provider set', async () => {
      vi.mocked(proxyFetchGet).mockResolvedValue([
        {
          config_group: 'Search',
          config_name: 'SEARXNG_URL',
          config_value: 'http://localhost:8080',
        },
      ]);
      open();
      await waitFor(() => expect(proxyFetchGet).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(screen.queryByText(NO_SEARCH_NOTE)).toBeNull();
    });

    it('shows nothing while the provider is unknown', async () => {
      vi.mocked(proxyFetchGet).mockRejectedValue(new Error('server down'));
      open();
      await waitFor(() => expect(proxyFetchGet).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(screen.queryByText(NO_SEARCH_NOTE)).toBeNull();
    });
  });
});
