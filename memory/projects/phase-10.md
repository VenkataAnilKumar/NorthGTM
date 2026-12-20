# Phase 10: long lists

Lift the newest-200 limit from Accounts, the account page, Review, Playbooks,
Home counts and global search. Requirements written 2026-12-20
([phase-10.md](../../docs/07-implementation/phases/phase-10.md)), waiting for
owner review.

- Owner answers 2026-12-20: a search box on Accounts; global search runs in
  the Brain over every record; lists load 100 at a time with Show more and
  counts come from the Brain.
- Found: HubSpot import read company names but stored only the website.
  Owner answer 2026-12-20: store HubSpot company names (L-13); search matches
  website or name.
