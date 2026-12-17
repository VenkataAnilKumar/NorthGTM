# Phase 7: campaigns

Plan: [docs/07-implementation/phases/phase-7.md](../../docs/07-implementation/phases/phase-7.md).
ADR: [0009](../../docs/architecture/0009-campaigns.md).

- Decision 4. Owner answers 2026-12-16: accounts ticked on **Accounts**;
  contact matched by title words from HubSpot contacts, no match skipped;
  Brain queue; **Account outreach** and **Outbound sequence** only; seniority
  picked once and raised by title words; accounts re-run when chosen again;
  paused after a restart, **Resume** with the model now selected; one slot
  kept free; campaign-only queries without the 200 limit; **Select all**
  resolved by the Brain; rerun scope chosen in the dialog. Sessions later.
- Limits: 1,000 accounts per campaign; all campaign runs together use
  `max(1, cap - 1)` slots (1 of the default 2).
- The model key stays in Brain memory only; never stored or returned.
  Validation errors no longer echo request values (found in review).
- Built 2026-12-16; tested and reviewed 2026-12-17; accepted by the owner
  2026-12-17.
- Open: a campaign of 10 or more accounts with a 7B-or-larger local model on
  a real machine, a screen reader, real 200% zoom, native-speaker
  translations, number formatting of counts.
