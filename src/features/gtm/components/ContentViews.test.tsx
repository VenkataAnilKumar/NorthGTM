// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sampleBrief } from '../mocks/fixtures';
import type { Battlecard, CheckResult, LaunchKit, Sequence } from '../types';
import { BattlecardView, LaunchKitView, SequenceView } from './ContentViews';

function email(day: number, claimIds: string[]) {
  return {
    id: `run:sequence:day_${day}`,
    account_id: 'acme.example',
    contact_id: 'k1',
    channel: 'email' as const,
    subject: `Subject ${day}`,
    body: `Body for day ${day}`,
    claim_ids: claimIds,
    day,
  };
}

const SEQUENCE: Sequence = {
  id: 'run:sequence',
  account_id: 'acme.example',
  emails: [email(1, ['c1']), email(4, ['c1']), email(8, ['c1'])],
};

const CHECKS: CheckResult[] = [
  { name: 'claims_cited', passed: true, detail: null, part: 'day_1' },
  { name: 'claims_cited', passed: true, detail: null, part: 'day_4' },
  {
    name: 'adds_a_claim',
    passed: false,
    detail: 'uses no claim the earlier emails did not',
    part: 'day_4',
  },
  { name: 'claims_cited', passed: true, detail: null, part: 'day_8' },
];

function card(overrides: Partial<Battlecard> = {}): Battlecard {
  return {
    id: 'run:battlecard',
    account_id: 'acme.example',
    overview: ['c1'],
    products_and_pricing: [],
    who_they_sell_to: [],
    positioning: [
      {
        text: 'We close the books in days, not weeks.',
        claim_ids: ['c1'],
        offer_quote: 'close the books in days',
      },
    ],
    objections: [
      {
        objection: 'We already use Acme.',
        answer: 'Teams switch for the faster close.',
        claim_ids: ['c1'],
        offer_quote: 'faster close',
      },
    ],
    offer: 'We help finance teams close the books in days with a faster close.',
    positioning_in_offer: [true],
    objections_in_offer: [true],
    ...overrides,
  };
}

describe('SequenceView', () => {
  it('shows each email under its day with only its own checks', () => {
    render(<SequenceView sequence={SEQUENCE} checks={CHECKS} />);
    const days = screen.getAllByRole('heading', { level: 4 });
    expect(days.map((day) => day.textContent)).toEqual([
      'Day 1',
      'Day 4',
      'Day 8',
    ]);
    const checkLists = screen.getAllByRole('list', { name: 'Checks' });
    expect(checkLists).toHaveLength(3);
    expect(within(checkLists[0]).queryByText('Adds a claim')).toBeNull();
    expect(within(checkLists[1]).getByText('Adds a claim')).toBeInTheDocument();
    expect(screen.getByText('Body for day 8')).toBeInTheDocument();
  });
});

describe('BattlecardView', () => {
  it('lists claims by section and pairs each point with the Offer quote', () => {
    render(<BattlecardView card={card()} brief={sampleBrief()} />);
    expect(
      screen.getAllByText('Nothing found on the pages opened.')
    ).toHaveLength(3);
    expect(
      screen.getByRole('heading', { name: 'How we position against them' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('We close the books in days, not weeks.')
    ).toBeInTheDocument();
    expect(screen.getByText('“close the books in days”')).toBeInTheDocument();
    expect(screen.getAllByText('From your Space settings')).toHaveLength(2);
    expect(screen.getByText('We already use Acme.')).toBeInTheDocument();
  });

  it('never labels a quote that is not in the Offer as Space settings', () => {
    render(
      <BattlecardView
        card={card({ positioning_in_offer: [false] })}
        brief={sampleBrief()}
      />
    );
    expect(screen.getByText('Not in your Offer')).toBeInTheDocument();
    expect(screen.getAllByText('From your Space settings')).toHaveLength(1);
  });

  it('asks for an Offer instead of positioning when the Space had none', () => {
    render(
      <BattlecardView
        card={card({ offer: '', positioning: [], objections: [] })}
        brief={sampleBrief()}
      />
    );
    expect(
      screen.getByText(
        "Add an Offer in this Space's GTM settings to get positioning and objections."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Objections and answers' })
    ).toBeNull();
  });
});

describe('LaunchKitView', () => {
  it('shows the email, the one-pager and numbered slides', () => {
    const kit: LaunchKit = {
      id: 'run:launch_kit',
      account_id: 'acme.example',
      email: { subject: 'Acme 2.0 is out', body: 'Read more.', claim_ids: [] },
      one_pager: {
        title: 'Acme 2.0',
        paragraphs: [{ text: 'It ships today.', claim_ids: ['c1'] }],
      },
      slides: [
        { title: 'What is new', bullets: [{ text: 'Faster', claim_ids: [] }] },
        { title: 'Who it is for', bullets: [] },
      ],
    };
    render(<LaunchKitView kit={kit} />);
    expect(screen.getByText('Acme 2.0 is out')).toBeInTheDocument();
    expect(screen.getByText('It ships today.')).toBeInTheDocument();
    expect(screen.getByText('Slide 1: What is new')).toBeInTheDocument();
    expect(screen.getByText('Slide 2: Who it is for')).toBeInTheDocument();
  });
});
