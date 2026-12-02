# GTM feature

Home of the GTM screens (Accounts, Account, Review, Context, Plays, Signals),
following the feature-folder layout in
[ADR 0001](../../../docs/architecture/0001-repository-structure.md): each
feature owns its components, state and API calls.

- Domain rules live in Python (`libs/gtm`); this folder only presents them.
- Types for GTM data will be generated from `libs/contracts/schemas`, not
  written by hand.
- Follow `docs/design-system/design.md` and `docs/product-terminology.md`,
  as `AGENTS.md` requires for all UI work.
