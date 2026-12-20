# Phase 10 plan: long lists

Status: Requirements written and reviewed 2026-12-20, waiting for owner approval · Updated: 2026-12-20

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

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                               | Source             |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| L-1  | **Accounts** lists every account in the Space: imported, or researched in any run. One row per website, newest event first (last run, or import for an account never researched), with the same columns as today. It shows 100 rows, then **Show more** adds 100. The total above the list is the Brain's count of the Space's accounts.                                                  | Roadmap            |
| L-2  | A search box on **Accounts** finds accounts whose website or HubSpot company name (L-13) contains the typed text, ignoring case, among every account in the Space. Results show 100 at a time with **Show more**, newest event first, with the number found. Clearing the box shows the full list again.                                                                                  | Owner 2026-12-20   |
| L-3  | With a search, **Select all** ticks every account the search finds, and **Add to campaign** adds those; the Brain resolves the same search, and the bar shows the Brain's count of them. Without a search, **Select all** works as in Phase 7 (C-2).                                                                                                                                      | L-2, C-2           |
| L-4  | **No Space** lists every account researched in No Space, 100 at a time, like L-1. **Move to** moves every No Space run of that account into the Space, and **Move all to** every No Space run, loaded or not; the Brain resolves which runs.                                                                                                                                              | L-1                |
| L-5  | The account page lists every run for its website in the Space and every approved and rejected draft from them, newest first, 100 at a time. In a Space it leaves out the account's No Space runs, as today.                                                                                                                                                                               | Roadmap            |
| L-6  | **Review** lists each status's items newest first, 100 at a time with **Show more**. The campaign filter works as in Phase 7.                                                                                                                                                                                                                                                             | Roadmap            |
| L-7  | Every count of pending drafts (**Review**'s tab, the GTM sidebar, **Home**'s **Needs review**) is the Brain's count, not the length of a list.                                                                                                                                                                                                                                            | L-6                |
| L-8  | **Playbooks** lists a playbook's runs in the Space newest first, 100 at a time.                                                                                                                                                                                                                                                                                                           | Roadmap            |
| L-9  | Global search finds accounts by website or company name, claims by text and drafts by subject or body among every record in the current Space, or every Space when none is set up. It shows up to 20 of each: accounts whose website or name starts with the text first, then the rest; within each, newest first. It answers within 1 second of the last key typed, measured as in L-11. | Owner 2026-12-20   |
| L-10 | Lists stay current without losing a person's place: a researching run's row still updates every 3 seconds; a run or item made elsewhere appears at the top within 15 seconds (10 for **Review**); rows already loaded with **Show more** stay loaded; a decided draft leaves **Review** as today.                                                                                         | Phases 2, 4        |
| L-11 | With 10,000 accounts, 20,000 runs and 20,000 review items in one Space, the first 100 rows of **Accounts** and **Review** and a search on **Accounts** each come back from the Brain in under 500 ms. A timing script in the test stage measures them on the session's container and records the times in §5.                                                                             | L-1, L-2, L-6      |
| L-12 | Nothing else changes: draft checks, review decisions, campaigns, schedules and the API's existing answers keep their behaviour. Run notices keep reading the newest runs, since they only need runs that just changed. New endpoints and parameters are added; none is removed.                                                                                                           | Turn, don't remove |
| L-13 | A HubSpot import stores each company's name with its account. An import also fills in, or updates, the name of an account already in the Space, whichever import added it. A CSV import stores no name. The name is used by search (L-2, L-9); no view shows it in this phase.                                                                                                            | Owner 2026-12-20   |

### Not in Phase 10

- Sorting or filtering **Accounts** by anything but newest event and the
  search text.
- Company names for CSV accounts, or for HubSpot accounts imported before
  this phase until a later HubSpot import fills them in.
- Showing company names in lists.
- Deleting old runs or setting how long records are kept.
- GTM in the web build.

### Exit criteria

- Brain tests: every list and count over a Space of 10,000 accounts, 20,000
  runs and 20,000 review items returns every record across pages, with none
  twice or missing when records are added between pages.
- L-11's times, measured by the timing script.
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

### Review of the requirements (2026-12-20)

Checked against the code:

- **Where a run's account is stored.** A run's website is only inside its
  stored request (`inputs.company_domain`), and the Brain normalises it in
  Python when it counts a Space's accounts (Phase 7). Listing, paging and
  searching 20,000 runs by account needs it stored on its own, normalised,
  for old runs too. That is for the architecture; L-11 makes it testable.
- **Moving No Space accounts (now L-4).** **Move to** and **Move all to**
  send the ids of the runs the app has loaded. With paging, older No Space
  runs of the same account would stay behind. L-4 now has the Brain resolve
  the runs.
- **The account page in a Space (now L-5)** leaves out the account's No
  Space runs today; L-5 now says so.
- **Global search order (now L-9).** "Best match first" couldn't be tested;
  L-9 now gives the order.
- **Timing (now L-11).** A test that fails on a slow run is flaky; the times
  are measured by a script in the test stage and recorded, not asserted in
  the test suite.
- **Company names (now L-13).** An account added by a CSV import and later
  found by a HubSpot import also gets the name.
- **Selection count (now L-3).** With a search, the bar's count is the
  Brain's count of matches, as **Select all** already uses the Brain's
  count of the Space.
- **Run notices (now L-12).** They read the newest runs of every Space
  through the same poll as **Accounts**. They need only runs that just
  changed, so they keep that read when **Accounts** moves to pages.
- **Unchanged and enough as is:** the Spaces table's account and pending
  draft counts already come from the Brain's usage counts; **Home**'s
  **Researching** list holds running runs, which are at most the run limit
  (2 by default) and always among the newest; GTM setup only asks whether
  any run exists.
