# Phase 5 plan: save approved emails to the mailbox drafts folder

Status: Built, tested and reviewed 2026-12-15; accepted by the owner 2026-12-15 · Updated: 2026-12-15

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
- Requirements approved 2026-12-15 as revised, with the send day shown only
  in NorthGTM.
- Design approved 2026-12-15 after review, with the missing states added.
- Architecture (ADR 0007) approved 2026-12-15.
- Suppression list and unsubscribe line now; stop-on-reply, bounces,
  verification and caps come with direct sending.

### Gaps fixed after review (approved 2026-12-15)

- **Day in the subject:** subjects stay as written; the send day is shown in
  NorthGTM only (M-5). This changes the earlier answer, because a forgotten
  `Day 4:` would reach the recipient.
- **Unsubscribe by reply:** kept, because NorthGTM has no hosted address.
  **Suppress recipient** on a saved item makes adding a request one step
  (M-19).
- **OAuth-only mailboxes:** still out of scope; a refused login now says why
  (M-3).

## 2. Design

Follows the [design system](../../design-system/design.md) and
[product terminology](../../product-terminology.md). No new screen, primitive,
token or exception. Reused: `Card`, `Button`, `Input`, `Textarea`
(`outlined`), `Select`, `Dialog`, `AlertDialog` (`ConfirmModal`), `Alert`,
`Table`, `Tag`, `DsText`, `DsIcon`. English copy below is exact and is
translated into all 11 locales. Desktop only: in the web build the new
settings sections and **Save to drafts** aren't shown (M-1).

### Space settings: unsubscribe line

- **Send policy** gets an **Unsubscribe line** `Textarea` (2 rows) after
  **Banned phrases**, saved with the rest of the form. Placeholder: "Reply
  'unsubscribe' and I won't email you again." Hint: "Added to the end of every
  email saved to your drafts folder. Not counted in the word limit." (M-9)
- Fewer than 10 or more than 200 characters: "Enter 10 to 200 characters."
  under the field, and **Save** is disabled, as for the word limit today.

### Where the new parts appear

- The **Mailbox** and **Suppression list** sections appear in the Space's GTM
  settings tab only, not in GTM onboarding, which reuses the settings form.
  _(Added in review.)_
- When the settings are read-only (the existing "read-only" notice), the
  unsubscribe line, mailbox and suppression list are shown without their
  actions. _(Added in review.)_

### Space settings: Mailbox

A new section after the GTM settings form, with its own actions, because its
password is stored apart from the form (M-2).

- **No mailbox:** heading **Mailbox**, text "Save approved emails to your
  mailbox's drafts folder. You send them from your mail app; NorthGTM never
  sends." and **Set up mailbox** (`secondary`).
