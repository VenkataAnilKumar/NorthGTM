# Phase 10 plan: long lists

Status: Requirements and design approved 2026-12-20; architecture (ADR 0012) written and reviewed, waiting for owner approval · Updated: 2026-12-20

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
| L-13 | A HubSpot import stores each company's name with its account. An import also fills in, or updates, the name of an account already in the Space, whichever import added it. A CSV import stores no name. The name is used by search (L-2, L-9) and shown after the website on **Accounts** rows and global search rows (owner, design stage, 2026-12-20).                                  | Owner 2026-12-20   |

### Not in Phase 10

- Sorting or filtering **Accounts** by anything but newest event and the
  search text.
- Company names for CSV accounts, or for HubSpot accounts imported before
  this phase until a later HubSpot import fills them in.
- Showing company names anywhere but **Accounts** rows and global search.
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

## 2. Design

Read first: [design system](../../design-system/design.md) and
[product terminology](../../product-terminology.md). Phase 10 adds one
control, the search field on **Accounts**, and puts **Show more** on the
lists that don't have it. Everything reuses existing primitives and copy
patterns.

### Accounts

The view keeps its description, actions, selection bar and table. Between
the actions row and the table, a toolbar row (`flex items-center
gap-ds-control-gap`) holds:

1. A search field: `Input type="search" size="sm"` with
   `leadingIcon={<DsIcon icon={Search} />}`, as in **Settings** >
   **Connectors**. Placeholder and accessible name: "Search by website or
   company name". It is shown whenever the Space has at least one account;
   the empty state has none.
2. A count, `DsText role="meta"`, muted: "{{count}} accounts" with no
   search, "{{count}} found" with one. Both are the Brain's numbers.

Searching:

- The Brain is asked 250 ms after the last key. Until it answers, the
  previous rows stay and the table has `aria-busy="true"`.
- A polite live region says "{{count}} found" when the answer arrives, or
  "No accounts found" for none.
- With no match, the table gives way to `HomeHubEmptyState` (headingLevel
  h2, icon `Search`): title "No accounts match “{{query}}”", action **Clear
  search**, which empties the field and focuses it.
- **Escape** in a non-empty field clears it (the browser's `type="search"`
  behaviour); the field keeps focus.
- The search is kept while the person opens an account and comes back, and
  cleared when the Space changes.

**Show more** stays where it is, under the table: "Show {{count}} more
accounts", where count is the smaller of 100 and the rows the Brain has left.
Pressing it moves focus to the first new row's account button, as today.
As on a campaign page, a failed load shows the list's error alert with
**Retry**, and the rows already shown stay.

Selection:

- The header checkbox ticks the rows shown, as today.
- With a search, the selection bar's **Select all** reads "Select all
  {{count}} found" and ticks every match; without one it stays "Select all
  {{count}} accounts" (C-2).
- Changing or clearing the search clears the selection, since the ticked
  set no longer matches what is listed. The live region says "Selection
  cleared".

Refreshing: every row already loaded keeps its place and is refreshed on
the existing timer (3 seconds while a run researches, 15 otherwise). A run
or import made elsewhere adds its account at the top; rows below move down
and none is shown twice.

An account row with a stored company name shows it after the website in
the **Account** cell, as `DsText role="meta"`, muted: "acme.io Acme Corp",
with the name truncated first when the column is narrow and the full text
in the row's accessible name.

### No Space

The group shows its first 100 accounts and **Show {{count}} more
accounts** under them. **Move to** on a row and **Move all to {{space}}**
keep their labels; the Brain moves every No Space run of the account, or
every No Space run, and the group refreshes. The announcement is
unchanged.

### Account page

**Activity** lists the newest 100 runs with their sessions and decisions,
then "Show {{count}} more runs" (`Button variant="secondary" size="sm"`,
the same recipe as **Accounts**). Decisions load for the runs shown. The
summary at the top (latest brief, status) is unchanged.

### Review

Each status lists its newest 100 items, then "Show {{count}} more drafts"
(`layout.gtm-review-show-more`, existing, used today only with a campaign
filter). The line "Showing the newest 200. Choose a campaign to see all of
its drafts." is removed. Approving or rejecting a card removes it, as
today, and the count left drops by one. The 10-second refresh reads again
up to as many items as are loaded, so items loaded with **Show more** stay
and new ones appear at the top.

