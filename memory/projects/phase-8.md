# Phase 8: Analyst role

Plan: [docs/07-implementation/phases/phase-8.md](../../docs/07-implementation/phases/phase-8.md).
ADR: [0010](../../docs/architecture/0010-pipeline-digest.md).
Guide: [Write a pipeline digest](../../docs/guides/pipeline-digest.md).

- Owner answers 2026-12-17: deals from a CSV export or from HubSpot with the
  saved key; code computes the figures and the model writes only the
  summary; "weekly" means comparing with the previous export from the same
  source, started by hand; the Analyst preset gets Terminal and File Write;
  a digest covers every pipeline.
- Limits: CSV 2 MB and 5,000 rows; HubSpot 5,000 deals; one currency; up to
  10 deals per figure sent to the model; summary at most 200 words.
- **Figures traced** checks only that each number is in the digest. Owner
  decision after the test stage: keep it, and the guide tells the person to
  read the summary against the figures (qwen2.5 3B wrote wrong summaries
  that passed).
- Review fixes (1a1c46c): deal IDs trace only whole; a deal closing on the
  export's day counts in **Closing in the next 30 days**; HubSpot close dates
  are read in the account's time zone.
- Built and tested 2026-12-17; reviewed 2026-12-17; accepted by the owner
  2026-12-17.
- Open: the digest with a 7B-or-larger local model on a real machine; a
  HubSpot load with a real account (the deals and account-info scopes,
  `deal_currency_code`, how a picked close date is stored); a screen reader;
  real 200% zoom; native-speaker translations.
