# Phase 3.5: quoted claims

Plan: [docs/07-implementation/phases/phase-3-5.md](../../docs/07-implementation/phases/phase-3-5.md).
ADR: [0004](../../docs/architecture/0004-quoted-claims.md).

- Fixes the check half of issue 63: each claim and signal quotes 20 to 300
  characters from a page it cites; `check_quotes` in `libs/gtm/evidence.py`
  looks for it in the text the tools returned (kept in memory by
  `OpenedUrls.pages`). No match: claim loses its sources, signal is removed,
  an unknown says why.
- Owner decisions 2026-12-11: small models losing most claims is accepted;
  quotes 20 to 300 characters; Q-3 match rule includes NFKC and removing web
  addresses.
- Built, tested and reviewed 2026-12-11; accepted by the owner 2026-12-11.
- Issue 63 stays open for drafts that present the prospect's products as the
  offer. Issue 74 (large pages read as empty) is fixed by Phase 3.6.
