// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { fetchGetBlob } from '@/api/http';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exportFileName } from '../api';
import { sampleReviewView } from '../mocks/fixtures';
import type { ReviewItemView } from '../types';
import ApprovedActions from './ApprovedActions';

vi.mock('@/api/http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/http')>()),
  fetchGetBlob: vi.fn(),
}));

function approved(overrides: Partial<ReviewItemView> = {}): ReviewItemView {
  const view = sampleReviewView(undefined, {
    status: 'approved',
    decided_by: 'Dana',
    decided_at: '2026-12-14T10:00:00Z',
  });
  return { ...view, ...overrides };
}

let writeText: ReturnType<typeof vi.fn>;

/** user-event installs its own clipboard, so ours replaces it after. */
function setupUser() {
  const user = userEvent.setup();
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  return user;
}

beforeEach(() => {
  writeText = vi.fn(async () => undefined);
  vi.mocked(fetchGetBlob).mockReset();
});

describe('ApprovedActions', () => {
  it('copies an approved draft and says so', async () => {
    const user = setupUser();
    const view = approved();
    render(<ApprovedActions view={view} />);
    await user.click(screen.getByRole('button', { name: 'Copy email' }));
    expect(writeText).toHaveBeenCalledWith(
      `${view.draft!.subject}\n\n${view.draft!.body}`
    );
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Copied');
  });

  it('explains a copy the clipboard refused', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    const user = setupUser();
    render(<ApprovedActions view={approved()} />);
    await user.click(screen.getByRole('button', { name: 'Copy email' }));
    expect(
      screen.getByText("Couldn't copy. Select the text and copy it instead.")
    ).toBeInTheDocument();
  });

  it('downloads a battlecard as the Brain renders it, and copies the same Markdown', async () => {
    // jsdom's Blob has no text(); the app's Chromium does.
    const markdown = new Blob(['# acme.example\n']);
    Object.assign(markdown, { text: async () => '# acme.example\n' });
    vi.mocked(fetchGetBlob).mockResolvedValue(markdown);
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const createObjectURL = vi.fn(() => 'blob:x');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const user = setupUser();
    render(
      <ApprovedActions
        view={approved({
          draft: null,
          battlecard: {
            id: 'run:battlecard',
            account_id: 'acme.example',
            overview: [],
            products_and_pricing: [],
            who_they_sell_to: [],
            positioning: [],
            objections: [],
            offer: '',
            positioning_in_offer: [],
            objections_in_offer: [],
          },
        })}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Download' }));
    expect(fetchGetBlob).toHaveBeenCalledWith(
      expect.stringMatching(/\/gtm\/review-items\/.+\/export$/),
      { format: 'md' }
    );
    expect(createObjectURL).toHaveBeenCalled();
    expect(click).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith('# acme.example\n');
  });

  it('names a failed export when copying a battlecard', async () => {
    vi.mocked(fetchGetBlob).mockRejectedValue(new Error('not approved'));
    const user = setupUser();
    render(
      <ApprovedActions
        view={approved({
          draft: null,
          battlecard: {
            id: 'run:battlecard',
            account_id: 'acme.example',
            overview: [],
            products_and_pricing: [],
            who_they_sell_to: [],
            positioning: [],
            objections: [],
            offer: '',
            positioning_in_offer: [],
            objections_in_offer: [],
          },
        })}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await screen.findByText(/^Couldn't copy: /)).toBeInTheDocument();
    expect(writeText).not.toHaveBeenCalled();
  });

  it('reports a failed download', async () => {
    vi.mocked(fetchGetBlob).mockRejectedValue(new Error('not approved'));
    const user = setupUser();
    render(
      <ApprovedActions
        view={approved({
          draft: null,
          launch_kit: {
            id: 'run:launch_kit',
            account_id: 'acme.example',
            email: { subject: 'S', body: 'B', claim_ids: [] },
            one_pager: { title: 'T', paragraphs: [] },
            slides: [],
          },
        })}
      />
    );
    expect(
      screen.getByRole('button', { name: 'Copy one-pager' })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Download slides' }));
    expect(await screen.findByText(/^Couldn't download: /)).toBeInTheDocument();
  });
});

describe('exportFileName', () => {
  it('names a file as the Brain does', () => {
    expect(
      exportFileName(
        'launch-kit',
        'Acme.Example/launch',
        '2026-12-14T10:00:00Z',
        'pptx'
      )
    ).toBe('launch-kit-acme.example-launch-2026-12-14.pptx');
  });
});
