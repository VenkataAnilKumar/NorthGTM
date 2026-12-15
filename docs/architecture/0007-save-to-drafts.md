# ADR 0007: Save approved emails to the mailbox drafts folder

- **Status:** Accepted (2026-12-15)
- **Date:** 2026-12-15
- **Deciders:** project owner
- **Scope:** the Space mailbox and its password, the suppression list, the
  **Recipient not suppressed** check, building the email, saving it over IMAP,
  and the save record. Plan: [Phase 5](../07-implementation/phases/phase-5.md).

## Context

- Approved items live in `review_items`; `GtmStore.decide` approves inside one
  `BEGIN IMMEDIATE` transaction, and `check_output` (`libs/gtm/runner.py`)
  checks a run's current output against a `SendPolicy`.
  `GtmStore._recheck_pending` reruns the checks of pending items when the
  Space settings change.
- Space GTM settings are stored in the Brain's GTM SQLite store, keyed by
  `space_id` ([ADR 0002](0002-space-gtm-settings.md)).
- The desktop app already has an encrypted secret store:
  `electron/main/workspaceSecrets`. The renderer can put, check and delete a
  value over IPC and gets back a `secret_ref`; it can never read a value back.
  The Brain resolves a value only through a loopback broker that needs a
  capability passed at spawn and the full binding (`secret_ref`,
  `account_scope_digest`, `space_id`, `revision_id`, `slot_id`). Values are
  encrypted with Electron `safeStorage`; `put` refuses when the operating
  system offers no encryption. Workspace bundles use it today
  (`WorkspaceBundleInstallWizard.tsx`, `backend/app/workspace_bundle/secrets.py`).
- Python's standard library has `imaplib`, `ssl` and `email`. No new
  dependency is needed.

## Decision

### 1. The password stays in the existing secret store

- The renderer stores the app password with `workspaceSecretPut`, binding
  `account_scope_digest` (the same digest workspace bundles use for the
  signed-in user), `space_id`, `revision_id = "gtm-mailbox"` and
  `slot_id = "imap-password"`, and sends only the returned `secret_ref` and
  digest to the Brain.
- The Brain resolves the value through `WorkspaceSecretBroker` for each test
  or save, holds it only in the IMAP call, and never stores, logs or returns
  it. `GET` of the mailbox reports `password_state` from the broker's
  `verify` (`available`, `missing`, `needs_rebind`).
- Electron gains one IPC handler, `workspace-secret:encryption-available`,
  returning `safeStorage.isEncryptionAvailable()`, so Space settings can show
  the "can't encrypt" state before any input.
- On **Change**, the new password is stored first; if the Brain's test fails
  the renderer deletes the new secret, and if it passes the renderer deletes
  the old one. **Remove mailbox** deletes the Brain's row, then the secret.

### 2. Libraries (`libs/gtm`)

