# GTM feature

Home of the GTM screens (Home, Accounts, Account page, Review and the Space
GTM settings tab; Playbooks are planned),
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
  Settings → Models. Runs and review items are scoped to the current Space;
  `pages/Gtm.tsx` holds one runs list and one pending Review queue for that
  Space, shared by Home, Review and the sidebar count. The reviewer name a
  decision was recorded with is kept in `localStorage` under
  `northgtm.gtm.reviewer-name` and fills an empty field when the local
  profile has no name.
- `runsPoll.ts` — the one runs poll behind `useGtmRuns`. The GTM page and the
  run notifier read it together: one timer, and each tick fetches every list
  a reader needs once.
- `onboarding.ts` — GTM setup on Home: the setup status (`new`, `active`,
  `skipped`, `done`) kept on this device in `localStorage` under
  `northgtm.gtm.onboarding`, each step's progress read from the model, the
  Space's settings and the runs, the providers a GTM run can use, and
  creating a named Space in place.
- `spaceSettings.ts`, `spaceTab.tsx` — a Space's GTM settings form state and
  the GTM tab the Space page shows in the desktop app.
- `accountSessions.ts`, `sessionContext.ts` — the Sessions linked to an
  account, and the first message of a Session started from an account page.
- `components/` — Home with its setup steps (`GtmOnboarding`) and empty
  state, Accounts, the Account page with its Sessions menu, Review, the Space
  GTM settings (full, or the `basics` variant used in setup), the No Space
  group and the Space switcher. Empty Home, Accounts, account page and Review
  use `HomeHubEmptyState`. Nothing
  is sent from any of them; Approve records a decision only.
- `mocks/fixtures.ts` — sample data for tests and `src/stories/gtm`.
