# Phase 3: research depth

Plan: [docs/07-implementation/phases/phase-3.md](../../docs/07-implementation/phases/phase-3.md).

## Status

- Requirements R-1 to R-35 and the design approved by the owner 2026-12-11.
- Architecture: ADR 0003, approved 2026-12-11 with the R-7 change (no byte limit for the browser). Browser runs in Electron main (CDP has no isolated contexts; spike 2026-12-11). Built, tested and reviewed 2026-12-11 (review log entry of that date). Accepted by the owner 2026-12-11, with the search criterion open.
- Open exit criterion: no run opened a page found by search; qwen2.5 3B never calls search or the browser, 7B times out on CPU here. Owner chose (2026-12-11) to check it on a real machine with a 7B+ local model, with Phase 2's criteria (issue 68).
- Logged from test and review: issues 63 (worse), 69 to 73.

## Owner decisions

- Searches containing any private input, including the contact's name, stay
  refused (R-5). Contact data waits for Phase 6 providers.
- Accounts with no runs can be removed; an import can be undone. Accounts
  with runs can't be removed (needs FR-15).
- SearXNG is run by the user; NorthGTM only connects to it. Google
  Programmable Search is the optional provider.
- `account-outreach` keeps working with `fetch_url` alone (R-34).