- `mail.py`:
  - `valid_email(address) -> bool`: the M-7 rule (one `@`, a domain with a
    dot, no spaces or control characters, at most 254 characters).
  - `normalize_suppression(entry)`: lowercased address, or `@domain`; refuses
    anything else.
  - `is_suppressed(address, entries) -> str | None`: the matching entry.
  - `build_draft_message(...) -> (bytes, message_id)`: an
    `email.message.EmailMessage` with policy `email.policy.SMTP` (CRLF line
    ends, as IMAP expects): From, To, Subject, Date (local time with offset),
    Message-ID (`make_msgid` on the sender's domain), `List-Unsubscribe:
<mailto:{sender}?subject=unsubscribe>`, plain-text UTF-8 body ending with
    a blank line and the unsubscribe line. Header values are checked for line
    breaks.
  - `parse_suppression_csv(...)`: the account-import CSV rules with an
    `email` column, up to 1 MB and 10,000 rows.
- `SendPolicy` gains `suppressed: tuple[str, ...]`, excluded from the stored
  settings JSON; the store fills it from the suppression table whenever it
  builds a policy for checks. `check_draft` adds **Recipient not suppressed**
  after **Recipient not human-owned**, so drafts and sequences (which run the
  draft checks per email) get it with no other signature change.
- `SpaceSettings` gains `unsubscribe_line: str` (empty, or 10 to 200
  characters). Empty stays valid so existing Spaces load.

### 3. Brain

- **Store** (`backend/app/gtm/store.py`), three new tables:

  | Table              | Columns                                                                                                                                                                                        |
  | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `gtm_mailboxes`    | `space_id` (key), `host`, `port`, `security` (`tls`/`starttls`), `username`, `sender_name`, `sender_address`, `drafts_folder`, `secret_ref`, `account_scope_digest`, `updated_at`              |
  | `gtm_suppressions` | `space_id`, `entry`, `added_at`; key (`space_id`, `entry`)                                                                                                                                     |
  | `gtm_draft_saves`  | `id`, `review_item_id`, `space_id`, `day` (null for a draft), `saved_by`, `approver`, `mailbox_address`, `recipient`, `folder`, `message_id`, `status` (`saved`/`failed`), `failed_step`, `at` |

  Adding or removing suppressions runs `_recheck_pending` for the Space in the
  same transaction, as a settings save does.

- **IMAP** (`backend/app/gtm/imap_drafts.py`): `imaplib.IMAP4_SSL` or
  `IMAP4` + `starttls`, both with `ssl.create_default_context()` (certificates
  verified), `timeout=20`. Steps `connect`, `tls`, `login`, `drafts_folder`,
  `save`; each maps its exception to that step. The drafts folder is the
  `LIST` entry flagged `\Drafts` (RFC 6154), else `Drafts`, unless set.
  `APPEND` with the `\Draft` flag. Runs in a worker thread.
- **Save** (`GtmService.save_to_drafts`):
  1. Refuse unless the item is approved, the run has a Space, the Space has a
     mailbox and an unsubscribe line, and the kind is an email draft or a
     sequence.
  2. Take a per-item in-process lock; a second request gets 409 (M-17).
  3. Recheck the current output with the Space's current policy and
     suppressions; refuse with the failing check (M-6).
  4. Pick the recipient (contact address if valid, else the request's), check
     validity and suppression.
  5. Resolve the password, open one IMAP session, `APPEND` each email still
     unsaved (for a sequence, days without a `saved` row), recording a row per
     email as it succeeds or fails; stop at the first failure (M-14).
- **API** (`gtm_controller.py`, all under the desktop capability header):
  - `GET`, `PUT`, `DELETE /gtm/spaces/{space_id}/mailbox`; `PUT` tests and
    saves, and returns 422 with `{step, message}` on a failed test.
  - `GET /gtm/spaces/{space_id}/suppressions?q=&limit=100`, `POST` (one
    entry), `DELETE /…/suppressions/{entry}`, `POST /…/suppressions/import`.
  - `POST /gtm/review-items/{item_id}/save-to-drafts` with `saved_by`,
    optional `recipient`, and `again` (needed when a save exists).
  - `ReviewItemView` gains `saves`: the latest save per day, enough for the
    card's meta line and the dialog's **Saved** / **Not saved** tags.
- **No sending:** a test fails if `smtplib`, `SMTP` or a Gmail or Microsoft
  send endpoint appears under `backend/app/gtm` or `libs/`.

### 4. Contracts and app

- `libs/contracts` regenerates for the settings, mailbox, suppression and
  save shapes; app types follow.
- Space settings: the unsubscribe line in the existing form; new
  `GtmMailboxSettings` and `GtmSuppressionList` components in the Space GTM
  tab only.
- Review: `SaveToDraftsDialog`, the meta line and **Suppress recipient**,
  hidden when `isDesktop()` is false.

## Options rejected

- **IMAP from Electron main (Node):** Node has no IMAP client; it would add a
  dependency. Python's `imaplib` is in the standard library.
- **A new secret store or the OS keychain directly:** the existing vault
  already encrypts with `safeStorage`, binds values to a scope and keeps them
  out of the renderer.
- **Password in the GTM database, encrypted by the Brain:** the Brain has no
  key it could keep safer than the database file.
- **Suppression list inside the settings JSON:** a 10,000-entry list would be
  rewritten on every settings save and couldn't be searched.
- **SMTP "send to self" or an `.eml` download:** both are new ways out that
  the decision doesn't cover.

## Risks

- **Certificates:** a mail server with a self-signed certificate is refused.
  That is deliberate; the test step names TLS.
- **`\Drafts` detection:** a server without RFC 6154 flags and with a
  differently named folder needs the folder set by hand; the error says so.
- **A save that times out after `APPEND` reached the server** is recorded as
  failed, and a retry can leave a second copy in the folder. The person sees
  both in their mail app; nothing is sent.
- **The drafts are on the mail provider's servers**, outside this computer,
  as any draft in that mailbox is.
