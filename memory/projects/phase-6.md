# Phase 6: import accounts and contacts from HubSpot

Plan: [docs/07-implementation/phases/phase-6.md](../../docs/07-implementation/phases/phase-6.md).
ADR: [0008](../../docs/architecture/0008-hubspot-import.md).

- Decision 8, HubSpot read-only. Owner answers 2026-12-15: a service key (or
  a legacy private-app token) pasted by the person, not OAuth; companies and
  contacts; data providers in a later phase; tested against a fake, with the
  real-account run left to the owner.
- Key in the Electron secret store (revision `gtm-hubspot`, slot
  `service-key`), never in the database, logs or replies.
- Limits: 10,000 companies, 50,000 contacts, 100 contacts per company, 10
  requests a second; `429` waited out up to 60 s, three in a row stop it.
- Contacts are personal data: deletable per account, removed with their
  account, never given to research or search.
- **Accounts** shows 100 rows at a time since a 10,000-company import crashed
  the window.
- Built, tested and reviewed 2026-12-15; accepted by the owner 2026-12-16.
- Open: a real HubSpot account, a screen reader, real 200% zoom,
  native-speaker translations, number formatting of counts.
