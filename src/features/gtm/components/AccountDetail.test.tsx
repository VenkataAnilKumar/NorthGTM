// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GtmApiError } from '../api';
import { sampleRun } from '../mocks/fixtures';
import type { Source } from '../types';
import AccountDetail from './AccountDetail';
import { isSafeHttpUrl } from './Evidence';

function setup(props: Partial<Parameters<typeof AccountDetail>[0]> = {}) {
  const onRetry = vi.fn();
  render(
    <AccountDetail
      domain="acme.example"
      runs={[]}
      loading={false}
      error={null}
      onRetry={onRetry}
      onBack={vi.fn()}
      onOpenReview={vi.fn()}
      {...props}
    />
  );
  return { onRetry };
}

describe('AccountDetail load states', () => {
  it('shows a loading state, not "not found", while runs load', () => {
    setup({ loading: true });
    expect(
      screen.getByRole('status', { name: 'Loading accounts' })
    ).toBeTruthy();
    expect(screen.queryByText(/No research found/)).toBeNull();
  });

  it('shows the error with Try again instead of "not found" after a failed load', async () => {
    const user = userEvent.setup();
    const { onRetry } = setup({ error: new GtmApiError('request', 'down') });
    expect(screen.getByText(/down/)).toBeTruthy();
    expect(screen.queryByText(/No research found/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('says not found only after a successful load with no matching run', () => {
    setup();
    expect(
      screen.getByRole('heading', { name: /No research found/ })
    ).toBeTruthy();
  });

  it('offers to research the account from its empty state', async () => {
    const user = userEvent.setup();
    setup({ onResearch: vi.fn(async () => undefined) });
    await user.click(screen.getByRole('button', { name: 'Research account' }));
    const dialog = await screen.findByRole('dialog');
    // The company is filled in from the account page.
    expect(within(dialog).getByLabelText(/Company website/)).toHaveValue(
      'acme.example'
    );
  });

  it('shows the research once the run is there', () => {
    setup({ runs: [sampleRun()] });
    expect(screen.getByText('Acme sells logistics software.')).toBeTruthy();
  });
});

describe('source links', () => {
  const baseSource: Source = {
    id: 's9',
    origin: 'web',
    title: 'Odd page',
    url: 'https://acme.example/',
    retrieved_at: '2026-12-01T09:30:00Z',
  } as Source;

  it('allows only http and https', () => {
    expect(isSafeHttpUrl('https://acme.example/a')).toBe(true);
    expect(isSafeHttpUrl('http://acme.example')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>1</script>')).toBe(false);
    expect(isSafeHttpUrl('not a url')).toBe(false);
  });

  it.each(['javascript:alert(1)', 'data:text/html,<b>x</b>'])(
    'renders %s as plain text, never a link',
    (url) => {
      const run = sampleRun();
      const [first] = run.result!.brief!.sources;
      run.result!.brief!.sources[0] = { ...baseSource, id: first.id, url };
      setup({ runs: [run] });
      expect(screen.getByText(url)).toBeTruthy();
      expect(document.querySelector(`a[href="${url}"]`)).toBeNull();
    }
  );

  it('renders an https source as a link', () => {
    setup({ runs: [sampleRun()] });
    expect(
      document.querySelector('a[href="https://acme.example/"]')
    ).toBeTruthy();
  });
});

describe('AccountDetail Session action', () => {
  it('shows the Session action in the header row', () => {
    setup({
      runs: [sampleRun()],
      sessionAction: <button type="button">New session</button>,
    });
    expect(screen.getByRole('button', { name: 'New session' })).toBeTruthy();
  });
});
