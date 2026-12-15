# Phase 5: save approved emails to the drafts folder

Plan: [docs/07-implementation/phases/phase-5.md](../../docs/07-implementation/phases/phase-5.md).
ADR: [0007](../../docs/architecture/0007-save-to-drafts.md).

- Decision 5, step A only: an approved email draft or sequence is saved to the
  Space mailbox's drafts folder over IMAP; a person sends it. No SMTP or send
  code in the Brain, enforced by a test.
- Owner answers 2026-12-15: drafts and sequences (LinkedIn stays copy-only);
  the password encrypted on this computer (Electron secret store, never in the
  database); suppression list and unsubscribe line now; automations later.
- Sequence subjects stay as written; the send day shows only in NorthGTM
  (owner, 2026-12-15). Unsubscribe is by reply; **Suppress recipient** adds a
  replier in one step.
- Six draft checks: **Recipient not suppressed** after **Recipient not
  human-owned**.
- Needs an app password; OAuth-only mailboxes (Microsoft 365 work accounts,
  Gmail without 2-Step Verification) wait for the Gmail and Microsoft step.
- Built, tested and reviewed 2026-12-15; accepted by the owner 2026-12-15.
- Open: a screen reader, real 200% zoom, a real provider mailbox, the
  partly saved sequence live, native-speaker translations. Legal advice on
  email law is still needed before direct sending.
