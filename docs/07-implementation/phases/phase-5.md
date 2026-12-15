# Phase 5 plan: save approved emails to the mailbox drafts folder

Status: Requirements written 2026-12-15, waiting for owner approval · Updated: 2026-12-15

Phase 5 builds the first step of
[decision 5](../open-decisions.md#5-first-sending-channel-and-provider): an
approved email is saved to the drafts folder of the Space's mailbox over IMAP,
and a person sends it from their own mail app. NorthGTM still sends nothing.
Direct sending over Gmail or Microsoft (step C), and scheduled or
signal-driven runs, are later phases. It follows the
[six stages](../phase-process.md).

## 1. Requirements

Today an approved email leaves NorthGTM only by **Copy**: the person pastes it
into their mail app and types the address. Phase 5 puts it in their drafts
folder with the address, subject, body and an unsubscribe line already in
place, and records that it happened.

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Source            |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| M-1  | A Space can have one mailbox: IMAP host, port, username, the sender's address and name, and an app password. It is set in Space settings, in the desktop app only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Owner, decision 5 |
| M-2  | The app password is stored in the app's encrypted secret store (the operating system's keychain through Electron). It is never written to the GTM database, a log, an error message or an export, and is never shown again after saving. If the operating system offers no encryption, saving a mailbox is refused with the reason.                                                                                                                                                                                                                                                                                                                                   | Owner             |
| M-3  | Saving a mailbox tests it: connect with TLS on any port, either TLS from the start (usually 993) or STARTTLS (usually 143); an unencrypted connection is refused. Then log in and find the drafts folder (the folder marked `\Drafts`, else one named `Drafts`). A failure names the step that failed (connect, TLS, login, drafts folder) and the mailbox isn't saved. The person can set the folder name by hand. A refused login says that the mailbox needs an app password, and that mailboxes allowing only OAuth sign-in (Microsoft 365 work accounts, Gmail without 2-step verification) can't be used yet. _(Revised in review: any port, with a TLS mode.)_ | Decision 5        |
| M-4  | **Remove mailbox** deletes the settings and the stored password.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | M-2               |
| M-5  | An approved email draft has **Save to drafts**. An approved sequence has **Save to drafts**, which saves all 3 emails with their subjects as written, in day order. NorthGTM shows when to send each one (Day 1, Day 4, Day 8, counted from the save) on the item; nothing about the day is added to the email. LinkedIn drafts, battlecards and launch kits have no **Save to drafts**; they keep **Copy** and **Download**. _(Revised: the day was a subject prefix the recipient would see if it wasn't removed.)_                                                                                                                                                 | Owner             |
| M-6  | The Brain saves only an item that is approved and whose checks all pass when rechecked at save time, against the Space's current send policy and suppression list. Anything else is refused with the reason, whatever the request says. An approved item that fails the recheck stays approved, can't be saved, and shows the failing check; approved items can't be edited, so the fix is a change to the policy or the list. This is the only path out, and the Brain has no code that sends mail (no SMTP, no Gmail or Microsoft sending). _(Revised in review: an approved item that fails the recheck.)_                                                         | FR-10, US-35      |
| M-7  | The recipient is the contact's email address. If the contact has none, or it isn't a valid address (one `@`, a domain with a dot, no spaces, at most 254 characters), the person types one when saving; it must be valid and is recorded with the save. _(Revised in review: the contact's address isn't validated today, so it is checked here.)_                                                                                                                                                                                                                                                                                                                    | FR-10             |
| M-8  | Each saved email is plain text in UTF-8, with From (the mailbox's sender), To, Subject, Date (the computer's time with its offset) and a Message-ID, marked as a draft. The body is the approved text (the edited version if there is one), then a blank line, then the Space's unsubscribe line. It also carries a `List-Unsubscribe` header with a `mailto:` link to the sender's address.                                                                                                                                                                                                                                                                          | FR-14, owner      |
| M-9  | A Space has an **Unsubscribe line** in its GTM settings, 10 to 200 characters, for example "Reply 'unsubscribe' and I won't email you again." **Save to drafts** is unavailable until it is set. It isn't counted by **Length**.                                                                                                                                                                                                                                                                                                                                                                                                                                      | FR-14, owner      |
| M-10 | A Space has a suppression list of email addresses and whole domains (`@example.com`). A person can add one, remove one, and import a CSV with an `email` column (up to 1 MB and 10,000 rows; skipped rows are listed with their reason).                                                                                                                                                                                                                                                                                                                                                                                                                              | FR-14, owner      |
| M-11 | A new draft check, **Recipient not suppressed**, fails when the contact's address or its domain is on the Space's suppression list, so **Approve** is blocked. A draft with no contact address passes it; an address typed under M-7 is checked at save time. Pending items are rechecked when the list changes, as they are when the send policy changes. The draft checks become six; the glossary, the terminology guide and `CLAUDE.md` list it. _(Revised in review: no address, and the docs that list the checks.)_                                                                                                                                            | FR-14             |
| M-12 | Saving needs a name in **Reviewing as**. Every save is recorded: the item, that name, the approver, the mailbox's address, the recipient, the folder, the time and each email's Message-ID. A failed save records the step that failed, with no password or message text. _(Revised in review: the name is required.)_                                                                                                                                                                                                                                                                                                                                                | FR-10, FR-3       |
| M-13 | The item shows **Saved to drafts by {name}, {time}** in **Review** and on its account or run page. Saving again is allowed after a confirmation that names the earlier save; each save is recorded.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | M-12              |
| M-14 | A sequence is saved as 3 separate drafts. If one fails, the ones already saved are reported by day and recorded, and nothing is retried by itself. **Save to drafts** then saves only the days not yet saved, so no email is saved twice by a retry. _(Revised in review: a retry saves only the missing days.)_                                                                                                                                                                                                                                                                                                                                                      | M-5               |
| M-15 | Connecting and saving each have a 20-second limit. A slow or unreachable server fails with the step and the limit, and the item stays approved.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | M-3               |
| M-16 | The mailbox connection is direct; it doesn't use the research proxy setting. The address checks research uses (no private or local addresses) don't apply: a mailbox on a local network is allowed, because the person set it.                                                                                                                                                                                                                                                                                                                                                                                                                                        | Phase 2 proxy     |
| M-17 | Only one save runs at a time for an item; a second request while one runs is refused, so a double click can't save two copies. _(Added in review.)_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | M-13              |
| M-18 | An item from a run with no Space has no **Save to drafts**; its card says the run has no Space, so no mailbox. _(Added in review.)_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | M-1               |
| M-19 | A saved item has **Suppress recipient**, which adds its recipient to the Space's suppression list after a confirmation. The Space settings show the unsubscribe line beside the list, with a note that requests arrive as replies in the mailbox and are added by hand. _(Added: unsubscribe requests arrive by reply until inbox reading ships.)_                                                                                                                                                                                                                                                                                                                    | M-10, FR-14       |

### Not in Phase 5

- Sending mail from NorthGTM, by any route.
- Gmail API or Microsoft Graph, and OAuth sign-in.
- Reading the mailbox: replies, bounces and unsubscribe requests aren't
  detected. The person adds an address to the suppression list by hand.
- Address verification and daily caps. Both come before any direct send.
- Scheduled or signal-driven runs.
- More than one mailbox per Space, HTML email, attachments and signatures.
- The web build: saving to drafts needs the desktop app's secret store.
- Mailboxes that allow only OAuth sign-in. Microsoft 365 work accounts have
  turned off password sign-in for IMAP, and Gmail allows app passwords only
  with 2-step verification on. Those mailboxes wait for step C. _(Added in
  review.)_

### Exit criteria

- Library tests: **Recipient not suppressed** for an address and a domain; an
  unapproved item, or one failing a recheck, is refused; the message has the
  unsubscribe line and headers.
- Brain tests against a test IMAP server: a mailbox test that fails at each
  step; a draft and a sequence saved and recorded; a suppressed address typed
  at save time refused; a timeout; the password absent from the database,
  logs and errors.
- A test that the Brain has no SMTP or sending code.
- Live: a draft and a sequence saved to a local IMAP server (Dovecot) and
  read back with the right headers and body.
- In the app: mailbox setup, the suppression list, **Save to drafts** and the
  saved state, in light and dark themes, at 200% zoom, by keyboard and in
  German.
- Earlier phases' tests pass unchanged, apart from the new check in the
  draft check list.

### Owner decisions (2026-12-15)

- First step only: the drafts folder. Direct sending and automations come in
  later phases.
- Approved email drafts and sequences can be saved; a sequence saves all 3
  emails (revised after review: subjects stay as written; the day is shown
  in NorthGTM).
- The app password is kept encrypted on this computer, one mailbox per Space.
- Suppression list and unsubscribe line now; stop-on-reply, bounces,
  verification and caps come with direct sending.

### Gaps fixed after review (need owner approval)

- **Day in the subject:** subjects stay as written; the send day is shown in
  NorthGTM only (M-5). This changes the earlier answer, because a forgotten
  `Day 4:` would reach the recipient.
- **Unsubscribe by reply:** kept, because NorthGTM has no hosted address.
  **Suppress recipient** on a saved item makes adding a request one step
  (M-19).
- **OAuth-only mailboxes:** still out of scope; a refused login now says why
  (M-3).
