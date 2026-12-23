# GTM core (Phase 1)

**Status:** Released in 1.0.0 (2026-12-23).

## Built

- `account-outreach` playbook v2: research → draft, every step sees all inputs.
- Evidence: claims limited to opened web pages; other source kinds become
  unknowns. Provenance on brief and draft (`produced_by`).
- Fetch tool: GET only, private-address guard per hop, input leak guard, links
  kept as "text (URL)" (150 per page).
- Five draft checks; Approve blocked on failure; typed reviewer.
- Run cancel, 600 s timeout, 2 concurrent runs.
- UI: Accounts, account page, Research account dialog, Review; live region,
  focus after decisions; desktop only.

## Known gaps

Tracked in the [review log](../../docs/07-implementation/review-log.md#open-issues).
The ones that matter most:

- `backend/app/gtm/service.py` imports CAMEL directly (outside the contract).
- No delete path for runs, briefs or review items.
- Provenance lacks model identity; fetched pages aren't saved.
- Token use isn't stored, so cost per run can't be measured.
- No real-model end-to-end run recorded since the fixes.