The pending number in the GTM sidebar ("{{count}} drafts waiting for
review"), on **Review**'s **Pending** tab and in **Home**'s **Needs
review** heading is the Brain's count. **Home** still lists the newest 5.

### Playbooks

A playbook's **Runs** table shows its newest 100 runs, then "Show
{{count}} more runs". No other change.

### Global search

The GTM source now gets the typed text and asks the Brain 250 ms after the
last key. Its rows are the Brain's matches and the dialog doesn't filter
them again. The dialog's limits stay: 8 per type in **All**, 50 in one
type's tab. While a request is open, the previous GTM rows stay. A failed
request leaves GTM rows out, as today.

**Design correction to L-9:** L-9 says up to 20 of each type. The dialog
already shows 8 per type in **All** and 50 in a type's tab for Sessions and
files; GTM rows follow the same limits, so the Brain returns up to 50 of
each.

Rows look as today, except that an account with a stored company name shows
it after the website in the row's title: "acme.io · Acme Corp".

### New copy

| Key                                    | English                                |
| -------------------------------------- | -------------------------------------- |
| `gtm-accounts-search`                  | Search by website or company name      |
| `gtm-accounts-total_one/_other`        | {{count}} account / {{count}} accounts |
| `gtm-accounts-found_one/_other`        | {{count}} found                        |
| `gtm-accounts-none-found`              | No accounts found                      |
| `gtm-accounts-no-match`                | No accounts match “{{query}}”          |
| `gtm-accounts-clear-search`            | Clear search                           |
| `gtm-campaign-select-found_one/_other` | Select all {{count}} found             |
| `gtm-campaign-selection-cleared`       | Selection cleared                      |
| `gtm-runs-show-more_one/_other`        | Show {{count}} more run / runs         |

Removed: `gtm-review-capped`. Every key in all 11 locales.

### States to check

Each list: loading the first page, an error with **Retry**, empty, one
page, several pages, **Show more** failing (the list's error alert, rows
kept). The search: typing, no match, clearing, a Space switch, a failed
search (the same alert). In light and dark themes, at 200% zoom, by
keyboard and in German.

### Owner answer (2026-12-20)

- Company names are shown after the website on **Accounts** rows and in
  global search account rows; L-13 is updated.

### Review of the design (2026-12-20)

Checked against the requirements and the code:

- **L-9's 20 rows** disagreed with the dialog's own limits (8 and 50);
  corrected above.
- **Review refresh (L-10)** didn't say what happens to items loaded with
  **Show more**; it now reads again up to as many as are loaded, as the
  campaign filter does (C-12).
- **Loading state for Show more:** the first draft gave the button a
  "Loading…" label with a key that doesn't exist. Campaign pages, the
  nearest surface, show no busy state and use the list's error alert on
  failure; this design now does the same.
- **Quotes:** the no-match title uses “ ” as the existing
  `gtm-session-continue` does.
- Reused primitives: `Input` (search, `sm`), `DsIcon` (`Search`, `main`),
  `DsText` (`meta`), `Button` (`secondary`, `sm`; `text`, `sm`),
  `HomeHubEmptyState`, `Alert` (`error`), `Table`. No new token, primitive
  or exception.

## 3. Architecture

[ADR 0012](../../architecture/0012-long-lists.md). In short:

- The Brain stores each run's normalised website in a new
  `playbook_runs.account_domain` column, filled in for old runs at the first
  start, and indexes it with the Space and time.
- HubSpot company names go in a new `gtm_account_names` table, for every
  company with a usable website, so researched accounts get names too.
- A new `gtm_search_rows` table holds case-folded text for accounts, the
  claims of each account's newest brief, and drafts. The store keeps it in
  step in the same transaction as each change, and fills it at the first
  start.
- New endpoints page with a cursor and return a total: account rows,
  playbook runs, review items. Global search is `GET /gtm/search`. Existing
  endpoints gain optional parameters; none changes its answer without them.
- The app reads pages through new hooks; the run notifier, **Home**'s
  **Researching** and GTM setup keep the newest-200 runs poll.

### Review of the architecture (2026-12-20)

Checked against the requirements, the design and the code:

- **HubSpot import skips researched accounts.** `add_accounts` adds no
  `accounts` row for a domain the Space has researched, so a name column on
  `accounts` couldn't hold their names (L-13). Names have their own table.
- **Case.** SQLite's `LIKE` ignores case for ASCII only; company names
  aren't always ASCII. Search text and queries are case-folded in Python.
- **Move all (L-4)** moved the runs of the accounts listed. With `all`, the
  Brain moves every No Space run that names an account, which is what the
  group lists; battlecards and launch kits in No Space stay, as today.
- **`useReviewItems`** would have been left with one reader, **Home**,
  fetching 200 pending items to show 5. **Home** reads the pending page
  instead and the hook is removed.
- **Not changed:** campaign pages and their review filter already page
  (Phase 7); the Spaces table's counts come from `SpaceUsage`.
