# GTM feature

Home of the GTM screens (Accounts, Account page, Review and the Space GTM
settings tab; Home and Playbooks are planned),
following the feature-folder layout in
[ADR 0001](../../../docs/architecture/0001-repository-structure.md): each
feature owns its components, state and API calls.

- Domain rules live in Python (`libs/gtm`); this folder only presents them.
- Types for GTM data are written by hand in `types.ts` and checked against
  `libs/contracts/schemas` by `types.contract.test.ts`.
- Follow `docs/design-system/design.md` and `docs/product-terminology.md`,
  as `AGENTS.md` requires for all UI work.

## What is here

- `api.ts` — the Brain `/gtm` client. It turns the Brain's HTTP 200
  `{ "code": 100, … }` validation replies and the 409 approval conflicts into
  `GtmApiError`.
- `types.ts` — wire types, checked against `libs/contracts/schemas` by
  `types.contract.test.ts`.
- `accounts.ts` — one Account row per company domain, derived from runs.
- `hooks.ts`, `reviewerStore.ts`, `modelSettings.ts` — run polling, the review
  queue, the reviewer name kept on this device, and the model taken from
  Settings → Models. Runs and review items are scoped to the current Space.
- `spaceSettings.ts`, `spaceTab.tsx` — a Space's GTM settings form state and
  the GTM tab the Space page shows in the desktop app.
- `components/` — Accounts, the Account page, Review, the Space GTM settings,
  the No Space group and the Space switcher. Nothing is sent from
  any of them; Approve records a decision only.
- `mocks/fixtures.ts` — sample data for tests and `src/stories/gtm`.
