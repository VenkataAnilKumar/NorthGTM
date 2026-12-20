# Phase 10 plan: long lists

Status: Requirements written 2026-12-20, waiting for owner review · Updated: 2026-12-20

Phase 10 makes **Accounts**, **Review**, the account page, **Playbooks**,
**Home** and global search show every record in a Space, not the newest 200.
It adds a search box to **Accounts**. It follows the
[six stages](../phase-process.md).

## 1. Requirements

Today the app reads the newest 200 records and builds each view from them:

| Where                      | What it reads now                                                                  | What goes missing                                                                                              |
| -------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Accounts**, **No Space** | The Space's newest 200 runs and No Space's newest 200, plus every imported account | An account researched only in older runs; an imported account shows **Not researched** after its run drops out |
| Account page               | Its runs among those 200; its decided drafts among the newest 200 of each status   | Older runs and decisions                                                                                       |
| **Review**                 | The newest 200 items of the chosen status                                          | Older items; the pending count stops at 200                                                                    |
| **Home**, GTM sidebar      | The same 200 runs and 200 pending items                                            | **Needs review** stops at 200                                                                                  |
| **Playbooks**              | A playbook's newest 200 runs                                                       | Older runs                                                                                                     |
| Global search (Ctrl/Cmd+K) | The newest 200 runs and 200 review items                                           | Older accounts, claims and drafts                                                                              |

A HubSpot import adds up to 10,000 accounts, and campaigns and schedules
start hundreds of runs, so these limits are reached in normal use. Campaign
pages and **Review**'s campaign filter already read the Brain 100 at a time
(Phase 7); this phase does the same for the rest.

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                                              | Source             |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| L-1  | **Accounts** lists every account in the Space: imported, or researched in any run. One row per website, newest event first (last run, or import for an account never researched), with the same columns as today. It shows 100 rows, then **Show more** adds 100. The total above the list is the Brain's count of the Space's accounts. | Roadmap            |
| L-2  | A search box on **Accounts** finds accounts whose website or HubSpot company name (L-13) contains the typed text, ignoring case, among every account in the Space. Results show 100 at a time with **Show more**, newest event first, with the number found. Clearing the box shows the full list again.                                 | Owner 2026-12-20   |
| L-3  | With a search, **Select all** ticks every account the search finds, and **Add to campaign** adds those; the Brain resolves the same search. Without a search, **Select all** works as in Phase 7 (C-2).                                                                                                                                  | L-2, C-2           |
| L-4  | **No Space** lists every account researched in No Space, 100 at a time, like L-1.                                                                                                                                                                                                                                                        | L-1                |
| L-5  | The account page lists every run for its website in the Space and every approved and rejected draft from them, newest first, 100 at a time.                                                                                                                                                                                              | Roadmap            |
| L-6  | **Review** lists each status's items newest first, 100 at a time with **Show more**. The campaign filter works as in Phase 7.                                                                                                                                                                                                            | Roadmap            |
| L-7  | Every count of pending drafts (**Review**'s tab, the GTM sidebar, **Home**'s **Needs review**) is the Brain's count, not the length of a list.                                                                                                                                                                                           | L-6                |
| L-8  | **Playbooks** lists a playbook's runs in the Space newest first, 100 at a time.                                                                                                                                                                                                                                                          | Roadmap            |
| L-9  | Global search finds accounts by website or company name, claims by text and drafts by subject or body among every record in the current Space, or every Space when none is set up. It shows up to 20 of each, best match first, and answers within 1 second of the last key typed, measured as in L-11.                                  | Owner 2026-12-20   |
| L-10 | Lists stay current without losing a person's place: a researching run's row still updates every 3 seconds; a run or item made elsewhere appears at the top within 15 seconds (10 for **Review**); rows already loaded with **Show more** stay loaded; a decided draft leaves **Review** as today.                                        | Phases 2, 4        |
| L-11 | With 10,000 accounts, 20,000 runs and 20,000 review items in one Space, the first 100 rows of **Accounts** and **Review** and a search on **Accounts** each come back from the Brain in under 500 ms on the test machine.                                                                                                                | L-1, L-2, L-6      |
| L-12 | Nothing else changes: draft checks, review decisions, campaigns, schedules, run notices and the API's existing answers keep their behaviour. New endpoints and parameters are added; none is removed.                                                                                                                                    | Turn, don't remove |
| L-13 | A HubSpot import stores each company's name with its account. An import also fills in, or updates, the name of an account already in the Space from an earlier HubSpot import. A CSV import stores no name. The name is used by search (L-2, L-9); no view shows it in this phase.                                                       | Owner 2026-12-20   |

### Not in Phase 10

- Sorting or filtering **Accounts** by anything but newest event and website
  text.
- Company names for CSV accounts, or for HubSpot accounts imported before
  this phase until a later HubSpot import fills them in.
- Showing company names in lists.
- Deleting old runs or setting how long records are kept.
- GTM in the web build.

### Exit criteria

- Brain tests: every list and count over a Space of 10,000 accounts, 20,000
  runs and 20,000 review items returns every record across pages, with none
  twice or missing when records are added between pages; L-11's times.
- App tests: **Show more**, the search box, **Select all** with a search, and
  counts past 200, with the Brain mocked.
- In the app: an account whose only run is older than 200 newer runs shows
  on **Accounts**, its page and in global search; the pending count shows 250
  with 250 pending; in light and dark themes, at 200% zoom, by keyboard and
  in German.
- Earlier phases' tests pass unchanged.

### Owner decisions (2026-12-20)

- Search box on **Accounts**.
- Global search runs in the Brain over every record.
- Long lists load 100 at a time with **Show more**; counts come from the
  Brain.
- Search matches the HubSpot company name too; a HubSpot import stores it
  from now on (L-13).
