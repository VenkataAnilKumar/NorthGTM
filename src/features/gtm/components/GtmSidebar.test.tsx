// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useSpaceStore } from '@/store/spaceStore';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import GtmSidebar, { parseGtmView } from './GtmSidebar';

type SidebarProps = Parameters<typeof GtmSidebar>[0];

function sidebar(overrides: Partial<SidebarProps> = {}) {
  const props: SidebarProps = {
    view: 'home',
    onViewChange: vi.fn(),
    pendingReviewCount: 0,
    onOpenSessions: vi.fn(),
    ...overrides,
  };
  render(<GtmSidebar {...props} />);
  return {
    props,
    nav: screen.getByRole('navigation', { name: 'GTM' }),
  };
}

describe('GtmSidebar', () => {
  it('lists Home first, then Accounts, Campaigns, Deals, Playbooks, Review and Agents', () => {
    const { nav } = sidebar();
    expect(
      within(nav)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label'))
    ).toEqual([
      'Home',
      'Accounts',
      'Campaigns',
      'Deals',
      'Playbooks',
      'Review',
      'Agents',
    ]);
  });

  it('marks the current view', () => {
    const { nav } = sidebar({ view: 'home' });
    expect(within(nav).getByRole('button', { name: 'Home' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(
      within(nav).getByRole('button', { name: 'Review' })
    ).not.toHaveAttribute('aria-current');
  });

  it('shows the pending Review count with a spoken label', () => {
    const { nav } = sidebar({ pendingReviewCount: 3 });
    const review = within(nav).getByRole('button', { name: 'Review' });
    expect(review).toHaveTextContent('3');
    expect(review).toHaveAccessibleDescription('3 drafts waiting for review');
  });

  it('uses the singular label for one draft', () => {
    const { nav } = sidebar({ pendingReviewCount: 1 });
    expect(
      within(nav).getByRole('button', { name: 'Review' })
    ).toHaveAccessibleDescription('1 draft waiting for review');
  });

  it.each([0, null])('shows no count for %s', (count) => {
    const { nav } = sidebar({ pendingReviewCount: count });
    const review = within(nav).getByRole('button', { name: 'Review' });
    expect(review).toHaveTextContent(/^Review$/);
    expect(review).not.toHaveAttribute('aria-describedby');
  });

  it('switches views and opens Agents (the Session surface) by keyboard', async () => {
    const user = userEvent.setup();
    const { props } = sidebar();
    await user.tab();
    expect(document.activeElement).toHaveAccessibleName('Home');
    await user.tab();
    await user.tab();
    expect(document.activeElement).toHaveAccessibleName('Campaigns');
    await user.keyboard('{Enter}');
    expect(props.onViewChange).toHaveBeenCalledWith('campaigns');
    await user.tab();
    expect(document.activeElement).toHaveAccessibleName('Deals');
    await user.keyboard('{Enter}');
    expect(props.onViewChange).toHaveBeenCalledWith('deals');
    await user.tab();
    expect(document.activeElement).toHaveAccessibleName('Playbooks');
    await user.keyboard('{Enter}');
    expect(props.onViewChange).toHaveBeenCalledWith('playbooks');
    await user.tab();
    expect(document.activeElement).toHaveAccessibleName('Review');
    await user.keyboard('{Enter}');
    expect(props.onViewChange).toHaveBeenCalledWith('review');
    await user.tab();
    expect(document.activeElement).toHaveAccessibleName('Agents');
    await user.keyboard('{Enter}');
    expect(props.onOpenSessions).toHaveBeenCalledTimes(1);
  });
});

describe('parseGtmView', () => {
  it.each([
    [null, 'home'],
    ['', 'home'],
    ['unknown', 'home'],
    ['home', 'home'],
    ['accounts', 'accounts'],
    ['campaigns', 'campaigns'],
    ['playbooks', 'playbooks'],
    ['review', 'review'],
  ])('reads %s as %s', (value, view) => {
    expect(parseGtmView(value)).toBe(view);
  });

  describe('with a Space set up', () => {
    const initial = useSpaceStore.getState();
    afterEach(() => useSpaceStore.setState(initial, true));

    it('puts the Space switcher above the views, with no Back header', () => {
      useSpaceStore.setState({
        spaces: {
          'space-a': {
            id: 'space-a',
            name: 'Alpha',
            sourceType: 'folder',
            rootPath: '/work/alpha',
            status: 'active',
            schemaVersion: 1,
            createdAt: 0,
            updatedAt: 0,
          },
        },
        activeSpaceId: 'space-a',
      });
      const { nav } = sidebar();
      const switcher = screen.getByRole('button', {
        name: 'Space: Alpha. Switch Space',
      });
      expect(nav).not.toContainElement(switcher);
      expect(
        switcher.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
      expect(screen.queryByRole('button', { name: /back/i })).toBeNull();
    });
  });
});