- **Form** (in place, not a dialog): **IMAP server** (`Input`, e.g.
  `imap.example.com`), **Port** (`Input`, number, default 993), **Security**
  (`Select`: **TLS** (default) or **STARTTLS**; choosing STARTTLS sets the port
  to 143 if it is still 993), **Username**, **App password** (`Input
type="password"`), **Sender name**, **Sender address**, and **Drafts folder**
  (`Input`, empty means "find it", hint "Leave empty to use the folder your
  mail server marks as Drafts."). Actions: **Test and save** (`primary`) and
  **Cancel** (`ghost`).
- Fields use `autoComplete="off"`, and the password `autoComplete="new-password"`,
  so the browser engine doesn't offer stored logins. Required fields: server,
  port (1 to 65535), username, password, sender address (checked as in M-7).
  An empty or bad one shows "Enter {label}." or "Enter a valid email
  address." and gets focus. _(Added in review.)_
- **Testing:** the button reads "Testing" and is disabled. A failure shows an
  `Alert` (error) naming the step: "Couldn't connect to {host}:{port}.",
  "Couldn't start a secure connection.", "The server refused the login. Use an
  app password. Mailboxes that allow only OAuth sign-in, such as Microsoft 365
  work accounts, can't be used yet.", "Couldn't find a drafts folder. Enter its
  name.", or "No answer from the server within 20 seconds." The form keeps
  every value except the password field, which is cleared.
- **No encryption available:** the section shows an `Alert` (warning)
  "This computer can't encrypt the mailbox password, so a mailbox can't be
  saved." and no **Set up mailbox**.
- **Password can't be read:** if the operating system's store no longer has
  the password (for example after the keychain was reset), the summary shows
  an `Alert` (warning) "The stored password can't be read. Enter it again."
  with **Change**, and **Save to drafts** is disabled with "Enter the mailbox
  password again in Space settings." _(Added: a missing state.)_
- **Success:** focus moves to the **Mailbox** heading and "Mailbox saved." is
  announced. _(Added in review.)_
- **Saved:** a summary list: sender ("{name} <{address}>"), server
  ("{host}:{port}, {security}"), username and drafts folder. The password is
  never shown. Actions: **Change** (opens the form with the password empty;
  saving tests again and needs the password) and **Remove mailbox**
  (`outline`), which asks first: "Remove this mailbox?" / "The settings and
  the stored password are deleted. Saved records stay." / **Remove** and
  **Cancel**. (M-4)

### Space settings: Suppression list

- Heading **Suppression list**, text "Drafts to these addresses and domains
  can't be approved or saved. Unsubscribe requests arrive as replies in your
  mailbox; add them here." (M-10, M-19)
- An `Input` labelled **Address or domain** with placeholder
  `name@example.com or @example.com`, and **Add** (`secondary`). A bad value:
  "Enter an email address or a domain starting with @." under the field. An
  entry already on the list: "Already on the list."
- **Import CSV** (`outline`) opens the file picker. A file refused whole shows
  an `Alert` (error): "This file is larger than 1 MB.", "This file has more
  than 10,000 rows.", or "This file has no email column." Otherwise the result
  appears under the list as for account import: "{added} added, {existing} already on the
  list, {skipped} skipped.", with each skipped row's number and reason.
- A `Table` with **Entry**, **Added** (time) and a remove button per row
  (`Button variant="ghost" size="xs" buttonContent="icon-only"`, `DsIcon`
  `x` with recipe `main-compact`, label "Remove {entry}"). Removing asks
  first: "Remove {entry} from the suppression list?" / **Remove** /
  **Cancel**. Focus then moves to the next row's remove button, else the
  previous row's, else **Address or domain**. _(Revised in review: exact
  button and icon recipe, and focus.)_
- The table shows the newest 100 entries and the total ("{count} entries").
  A **Find** `Input` searches the whole list by text. _(Added in review: a
  10,000-row import would otherwise render 10,000 rows.)_
- Empty: "No addresses yet."
- After a change, a status line reads "Suppression list updated. {count}
  pending drafts checked again." (M-11)

### Review card: approved email or sequence

- **Save to drafts** (`secondary`, `sm`) after **Copy**. It is disabled with
  its reason (shown as other disabled reasons are) when: there is no name in
  **Reviewing as** ("Enter your name in Reviewing as to save."); the Space has
  no mailbox ("Set up a mailbox in Space settings."); the Space has no
  unsubscribe line ("Add an unsubscribe line in Space settings."); the run has
  no Space ("This run has no Space, so no mailbox."). (M-12, M-18)
- It opens a **Save to drafts** `Dialog`:
  - **From**: "{name} <{address}>"; **To**: the contact's address, or an
    `Input` labelled **To** when there is none or it isn't valid ("The
    contact's address isn't valid. Enter one." / "This contact has no address.
    Enter one."); **Folder**: the drafts folder.
  - A draft shows its subject. A sequence lists the three subjects with
    "Send on {date}" (Day 1 is today, then +3 and +7 days). (M-5)
  - The unsubscribe line is shown as it will appear at the end.
  - Actions: **Save** (`primary`, reads "Saving" while running) and
    **Cancel**. Focus starts on **To** when shown, else **Save**. A typed
    address that isn't valid shows "Enter a valid email address." under
    **To**. On close, focus returns to **Save to drafts**; after a save,
    "Saved to drafts." is announced. _(Revised in review: validation, focus
    and announcement.)_
- While saving, **Save** reads "Saving", both buttons are disabled, and the
  dialog can't be closed until the result arrives (at most 20 seconds per
  step, M-15). _(Added: a missing state.)_
