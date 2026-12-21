# Phase 11 plan: deleting GTM data

Status: Requirements written 2026-12-21, waiting for review · Updated: 2026-12-21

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

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                          | Source           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| D-1  | **Delete an account** on the account page deletes everything the Brain holds for that website in that Space (the table above): its runs of every playbook, their drafts, decisions and saves, its import, company name, contacts, campaign places and search rows. The same website in another Space, or in No Space when deleting in a Space, is untouched. It works for a No Space account too.                                    | Owner 2026-12-21 |
| D-2  | **Delete** on **Accounts** deletes the ticked accounts as D-1 does, one Space at a time. **Select all**, with or without a search, and rows unticked after it, select as for **Add to campaign** (Phase 10): the Brain resolves them. Deleting every account of a Space with 10,000 accounts, 20,000 runs and 20,000 drafts finishes, and a script in the test stage records how long it takes.                                      | Owner 2026-12-21 |
| D-3  | **Delete run** on a run in the account page's **Activity** deletes that run, its drafts, decisions, saves and search rows. The account's row then shows its newest remaining run; an account with no run left and no import is no longer listed.                                                                                                                                                                                     | Owner 2026-12-21 |
| D-4  | Sessions linked to a deleted account are deleted with it, from the local server, as **Delete Space** deletes a Space's Sessions. The confirmation names them. A Session linked to two accounts is deleted when either is. If a Session can't be deleted, nothing is deleted and the dialog says so with **Retry**.                                                                                                                   | Owner 2026-12-21 |
| D-5  | **Delete Space** also deletes every GTM record of the Space in the Brain: runs, drafts, decisions, saves, imports, names, contacts, campaigns, deal exports and digests' deals, schedule firings, settings, mailbox, HubSpot connection and imports, suppression list, search rows, session links and the Space's deletion log; and the Space's mailbox password and HubSpot key from this computer's secret store.                  | Owner 2026-12-21 |
| D-6  | A Space setting, **Delete old records**, off by default, takes a number of days from 30 to 3,650. When on, the Brain deletes each run of the Space that started more than that many days ago, with its drafts, decisions, saves and search rows, unless one of its drafts is pending or it belongs to a campaign run that is running or paused. It runs when the Brain starts and every 24 hours while it runs.                      | Owner 2026-12-21 |
| D-7  | Every deletion by D-1, D-2, D-3 or D-6 adds one line to the Space's deletion log: what (a website, a run's playbook and start time, or "older than {n} days"), how many runs, drafts, contacts and Sessions, who (the typed name; "Delete old records" for D-6) and when. The log holds no brief, draft, contact or other content. Space settings list it newest first, 100 at a time. A D-6 pass that deletes nothing adds no line. | Owner 2026-12-21 |
| D-8  | Before deleting, the confirmation says what will be deleted, with the counts of runs, drafts, contacts and Sessions from the Brain, and that it can't be undone. It needs the person's name, as **Review** does. It also says that drafts already saved to a mailbox and files already exported stay where they are.                                                                                                                 | D-1 to D-4       |
| D-9  | A deleted record can't be read back: after a deletion, its text is not in `gtm.sqlite3` or its `-wal` file. A test searches the files' bytes for a deleted contact's email, a claim's quote and a draft's text.                                                                                                                                                                                                                      | Privacy          |
| D-10 | A run still researching blocks deleting it or its account; the confirmation says to wait or cancel it. An account waiting in a running or paused campaign run is taken out of it, as removing it from the campaign does (C-3). **Delete Space** cancels the Space's running runs and campaign runs first.                                                                                                                            | Phases 2, 7      |
| D-11 | Records that point to a deleted run keep working: a campaign page shows the account's place without the run; a schedule's history keeps the firing and says its run was deleted; **Review**, **Home**, the sidebar count, **Accounts**, global search and Space usage stop counting and showing it within their refresh time.                                                                                                        | Phases 7, 9, 10  |
| D-12 | The suppression list is not changed by D-1 to D-4 or D-6, so a deleted person stays suppressed. Nothing is deleted in HubSpot or a mailbox.                                                                                                                                                                                                                                                                                          | Phases 5, 6      |
| D-13 | In a read-only Space the app offers no delete and no **Delete old records** change, as it offers no campaign changes there (C-14).                                                                                                                                                                                                                                                                                                   | C-14             |

### Not in Phase 11

- Undo or a recycle bin: deletion is final.
- Deleting by age anything but runs and their drafts (deal exports,
  schedule firings, the deletion log, contacts of accounts with no run).
- Deleting Sessions not linked to an account, or chat history kept by the
  model provider.
- Deleting data in HubSpot, a mailbox, exported files or this computer's
  backups.
- Deleting a single draft without its run.

### Exit criteria

- Brain tests: D-1, D-3, D-5 and D-6 each leave no row of the deleted
  records in any table in the first table, and leave another Space's and No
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
