# Phase 10: long lists

Lift the newest-200 limit from Accounts, the account page, Review, Playbooks,
Home counts and global search. Requirements written 2026-12-20
([phase-10.md](../../docs/07-implementation/phases/phase-10.md)). Reviewed 2026-12-20 against the code: L-3, L-4, L-5, L-9,
L-11, L-12 and L-13 sharpened; a run's website is stored only inside its
request, so the architecture needs it stored on its own.

- Owner answers 2026-12-20: a search box on Accounts; global search runs in
  the Brain over every record; lists load 100 at a time with Show more and
  counts come from the Brain.
- Found: HubSpot import read company names but stored only the website.
  Owner answer 2026-12-20: store HubSpot company names (L-13); search matches
  website or name.
- Requirements approved by the owner 2026-12-20. Design written and
  reviewed 2026-12-20: search field on Accounts, Show more on every long
  list, Brain counts, global search through the Brain (dialog limits 8/50
  kept, correcting L-9's 20).
- Design approved by the owner 2026-12-20, with company names shown on
  Accounts rows and global search rows. Architecture ADR 0012 written and
  reviewed 2026-12-20: `account_domain` column, `gtm_account_names`,
  `gtm_search_rows` (case-folded), cursor pages with totals, `/gtm/search`.
- Architecture approved by the owner 2026-12-20. Implementation 2026-12-20:
  Brain (columns, names, search rows, page and search endpoints, backfill
  2.2 s on 12,000 accounts and 20,000 runs) and app (paged Accounts with
  search, No Space, account page, Review, Playbooks, Brain counts, global
  search). Brain 421 passed, 2 skipped; app GTM tests 581 passed.
- Test stage 2026-12-20 in the desktop app on a seeded Space (2,631
  accounts, 250 pending, 150 No Space): passed after 6 fixes (Review and No
  Space Show-more focus, No Space group scrolls on its own, held search rows
  no longer count as a first load, **Move all** announcement
  `gtm-no-space-moved-all` and its focus). Fix 5 changes the design's
  "announcement unchanged"; flag it at review. L-10 (new records appear
  within 15 s) not checked.
- Review 2026-12-21 of 1e26724..d81bfa1: 10 findings, all fixed (backfill
  in one transaction, Select all keeps unticks via `except_domains`, paged
  list queue and 1,000-row refresh, every-Space account rows, Move all via
  temp table, search one row per account and empty query, run page reads
  by id, imported-account poll). Brain 424 passed, 2 skipped; app 578
  passed.
- Accepted by the owner 2026-12-21.
- Docs step 2026-12-21: guides (Accounts search and Show more, account
  Activity, Review, Playbooks runs, campaigns Select all found, No Space),
  release notes, product catalogue, specs (FR-17 built, US-04, US-13,
  glossary, journeys) and API reference (pages, account rows, search, new
  parameters on review items, accounts, campaigns and move).