- Errors stay in the dialog as an `Alert`: the app can't read the stored
  password ("Couldn't read the mailbox password. Restart NorthGTM and try
  again."), a failed check ("Can't save:
  {check} fails. {detail}"), a suppressed typed address ("{address} is on the
  suppression list."), a mailbox step as in the mailbox section, or a partial
  sequence ("Saved Day 1. Day 4 failed: {reason}. Save again to save the rest.").
- After a partial sequence, the dialog lists each day as **Saved** or **Not
  saved** (`Tag`), and the card's meta line reads "Saved Day 1 to drafts by
  {name}, {time}. Day 4 and Day 8 not saved." _(Added: which days are saved
  was shown only in the error.)_
- Already saved: the dialog first shows "Saved to drafts by {name}, {time}.
  Save another copy?" with **Save again** and **Cancel**. After a partial
  sequence it reads "Save the rest" and saves only the missing days. (M-13,
  M-14)

### Review card: saved

- A meta line: "Saved to drafts by {name}, {time}". A sequence adds "Send Day
  4 on {date}, Day 8 on {date}."
- **Suppress recipient** (`ghost`, `sm`), which asks first: "Add {address} to
  the suppression list?" / "Pending drafts to this address will fail
  Recipient not suppressed." / **Add** / **Cancel**. After it, the button
  reads "Suppressed" and is disabled. (M-19)
- The account and run pages show the same meta line; saving happens only in
  **Review**.

### Checks

- **Recipient not suppressed** appears wherever **Recipient not human-owned**
  appears, right after it. Failing detail: "{address}
  is on the suppression list." or "{domain} is on the suppression list."

### To check in the test stage

Light and dark themes, 200% zoom, keyboard (dialog focus, return to **Save to
drafts**, table remove focus moves to the next row), German, each mailbox
error, no encryption, a contact without an address, a suppressed address, a
partial sequence, and the web build hiding the new parts.

## 3. Architecture

Recorded in [ADR 0007: save approved emails to the mailbox drafts folder](../../architecture/0007-save-to-drafts.md).

- **Password:** the existing encrypted secret store; the Brain gets the value
  through its loopback broker for each test or save and never stores it. One
  new IPC handler reports whether encryption is available.
- **Libraries:** `libs/gtm/mail.py` (address rule, suppression matching, CSV,
  message building); `SendPolicy.suppressed`, filled by the store and never
  stored with the settings; **Recipient not suppressed** in `check_draft`;
  `SpaceSettings.unsubscribe_line`.
- **Brain:** tables `gtm_mailboxes`, `gtm_suppressions`, `gtm_draft_saves`;
  `imap_drafts.py` on `imaplib` with verified TLS and 20-second steps; a
  save that rechecks, locks per item and records each email; mailbox,
  suppression and save endpoints.
- **No sending:** a test fails on any SMTP or send-API code.
- **No new dependency.**
- **Build order:** libraries and contracts, then Brain, then Electron IPC and
  the app, each part with its tests.

## 4. Implementation

Built 2026-12-15 on `claude/happy-hawking-in70cq`, in the order above:

- **Libraries** (a58ed0c): `mail.py` (`valid_email`, `normalize_suppression`,
  `is_suppressed`, `parse_suppression_csv`, `build_draft_message`),
  `SendPolicy.suppressed`, **Recipient not suppressed** in `check_draft`,
  `SpaceSettings.unsubscribe_line`; regenerated contracts.
- **Brain** (0ef23c2): `mail_store.py` with the three tables,
  `imap_drafts.py`, `drafts_folder.py` (mailbox test, save, recheck, per-item
  lock, password through the secret broker), `gtm_mail_controller.py`;
  `saves`, `contact_email` and `recipient_suppressed` on review items.
- **App** (bdb2b2e): the encryption-available IPC handler, **Unsubscribe
  line**, `GtmMailboxSettings.tsx`, `GtmSuppressionList.tsx`,
  `SaveToDrafts.tsx` (dialog, saved line, **Suppress recipient**); strings in
  11 languages.
- Found in testing: a subject longer than 78 characters was folded with a
  leading space after `Subject:`; messages now allow 998-character lines
  (61790e6). The "Nothing is sent" note in **Review** now names the drafts
  folder (fccbcd0).
- Strings added beyond the design copy: `gtm-mailbox-error-save`,
  `gtm-suppression-no-match`, the mailbox and suppression load errors, and the
  `{{saved}}` / `{{missing}}` day lists in the saved line.

## 5. Test

Run 2026-12-15 in this container.

