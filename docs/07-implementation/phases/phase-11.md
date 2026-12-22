# Phase 11 plan: deleting GTM data

Status: Requirements, design and architecture approved 2026-12-21; implementation built and tested 2026-12-21; reviewed 2026-12-22; accepted by the owner 2026-12-22 · Updated: 2026-12-22

Phase 11 lets a person delete GTM data from the app: one account, a run,
selected accounts, a Space's GTM data with the Space, and records past an
age a Space sets. Each deletion is logged without its content. It follows
the [six stages](../phase-process.md).

## 1. Requirements

Today the only way to delete GTM records is to quit NorthGTM and delete
`~/.northgtm/gtm.sqlite3` with its `-wal` and `-shm` files
([Delete your data](../../guides/security-and-privacy.md#delete-your-data)).
The app can remove an imported account that was never researched, an
account's HubSpot contacts, a deal export and a campaign, and nothing else.
Deleting a Space deletes its Sessions and schedules on the local server, but
leaves all of its GTM data in the Brain, along with its stored mailbox
password and HubSpot key.

What the Brain holds about one account in a Space (`space_id` and website):

| Record                   | Table                                                | Holds                                                       |
| ------------------------ | ---------------------------------------------------- | ----------------------------------------------------------- |
| Runs                     | `playbook_runs`                                      | Request (contact name, title, email), brief, claims, quotes |
| Drafts and decisions     | `review_items`                                       | Draft text, recipient, decider's name, rejection reason     |
| Saves to a drafts folder | `gtm_draft_saves`                                    | Recipient, mailbox address, who saved, message id           |
| Import and company name  | `accounts`, `gtm_account_names`                      | Website, import, HubSpot company name                       |
| Contacts                 | `gtm_contacts`                                       | Name, job title, email                                      |
| Campaign places          | `gtm_campaign_accounts`, `gtm_campaign_run_accounts` | Website, picked contact, run id                             |
| Search rows              | `gtm_search_rows`                                    | Website, name, claim and draft text                         |
| Session links            | `session_links`                                      | Session id; the Session's chat history on the local server  |
| Schedule firings         | `gtm_schedule_firings`                               | Run and draft ids a firing started                          |

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Source                  |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| D-1  | **Delete an account** on the account page deletes everything the Brain holds for that website in that Space (the table above): its runs (**Account research and outreach draft** and **Outbound sequence**, the playbooks that name an account), their drafts, decisions and saves, its import, company name, contacts, campaign places, session links and search rows. The same website in another Space, or in No Space when deleting in a Space, is untouched. It works for a No Space account too.                                                                                                                                       | Owner 2026-12-21        |
| D-2  | **Delete** on **Accounts** deletes the ticked accounts as D-1 does, in the current Space. **Select all**, with or without a search, and rows unticked after it, select as for **Add to campaign** (Phase 10): the Brain resolves them. Deleting every account of a Space with 10,000 accounts, 20,000 runs and 20,000 drafts finishes, and a script in the test stage records how long it takes.                                                                                                                                                                                                                                             | Owner 2026-12-21        |
| D-3  | **Delete run** deletes one run of any playbook, with its drafts, decisions, saves, a digest's deals and its search rows. It is on each run in the account page's **Activity** and on a run's page in **Playbooks**. The account's row then shows its newest remaining run; an account with no run left and no import is no longer listed.                                                                                                                                                                                                                                                                                                    | Owner 2026-12-21        |
| D-4  | Sessions linked to a deleted account are deleted with it, from the local server, as deleting a Session from the sidebar does. The confirmation names them. A Session linked to two accounts is deleted when either is. If a Session can't be deleted, nothing in the Brain is deleted and the dialog says so with **Retry**. A No Space account has no linked Sessions.                                                                                                                                                                                                                                                                      | Owner 2026-12-21        |
| D-5  | **Delete Space** also deletes every GTM record of the Space in the Brain: runs, drafts, decisions, saves, imports, names, contacts, campaigns, deal exports and digests' deals, schedule firings, settings, mailbox, HubSpot connection and imports, suppression list, search rows, session links and the Space's deletion log; and the Space's mailbox password and HubSpot key from this computer's secret store. No GTM record of the Space is left when it finishes, including from a run, import, deals load or firing that was in progress. If the Brain's part fails, the Space is not deleted and the dialog says so with **Retry**. | Owner 2026-12-21        |
| D-6  | A Space setting, **Delete old records**, off by default, takes a number of days from 30 to 3,650. When on, the Brain deletes each run of the Space that started more than that many days ago, with its drafts, decisions, saves and search rows, unless one of its drafts is pending or it belongs to a campaign run that is running or paused. It runs when the Brain starts and every 24 hours while it runs.                                                                                                                                                                                                                              | Owner 2026-12-21        |
| D-7  | Every deletion by D-1, D-2, D-3 or D-6 adds to the Space's deletion log: one line per account for D-1 and D-2, per run for D-3, and per pass for D-6. A line says what (a website; a run's playbook, website if any, and start time; or "older than {n} days"), how many runs, drafts, contacts and Sessions, who (the typed name; "Delete old records" for D-6) and when. The log holds no brief, draft, contact or other content. Space settings list it newest first, 100 at a time. A D-6 pass that deletes nothing adds no line.                                                                                                        | Owner 2026-12-21        |
| D-8  | Before deleting, the confirmation says what will be deleted, with the counts of runs, drafts, contacts and Sessions from the Brain, and that it can't be undone. It needs the person's name, as **Review** does. It also says that drafts already saved to a mailbox and files already exported stay where they are.                                                                                                                                                                                                                                                                                                                         | D-1 to D-4              |
| D-9  | A deleted record can't be read back: after a deletion, its text is not in `gtm.sqlite3` or its `-wal` file, unless another record still holds the same text. A test searches the files' bytes for a deleted contact's email, a claim's quote and a draft's text, each unique to the deleted records.                                                                                                                                                                                                                                                                                                                                         | Privacy                 |
| D-10 | These block a deletion until they end, and the confirmation says which: a run still researching blocks deleting it or its account; a draft being saved to a mailbox blocks deleting its run or account; a HubSpot import running in the Space blocks D-1 and D-2, as it blocks **Delete contacts** today. An account waiting in a running or paused campaign run is taken out of it, as removing it from the campaign does (C-3). **Delete Space** instead cancels the Space's running runs, campaign runs, HubSpot import and deals load first.                                                                                             | Phases 2, 5, 6, 7, 8    |
| D-11 | Records that point to a deleted run keep working: a campaign page shows the account's place without the run; a schedule's history keeps the firing and says its run was deleted; **Review**, **Home**, the sidebar count, **Accounts**, global search and Space usage stop counting and showing it within their refresh time. Approving, rejecting, editing or saving a draft deleted meanwhile says it was deleted.                                                                                                                                                                                                                         | Phases 4.5, 5, 7, 9, 10 |
| D-12 | The suppression list is not changed by D-1 to D-4 or D-6, so a deleted person stays suppressed. Nothing is deleted in HubSpot or a mailbox.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Phases 5, 6             |
| D-13 | In a read-only Space the app offers no delete and no **Delete old records** change, as it offers no campaign changes there (C-14).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | C-14                    |

### Not in Phase 11

- Undo or a recycle bin: deletion is final.
- Deleting by age anything but runs and their drafts (deal exports,
  schedule firings, the deletion log, contacts of accounts with no run).
- Deleting Sessions not linked to an account, or chat history kept by the
  model provider.
- Deleting data in HubSpot, a mailbox, exported files or this computer's
  backups.
- Deleting a single draft without its run.
- Deleting several **No Space** accounts at once.
- GTM records of Spaces deleted before this phase. The Brain can't tell a
  deleted Space from one of another person signed in on the same computer,
  so they stay until the GTM database is deleted.

### Exit criteria

- Brain tests: D-1, D-3, D-5 and D-6 each leave no row of the deleted
  records in any table listed above, and leave another Space's and No
  Space's records of the same website untouched; D-9's byte search; D-10's
  refusals; D-11's campaign and schedule rows.
- D-2's script time over 10,000 accounts, recorded in §5.
- App tests: each confirmation's counts, name field and **Retry**; the
  deletion log; **Delete old records**; D-13; with the Brain and local server
  mocked.
- In the app: D-1, D-2 with **Select all**, D-3, D-4 with a linked Session,
  D-5 with a mailbox and HubSpot key stored, and D-6 with a short age on a
  seeded Space; in light and dark themes, at 200% zoom, by keyboard and in
  German.
- Earlier phases' tests pass unchanged.

### Owner decisions (2026-12-21)

- A person can delete one account, selected accounts, one run, and a
  Space's GTM data with the Space.
- Sessions linked to a deleted account are deleted with it.
- **Delete old records** is a Space setting, off by default.
- A deletion log records what was deleted, the counts, who and when, with
  no content.
- **Delete run** is also on a run's page in **Playbooks**, for runs of
  every playbook (review of the requirements, 2026-12-21).

### Review of the requirements (2026-12-21)

Checked against the code:

- **Which runs are an account's (now D-1).** Only **Account research and
  outreach draft** and **Outbound sequence** take a company website
  (`playbook_runs.account_domain`); battlecards, launch kits and digests
  name no account. D-1 now says so, and D-3 puts **Delete run** on run pages
  so those runs can be deleted too (owner answer).
- **Session links have a Space** (`session_links.space_id` is required), so
  No Space accounts have none; D-4 says so.
- **Space deletion order (now D-5).** A run, import, deals load or schedule
  firing in progress could write to the Space after its records are
  deleted, and the Brain's part could fail after the Sessions are gone. D-5
  now requires nothing to be left and the Space to stay if the Brain's part
  fails.
- **Bulk log lines (now D-7).** One line per account for D-1 and D-2, so the
  log shows each deleted website.
- **Byte search (now D-9)** only holds for text no other record keeps; the
  test uses text unique to the deleted records.
- **More blockers (now D-10).** Saving to a drafts folder writes a save
  record for the draft after the mailbox answers, and a HubSpot import can
  add back an account being deleted. **Delete contacts** already returns
  409 `import_running` during an import.
- **Deleted drafts in use (now D-11).** A draft open in **Review** can be
  deleted by D-1 or D-3 while someone edits or approves it.
- **Spaces deleted before this phase** keep their GTM records; now under
  "Not in Phase 11".
- **Not personal data:** skipped HubSpot companies hold only companies
  without a usable website, and the app stores no account data in
  `localStorage` (only the reviewer's name, onboarding and Space defaults).

## 2. Design

Read first: [design system](../../design-system/design.md) and
[product terminology](../../product-terminology.md). Phase 11 adds one
confirmation dialog used by every delete, two sections in Space settings,
and delete actions where the records are shown. It reuses `ConfirmModal`
(`src/components/ui/alertDialog`), `Button`, `DropdownMenu`, `Input`,
`Switch`, `Table`, `Alert`, `Skeleton`, `DsText` and `DsIcon`; no new
primitive, token or exception.

### Where the delete actions are

| Requirement | Surface                       | Control                                                                                                                                                                                                                                 |
| ----------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-1         | Account page header           | **Account actions**: `Button variant="ghost" size="sm" buttonContent="icon-only"` with `MoreHorizontal` (`main-compact`), after the **New session** menu, as **Campaign actions** on a campaign page. Its one item: **Delete account**. |
| D-2         | **Accounts** selection bar    | **Delete**, `Button variant="outline" tone="error" size="sm"`, before **Add to campaign**, which stays the one primary action.                                                                                                          |
| D-3         | Account page **Activity**     | On each run row, an icon-only `Button variant="ghost" size="xs"` with `Trash2` (`main-compact`) at the row's end, named "Delete run from {{time}}", as **Deals** names its delete buttons.                                              |
| D-3         | A run's page in **Playbooks** | **Delete run**, `Button variant="outline" tone="error" size="sm"`, at the end of a row holding the run's heading.                                                                                                                       |
| D-5         | **Delete Space** dialog       | The existing dialog; its message names the GTM data (below).                                                                                                                                                                            |
| D-6, D-7    | Space settings                | Two sections after **HubSpot**: **Delete old records** and **Deleted records**.                                                                                                                                                         |

**Remove account** on an imported account that was never researched stays
as in Phase 6. In a read-only Space (D-13) none of these controls is shown,
and **Delete old records** shows its setting as text.

### The delete dialog

`ConfirmModal` with `confirmVariant="primary" confirmTone="error"`,
`closeOnConfirm={false}`, and its content as children:

1. **Title:** "Delete {{domain}}?", "Delete {{count}} accounts?" or "Delete
   this run?".
2. **What goes.** While the Brain counts, a `Skeleton` line with
   `role="status"` and the name "Counting what will be deleted". Then "This
   deletes:" and a list, leaving out lines whose count is 0:
   - "{{count}} runs with their briefs"
   - "{{count}} drafts and their decisions"
   - "{{count}} contacts"
   - "{{count}} Sessions: {{names}}", with up to 5 names, then "and
     {{count}} more".
     For accounts, the sentence "Their import, company name and campaign
     places are deleted too." ("Its" for one account).
3. **What stays:** "Drafts already saved to a mailbox, and files you
   exported, stay where they are. The suppression list doesn't change. This
   can't be undone."
4. **Deleting as:** an `Input` labelled "Deleting as", placeholder "Your
   name", filled with the name **Review** remembers on this device. **Delete**
   stays disabled while it is empty, with "Enter your name to delete." as its
   description.

States:

- **Counting failed:** an `Alert tone="error"` "Couldn't count what would
  be deleted: {{message}}" and the confirm button reads **Retry**.
- **Blocked (D-10):** the list and name field give way to one sentence, and
  the dialog has only **Close**:
  - "A run here is still researching. Wait for it to end or cancel it, then
    delete."
  - "A draft here is being saved to a mailbox. Try again when the save
    ends."
  - "A HubSpot import is running in this Space. Try again when it ends."
- **Deleting:** the confirm button reads "Deleting..." (`layout.deleting`)
  and both buttons are disabled; the dialog can't be closed.
- **A Session couldn't be deleted (D-4):** an `Alert tone="error"` "The
  Session {{name}} couldn't be deleted, so nothing was deleted." and
  **Retry**.
- **The Brain refused or failed:** "Nothing was deleted: {{message}}" and
  **Retry**. A block found only at this point shows the blocked state.

After deleting, the dialog closes and a polite live region says what
happened:

- **An account:** the app returns to **Accounts**, says "{{domain}}
  deleted" and moves focus to the **Accounts** heading.
- **Selected accounts:** the selection clears, the list refreshes, it says
  "{{count}} accounts deleted" and focus moves to the header checkbox.
- **A run on the account page:** **Activity** refreshes, it says "Run
  deleted", and focus moves to the **Activity** heading; if no run and no
  import remain, the app returns to **Accounts** as for an account.
- **A run's page:** the app returns to the playbook's runs, says "Run
  deleted" and focuses its heading.

### Delete Space

The confirmation becomes: "Delete this Space, its Sessions and its GTM
data: accounts, runs, drafts, contacts, deals, settings, and the mailbox
password and HubSpot key stored for it? This can't be undone." A new
failure says: "This Space's GTM data couldn't be deleted, so the Space
wasn't deleted. Retry to finish deleting." The phases (stopping, deleting)
and their labels are unchanged.

### Delete old records (D-6)

A section like **Suppression list**: heading "Delete old records" (`DsText
role="title"`), then the description "When on, NorthGTM deletes runs that
started more than this many days ago, with their drafts: when it starts, and
once a day while it's open. Runs with a pending draft, and runs in a
campaign run still going, are kept."

- A `Switch` labelled "Delete old records", off by default.
- "Older than (days)", an `Input type="number" size="sm"` from 30 to 3650,
  90 when first turned on, shown while the switch is on. Out of range: "Enter
  a number of days from 30 to 3650." with `aria-invalid`.
- **Save**, `Button variant="secondary" size="sm"`, enabled when the value
  differs from the saved one.

Saving with the switch on opens the delete dialog titled "Delete records
older than {{count}} days?", with the runs and drafts it would delete now,
the sentence "Then it runs once a day.", and **Turn on** (or **Save** when it
was already on) as the confirm button. It has no name field: the log names
the setting (D-7). Confirming saves and runs a pass at once; the section
says "Saved. Records older than {{count}} days are deleted daily." Saving
with the switch off needs no confirmation and says "Saved. Old records are
kept."

**Design addition to D-6:** a pass also runs when the setting is saved, so
the person sees what it deletes before the next start.

### Deleted records (D-7)

A section with heading "Deleted records" and the description "What was
deleted in this Space, by whom and when. The deleted content isn't kept."
Then a `Table`, newest first, 100 rows with **Show {{count}} more records**:

| Column  | Content                                                                                                                        |
| ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| When    | The time, as other GTM tables show it                                                                                          |
| What    | The website; "{{playbook}} run for {{domain}}, started {{time}}" (or without "for {{domain}}"); or "Older than {{count}} days" |
| Deleted | "3 runs, 4 drafts, 2 contacts, 1 Session", leaving out zeros                                                                   |
| By      | The typed name, or "Delete old records"                                                                                        |

Empty: "Nothing deleted yet." A failed load: the list's error alert with
**Retry**.

**Design addition to D-7:** No Space has no Space settings, so its deletion
log is shown in **Settings** > **GTM** > **Usage**, under the No Space
figures, with the same table.

### Records that pointed to a deleted run (D-11)

- **Review:** approving, rejecting, editing or saving a deleted draft shows
  an `Alert tone="error"` on its card, "This draft was deleted.", and the
  card leaves on the next refresh.
- **Schedule history:** a firing whose run was deleted says "Its run was
  deleted." where it linked the run.
- **Campaign page:** the account keeps its place and state (D-3, D-6); D-1
  and D-2 remove it, as removing it from the campaign does.

### New copy

| Key                                         | English                                                                                                                                                                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gtm-account-actions`                       | Account actions                                                                                                                                                                                                           |
| `gtm-delete-account`                        | Delete account                                                                                                                                                                                                            |
| `gtm-delete-account-title`                  | Delete {{domain}}?                                                                                                                                                                                                        |
| `gtm-delete-accounts-title_one/_other`      | Delete {{count}} account? / Delete {{count}} accounts?                                                                                                                                                                    |
| `gtm-delete-run`                            | Delete run                                                                                                                                                                                                                |
| `gtm-delete-run-for`                        | Delete run from {{time}}                                                                                                                                                                                                  |
| `gtm-delete-run-title`                      | Delete this run?                                                                                                                                                                                                          |
| `gtm-delete-counting`                       | Counting what will be deleted                                                                                                                                                                                             |
| `gtm-delete-what`                           | This deletes:                                                                                                                                                                                                             |
| `gtm-delete-runs_one/_other`                | {{count}} run with its brief / {{count}} runs with their briefs                                                                                                                                                           |
| `gtm-delete-drafts_one/_other`              | {{count}} draft and its decision / {{count}} drafts and their decisions                                                                                                                                                   |
| `gtm-delete-contacts_one/_other`            | {{count}} contact / {{count}} contacts                                                                                                                                                                                    |
| `gtm-delete-sessions_one/_other`            | {{count}} Session: {{names}} / {{count}} Sessions: {{names}}                                                                                                                                                              |
| `gtm-delete-sessions-more`                  | {{names}} and {{count}} more                                                                                                                                                                                              |
| `gtm-delete-account-also`                   | Its import, company name and campaign places are deleted too.                                                                                                                                                             |
| `gtm-delete-accounts-also`                  | Their imports, company names and campaign places are deleted too.                                                                                                                                                         |
| `gtm-delete-stays`                          | Drafts already saved to a mailbox, and files you exported, stay where they are. The suppression list doesn't change. This can't be undone.                                                                                |
| `gtm-deleting-as`                           | Deleting as                                                                                                                                                                                                               |
| `gtm-delete-needs-name`                     | Enter your name to delete.                                                                                                                                                                                                |
| `gtm-delete-count-failed`                   | Couldn't count what would be deleted: {{message}}                                                                                                                                                                         |
| `gtm-delete-failed`                         | Nothing was deleted: {{message}}                                                                                                                                                                                          |
| `gtm-delete-session-failed`                 | The Session {{name}} couldn't be deleted, so nothing was deleted.                                                                                                                                                         |
| `gtm-delete-blocked-researching`            | A run here is still researching. Wait for it to end or cancel it, then delete.                                                                                                                                            |
| `gtm-delete-blocked-saving`                 | A draft here is being saved to a mailbox. Try again when the save ends.                                                                                                                                                   |
| `gtm-delete-blocked-import`                 | A HubSpot import is running in this Space. Try again when it ends.                                                                                                                                                        |
| `gtm-deleted-account`                       | {{domain}} deleted                                                                                                                                                                                                        |
| `gtm-deleted-accounts_one/_other`           | {{count}} account deleted / {{count}} accounts deleted                                                                                                                                                                    |
| `gtm-deleted-run`                           | Run deleted                                                                                                                                                                                                               |
| `gtm-retention`                             | Delete old records                                                                                                                                                                                                        |
| `gtm-retention-description`                 | When on, NorthGTM deletes runs that started more than this many days ago, with their drafts: when it starts, and once a day while it's open. Runs with a pending draft, and runs in a campaign run still going, are kept. |
| `gtm-retention-days`                        | Older than (days)                                                                                                                                                                                                         |
| `gtm-retention-days-invalid`                | Enter a number of days from 30 to 3650.                                                                                                                                                                                   |
| `gtm-retention-confirm-title_one/_other`    | Delete records older than {{count}} day? / Delete records older than {{count}} days?                                                                                                                                      |
| `gtm-retention-then-daily`                  | Then it runs once a day.                                                                                                                                                                                                  |
| `gtm-retention-turn-on`                     | Turn on                                                                                                                                                                                                                   |
| `gtm-retention-saved_one/_other`            | Saved. Records older than {{count}} day are deleted daily. / Saved. Records older than {{count}} days are deleted daily.                                                                                                  |
| `gtm-retention-off-saved`                   | Saved. Old records are kept.                                                                                                                                                                                              |
| `gtm-deletions`                             | Deleted records                                                                                                                                                                                                           |
| `gtm-deletions-description`                 | What was deleted in this Space, by whom and when. The deleted content isn't kept.                                                                                                                                         |
| `gtm-deletions-col-when/-what/-deleted/-by` | When / What / Deleted / By                                                                                                                                                                                                |
| `gtm-deletions-run`                         | {{playbook}} run for {{domain}}, started {{time}}                                                                                                                                                                         |
| `gtm-deletions-run-no-account`              | {{playbook}} run, started {{time}}                                                                                                                                                                                        |
| `gtm-deletions-by-age_one/_other`           | Older than {{count}} day / Older than {{count}} days                                                                                                                                                                      |
| `gtm-deletions-runs_one/_other`             | {{count}} run / {{count}} runs                                                                                                                                                                                            |
| `gtm-deletions-drafts_one/_other`           | {{count}} draft / {{count}} drafts                                                                                                                                                                                        |
| `gtm-deletions-contacts_one/_other`         | {{count}} contact / {{count}} contacts                                                                                                                                                                                    |
| `gtm-deletions-sessions_one/_other`         | {{count}} Session / {{count}} Sessions                                                                                                                                                                                    |
| `gtm-deletions-empty`                       | Nothing deleted yet.                                                                                                                                                                                                      |
| `gtm-deletions-load-error`                  | Couldn't load deleted records: {{message}}                                                                                                                                                                                |
| `gtm-deletions-show-more_one/_other`        | Show {{count}} more record / Show {{count}} more records                                                                                                                                                                  |
| `gtm-draft-deleted`                         | This draft was deleted.                                                                                                                                                                                                   |
| `gtm-schedule-run-deleted`                  | Its run was deleted.                                                                                                                                                                                                      |
| `delete-space-gtm-failed`                   | This Space's GTM data couldn't be deleted, so the Space wasn't deleted. Retry to finish deleting.                                                                                                                         |

Changed: `delete-space-confirmation` (above). Reused: `delete`, `deleting`,
`close`, `retry`, `save`, `cancel`, `gtm-reviewer-name-placeholder`. Every
key in all 11 locales.

### States to check

Each dialog: counting, counted, count failed, blocked by each of the three,
deleting, a Session failure, a Brain failure, done. **Delete old records**:
off, on, invalid days, saving, saved. **Deleted records**: loading, empty,
one page, **Show more**, error. Every surface in light and dark themes, at
200% zoom, by keyboard (focus returns to the control that opened a dialog
when it's cancelled) and in German.

### Review of the design (2026-12-21)

Checked against the requirements and the code:

- **Every requirement has a surface:** D-1 to D-3 and D-5 to D-7 above; D-4,
  D-8 and D-10 in the dialog; D-11 under its heading; D-13 hides the
  controls; D-9 and D-12 have no UI.
- **No Space's log (design addition to D-7):** D-7 says "the Space's
  deletion log", but No Space has no settings page; its log is under
  **Usage**, where No Space's figures already are.
- **A pass on save (design addition to D-6):** without it, turning the
  setting on shows nothing until the next start or a day later.
- **One primary action:** **Delete** in the selection bar is `outline` with
  `tone="error"`, so **Add to campaign** stays the bar's primary action.
- **Blocked dialog:** `ConfirmModal` shows **Close** alone with
  `hideCancel`, as **Delete contacts** does during an import.
- **Remove account** (Phase 6) is kept as it is, for imported accounts never
  researched; **Delete account** is in the menu for every account.
- Reused primitives: `ConfirmModal`, `Button` (`ghost` icon-only `sm` and
  `xs`; `outline` `tone="error"` `sm`; `secondary` `sm`), `DropdownMenu`,
  `Input` (`sm`, number), `Switch`, `Table`, `Alert` (`error`), `Skeleton`,
  `DsText` (`title`, `base`, `meta`), `DsIcon` (`MoreHorizontal`, `Trash2`,
  `main-compact`). No new token, primitive or exception.

## 3. Architecture

[ADR 0013](../../architecture/0013-deleting-gtm-data.md). In short:

- New Brain tables: `gtm_deletions` for the log and `gtm_retention` for
  **Delete old records**; `gtm_schedule_firings` gains `run_deleted_at`.
- `app/gtm/deletion.py` deletes per table, in `BEGIN IMMEDIATE`
  transactions of at most 500 accounts or runs. A Space delete covers every
  table with a `space_id` column, found from `sqlite_master`.
- Deleted text is gone from the files: `secure_delete` on every connection,
  a `TRUNCATE` checkpoint after each delete, and one `VACUUM` at the first
  start.
- Blocks answer 409 `researching`, `import_running` or `saving`; the delete
  holds the drafts-folder lock, so no save starts during it.
- A loop started with the Brain runs **Delete old records** every 24 hours;
  saving the setting runs a pass.
- Endpoints: a preview and a delete under `/gtm/deletions`, the log,
  retention get, preview and save, and `DELETE /gtm/spaces/{id}`, which
  returns the secret references for the app to delete.
- The app deletes linked Sessions first through one helper shared with
  Space deletion, then calls the Brain. Space deletion calls the Brain after
  every Session is stopped and before any is deleted.

### Review of the architecture (2026-12-21)

Checked against the requirements, the design and the code:

- **Counts.** 19 of the Brain's 23 tables have a `space_id` column (21 of 25
  with this phase's two); a fixed
  list in code would miss the next one, so a Space delete reads them from
  `sqlite_master`. Of the four without one, `gtm_campaign_accounts`,
  `gtm_campaign_run_accounts` and `gtm_deals` go by cascade, and
  `gtm_digest_deals` through its runs.
- **Batches and D-10.** Blocks are checked for the whole selection first,
  but 10,000 accounts take several transactions. A run started on a
  selected account between batches stops the delete at that batch with 409
  and the counts so far; the dialog shows the block, and those accounts are
  in the log.
- **Late writes.** A cancelled run's task can still finish; `finish_run`
  writes only when its update of a `running` run changes a row, so nothing
  comes back for a deleted run. A firing request already sent when a Space
  delete starts could recreate rows, so Space deletion waits for the
  runner's requests in flight for that Space.
- **Secrets.** Removing a mailbox or HubSpot connection already returns the
  record with its `secret_ref`, and the app deletes the secret; the Space
  delete returns both the same way, since the Brain can't reach the secret
  store.
- **Not changed:** review item actions already answer 404 for a missing
  item (`ReviewItemNotFoundError`), which the app turns into "This draft was
  deleted."

## 4. Implementation

Built 2026-12-21 on `claude/happy-hawking-in70cq`: Brain, then app.

- **Brain** (a157ab5): `app/gtm/deletion.py` and
  `app/controller/gtm_deletions_controller.py`; `gtm_deletions`,
  `gtm_retention` and `gtm_schedule_firings.run_deleted_at`;
  `secure_delete` on every connection, a `TRUNCATE` checkpoint after each
  delete and at each start, and one `VACUUM` of an older file; the
  retention loop started from `main.py`. `test_deletion.py` 19 tests. The
  GTM and scripted suites: 443 passed, 2 skipped.
- **App** (8dda996): `deletion.ts`, `deletionLog.ts`, `spaceFirings.ts`;
  `DeleteRecordsDialog`, `DeletionCounts`, `GtmRetentionSettings`,
  `GtmDeletionLog`; `deleteSessions()` taken out of
  `deleteSpaceAndSessions`, with the new failure `gtm`; strings in 11
  languages. 667 tests in the touched areas pass.
- `ConfirmModal` gained `cancelDisabled`, so both buttons are disabled while
  deleting, as the design says.
- `spaceDeletion.ts` can't import GTM code (`check:boundaries`), so the app
  registers the GTM part in `App.tsx`, as it registers global search. The
  web build registers nothing and deletes Spaces as before.
- Where §2 has no copy: read-only **Delete old records** shows "Older than
  (days): N" or "Off"; a failed load or save reuses `gtm-space-load-error`
  and `gtm-save-failed`. The **Delete old records** confirmation also shows
  `gtm-delete-stays`.
- The log has no total; the app reads the next page ahead to fill in "Show
  {{count}} more records".
- `test/unit/pages/Gtm.test.tsx` still mocked Phase 10's removed
  `useReviewItems`, and all 8 of its tests failed before this phase; fixed
  in 760ee51.

## 5. Test

Run 2026-12-21 in this container: the local server with Postgres 16 and
Redis; the desktop app on a copy of Phase 10's test file (3,000 runs for
2,500 accounts in the Space **Northwind outbound**, with its HubSpot
connection, imports, campaign, deals and schedule firings). The mailbox was
the local test IMAP server from Phase 5; HubSpot was the local fake of its
API. No model was needed.

| Criterion                                                                   | Result                     | Evidence                                                                                                              |
| --------------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Brain: D-1, D-3, D-5, D-6, D-9, D-10, D-11 and other Spaces untouched       | Passed                     | `test_deletion.py` 19 tests; Brain GTM and scripted end-to-end 445 passed, 2 skipped                                  |
| D-2's script time over 10,000 accounts                                      | Passed, after fix 1        | Timing script, below                                                                                                  |
| App tests: counts, name field, **Retry**, log, **Delete old records**, D-13 | Passed                     | App GTM, Session deletion and UI primitive tests 627 passed                                                           |
| In the app: D-1, D-2 with **Select all**, D-3, D-4, D-5 and D-6             | Passed, after fix 3        | Below                                                                                                                 |
| Themes, 200% zoom, keyboard, German                                         | Passed, after fix 4        | Below                                                                                                                 |
| D-13 in the app                                                             | **Not checked in the app** | The test file has no archived Space; component tests cover it                                                         |
| Earlier phases' tests pass unchanged                                        | Passed                     | As above; `test_lists.py` gained one test, and two of its tests drop the new index when they make a pre-Phase 10 file |

**Timing script** (`uv run python scripts/time_deletion.py`; 10,000
accounts, 20,000 runs, 20,000 pending drafts and 10,000 contacts in one
Space; three readers list the first 100 **Accounts** rows once a second
each during the delete):

| Measure                         | Result                                             |
| ------------------------------- | -------------------------------------------------- |
| File before                     | 187.3 MB                                           |
| One-time `VACUUM` at first open | 684.9 ms                                           |
| Preview                         | 116.0 ms                                           |
| Delete every account            | 5,960.9 ms                                         |
| Reads during the delete         | 18; median 30.2 ms, slowest 93.3 ms                |
| File after                      | 91.0 MB; deleted pages are zeroed (D-9), not freed |

**In the desktop app:**

- **D-3, account page.** On `lead00001.example`, **Delete run from Nov 18**
  counted "1 run with its brief" and filled in the reviewer's name. After
  **Delete**, the page showed the account's Nov 1 run, **Activity** listed
  one run and focus moved to the **Activity** heading.
- **D-3, run page.** A pipeline digest's run page in **Playbooks** counted
  1 run and 1 draft. Delete, chosen from the keyboard, removed the run,
  its pending item and its 680 deals, and returned to the playbook's runs
  with focus on the heading. **Review** went from 249 to 248.
- **D-4 and D-1.** **New session** on `lead00498.example` made a Session
  linked to it. **Account actions** › **Delete account** counted 2 runs, 1
  draft and "1 Session: Plan follow-up for lead00498 …". With the name
  empty, **Delete** stayed disabled and "Enter your name to delete." showed.
  After **Delete**, **Accounts** opened with focus on its heading and
  announced "lead00498.example deleted". The Brain held no run, item,
  search row, contact, account or Session link for it. The server marked
  the Session archived and deleted its chat history, as deleting any
  Session does.
- **D-2.** Searching "lead00" found 999 accounts. Ticking the header, then
  **Select all 999 found**, then unticking `lead00497.example` gave "998
  selected". The dialog counted 1,495 runs and 424 drafts; the delete took
  1.7 seconds and left `lead00497.example` alone. Again on "lead01" with 200
  rows loaded through **Show more** and row 151 unticked: 999 deleted, one
  row left.
- **D-9.** After these deletes, `gtm.sqlite3` held none of the deleted
  claims, draft subjects or source URLs, and the `-wal` file was empty.
  Each deleted website stays in its deletion log line (D-7).
- **D-6.** A number below 30 showed "Enter a number of days from 30 to
  3650.". At 30 days the confirmation counted 653 runs; **Turn on** deleted
  them, kept the one older run with a pending draft, and logged "Older than
  30 days · 653 runs · Delete old records".
- **D-7.** **Deleted records** listed each account, run and age deletion
  with its counts and the name typed.
- **D-5.** With a mailbox password and a HubSpot key stored, **Delete
  Space** from the Space menu asked "Delete this Space, its Sessions and its
  GTM data: … the mailbox password and HubSpot key stored for it?". Afterwards no table held a row for
  the Space (21 tables with `space_id`; `gtm_deals`, `gtm_digest_deals` and
  the campaign account tables were empty), the file held none of its text,
  the secret store no longer had the two secrets, and the local server had
  deleted the Space and its Sessions.
- Light and dark, at 1440×900 and at 720×450 (200% zoom), and German at
  200% in dark: the bulk and account delete dialogs fit the window; the
  account page, **Delete old records** and **Deleted records** had no
  horizontal overflow; no page errors. Screenshots of the German dialog and
  the 200% settings were looked at; the rest were checked by measurement. Escape returned
  focus to **Delete** or **Account actions**. From the keyboard, Enter on
  **Account actions** then **Delete account** opened the dialog with focus
  in the name field; Tab moved name, **Cancel**, **Delete**, name.

**Fixed during the test:**

1. The delete took 90 seconds: `review_items`, `gtm_campaign_run_accounts`
   and `gtm_schedule_firings` had no index on `run_id`, so each batch
   scanned them, foreign key checks included. Three indexes brought it to
   about 6 seconds.
2. The first 100 **Accounts** rows took 2.2 seconds on Phase 10's timing
   file, against L-11's 500 ms. The Phase 10 review fix wrote the latest-run
   query as `(? OR space_id IS ?)`, which keeps SQLite off its index, so
   each row scanned every run. Two forms of the query and an index on
   `playbook_runs(account_domain, created_at, id)` bring it to 98 ms
   (Phase 10's script), and 46 ms in a Space and 43 ms across every Space
   on the deletion script's file. A test checks the query plan.
3. After **Select all** and **Delete**, **Accounts** read "1 found" but kept
   listing the deleted rows: a refresh kept every loaded row after the last
   one it read again, even when it had read to the end. It now keeps none
   then. This predates Phase 11; deleting made it visible.
4. At 200% zoom the deletion log broke "Older than 30 days" as "Older than
   3 / 0 days" (`break-all`). It now wraps at spaces and breaks a website
   only when it must.

**Not changed:**

- A deleted Session's row stays on the local server, archived, with its
  title. A Session started from an account page has a title that begins
  with the request and names the website; the brief's claims aren't in it.
  Every Session deletion works this way; the row goes when its Space is
  deleted.
- The secret store kept two entries for this Space from Phase 5 and 6
  test files; this file didn't refer to them, so deleting the Space didn't
  remove them.
- **Delete old records** at Brain start and once a day was checked by
  Brain tests, not by restarting the app.

## 6. Review

Code review of the Phase 11 change (dbbda1e..74560e0), 2026-12-22. Fixed,
each with a test that fails without the fix unless noted:

1. Delete Space read the Space's running runs once, before it stopped the
   deals load and schedule firings, so a digest run started in between was
   never cancelled. The Brain now refuses to start a run in a Space being
   deleted (`SpaceClosingError`, checked in `create_run`'s transaction),
   stops the HubSpot import and deals load first, then cancels campaign
   runs and runs, and `delete_space_rows` refuses while a run is still
   going. Not checked against the old code as a race; the refusal and the
   check each have a test.
2. Delete Space cancelled digest firings that waited for a deals load; a
   cancelled firing never ended, so after a 503 it showed Running for good.
   It now waits for them (`wait_space`) without cancelling: each ends by
   itself once the load and runs are cancelled.
3. Delete Space didn't wait for a save to a drafts folder; the save then
   failed after the email was in the mailbox. It now waits up to 30 seconds
   for the Space's saves and answers 503 "The save to a drafts folder in
   this Space didn't stop in time." if one is still going.
4. A running campaign could research an account deleted between reading it
   from the queue and storing its run, which brought the account back.
   `create_run` now stores a campaign's run only if the account still waits
   in the campaign run (`CampaignAccountGoneError`), and the queue moves to
   the next account.
5. A Space with no Sessions skipped the Workspace Bundle check, so its GTM
   data and secrets were deleted before the server refused to delete the
   Space. The check now runs whenever GTM data will be deleted.

After a 503, the Space can start runs again and campaign runs that stopped
starting runs go on.

Checked after the fixes: Brain GTM and scripted end-to-end tests 450
passed, 2 skipped; Ruff (the same 5 UP042 errors in files this phase
doesn't touch), Ruff format and import contracts; app tests for GTM,
Space deletion and the Space sidebar 640 passed; type check, ESLint and
Prettier on the changed files.

**Not checked:** the fixes in the running app.
