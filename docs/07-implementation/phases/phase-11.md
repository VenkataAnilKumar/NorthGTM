# Phase 11 plan: deleting GTM data

Status: Requirements written and reviewed 2026-12-21, waiting for owner approval · Updated: 2026-12-21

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
