# Phase 4.5: edit before approving

Plan: [docs/07-implementation/phases/phase-4-5.md](../../docs/07-implementation/phases/phase-4-5.md).
ADR: [0006](../../docs/architecture/0006-edit-before-approving.md).

- US-14. Every kind in **Review** can be edited while pending, only in
  **Review**; the editor picks claims; anyone can approve an edit once checks
  pass, the editor included. Only the original and the latest edit are kept.
- `PlaybookRun.edit` beside the original; `ReviewItem.revision` guards save,
  discard, approve and reject.
- A claim with no source that a piece already uses is listed, marked **No
  source**, so it can be unticked; it can't be added.
- Built, tested and reviewed 2026-12-15; accepted by the owner 2026-12-15.
- Open: issue 78 (run notice says "Draft ready" for every kind); a screen
  reader check.