| Criterion                                                                                                                                                                                           | Result | Evidence                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------- |
| Library tests: the check for an address and a domain, the message headers and unsubscribe line                                                                                                      | Passed | `libs/gtm/tests/test_mail.py`; libraries 256 passed, 1 skipped                                           |
| Brain tests against a test IMAP server: each failing step, a draft and a sequence saved and recorded, a typed suppressed address refused, a timeout, the password absent from the database and logs | Passed | `tests/app/gtm/test_drafts_folder.py`, 28 tests; Brain GTM and scripted end-to-end 318 passed, 2 skipped |
| The Brain has no SMTP or sending code                                                                                                                                                               | Passed | `test_the_brain_has_no_code_that_sends_mail`                                                             |
| Live: a draft and a sequence saved to Dovecot and read back                                                                                                                                         | Passed | See below                                                                                                |
| In the app: mailbox, suppression list, **Save to drafts**, saved state; themes, 200% zoom, keyboard, German                                                                                         | Passed | See below; app GTM 414 passed                                                                            |
| Earlier phases' tests unchanged apart from the new check                                                                                                                                            | Passed | Same suites                                                                                              |

**Live IMAP**, against Dovecot 2.3.21 on 127.0.0.1 with a test certificate
authority:

- An untrusted certificate was refused at the TLS step, a wrong password at
  login, and a missing folder at the drafts-folder step.
- STARTTLS on 10143 and TLS on 10993 both found `Drafts` by its `\Drafts`
  flag.
- Saved drafts read back with the `\Draft` flag, the `List-Unsubscribe`
  header, `text/plain; charset=utf-8`, the recorded `Message-ID`, and the body
  ending with the unsubscribe line.

**In the desktop app**, with GNOME Keyring running:

- Without a keychain, the Mailbox section showed "This computer can't encrypt
  the mailbox password, so a mailbox can't be saved."
- A wrong password showed the login message; the right one saved, announced
  "Mailbox saved." and moved focus to the **Mailbox** heading. The password
  wasn't found in `~/.northgtm`, the app logs or the Postgres log.
- An approved draft whose contact had no address: the dialog asked for **To**
  and refused a suppressed address; a valid one saved, focus went back to
  **Save to drafts**, and the card showed the saved line.
- An approved sequence: send dates shown, three drafts saved in day order,
  **Save again** asked first.
- **Suppress recipient** added the address after confirming; removing it from
  the list moved focus to the next row and reported the pending drafts
  checked again.
- Light and dark themes at 1440 × 900 and 720 × 450 (200% simulated), and
  German: no overflowing elements.

**Not checked:** a screen reader; real 200% zoom (a half-size window was
used); the web build hiding the new parts (unit tests only); a real provider
mailbox such as Gmail or Fastmail; a partly saved sequence in the live app
(unit tests only); a live run after the review fixes (5901853), which were
checked by tests; translations by native speakers.

## 6. Review

Code review of 35028df..61790e6, 2026-12-15. Fixed in 5901853, each with a
test that fails without the fix:

1. A save refused by a failing check showed the check's id instead of its
   label. The 409 now includes `failed_checks`, and the app shows the label.
2. Send dates for a partly saved sequence were counted from the retry, not
   from the Day 1 save.
3. **Save the rest** could send the remaining days to a different address
   than the first days. They now go to the first days' address.
4. After a reload, a saved item's recipient that had been suppressed showed
   **Suppress recipient** again. Review items now carry
   `recipient_suppressed`.
5. A slow **Find** response could replace a newer one in the suppression list.
6. A failure while removing a mailbox could leave its transaction open; it
   now rolls back.

Checked after the fixes: libraries, Brain and app suites above; type check;
ESLint on `src/features/gtm`; Ruff on the changed Brain files (5 existing
errors elsewhere in `app/` are unchanged); translation parity, design tokens,
import boundaries; Prettier and markdownlint on the docs.

**UI handoff.** Reused: `Input`, `Label`, `Select`, `Button`, `Dialog`,
`AlertDialog`, `Alert`, `Table`, `Tag`, `Skeleton`, `DsText`, `DsIcon` and the
form field surface. Existing tokens and component axes only; no new tokens or
registered exceptions. The icon-only remove button is `size="xs"` with the
`main-compact` icon recipe.
