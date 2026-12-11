# Phase 3 plan: research depth

Status: Requirements, design and architecture approved 2026-12-11; implementation, test and review done; accepted by the owner 2026-12-11, with the search criterion open · Updated: 2026-12-11

Phase 3 builds on [roadmap Phase 3](../roadmap.md#phase-3-research-depth),
[decisions 6, 7 and 8](../open-decisions.md), FR-8 and FR-9 in the
[PRD](../../04-specs/prd.md), and user stories US-05, US-06 and US-07. It
follows the [six stages](../phase-process.md).

## 1. Requirements

Today a GTM run has one research tool, `fetch_url`: a GET request for a known
address. A playbook that requires `search` or `browser` is refused before it
is stored. Nothing reads robots.txt or limits how often a site is fetched.
Accounts exist only as runs, so an account can't be added without researching
it.

### Search (US-05, decision 6)

| ID  | Requirement                                                                                                                                                                                                                                                                                                                                                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-1 | GTM runs get a `search` tool when a search provider is set on this device. The default provider is a SearXNG instance the user runs, reached at an address they enter. NorthGTM doesn't bundle or start it. Saving the address runs one test query, and a failure says why, including when the instance doesn't allow JSON output, which SearXNG turns off by default. |
| R-2 | The optional provider is Google Programmable Search with the user's own key and engine ID, which Sessions already support. Keys are stored with the other device secrets and never logged or sent to the model.                                                                                                                                                        |
| R-3 | A search returns at most 10 results (5 for local models), each with title, URL and snippet. A run makes at most 5 searches (2 for local models); the next one returns an error to the model and the run continues.                                                                                                                                                     |
| R-4 | A search result is not a source. A claim or signal can cite a result only after the page is opened with `fetch_url` or the browser. Citations of unopened results are removed and recorded as unknowns, as cited pages not opened are today.                                                                                                                           |
| R-5 | A search query that contains any of the run's private inputs (every input except the company domain: contact name, email, title, persona and offer) is refused, as `fetch_url` refuses such URLs today. So the agent can search for the company but not for the contact by name.                                                                                       |
| R-6 | With no provider set, a playbook that requires `search` is refused before it is stored, and the error names the setting to fill in.                                                                                                                                                                                                                                    |

### Browser (US-05, decision 6)

| ID   | Requirement                                                                                                                                                                                                                                                                                                                 |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-7  | GTM runs get a `browser` tool that opens a page in a headless browser, runs its scripts and returns the page text and links, with the same character caps as `fetch_url` (12,000 characters returned, 3,000 for local models). Unlike `fetch_url`, it has no byte limit; the 20-second load limit (R-11) bounds it instead. |
| R-8  | The browser only opens addresses and follows links. It doesn't fill forms, sign in, download files or keep cookies between runs.                                                                                                                                                                                            |
| R-9  | Every request the browser makes, including redirects, frames and scripts, to a private, loopback or link-local address is blocked. A test loads a page whose script requests `127.0.0.1` and checks that request was blocked.                                                                                               |
| R-10 | A page opened with the browser is a source with origin `web`, the requested and final URL, and the retrieval time, exactly like `fetch_url`. Page content isn't saved.                                                                                                                                                      |
| R-11 | A page load stops after 20 seconds and returns an error to the model; the run continues.                                                                                                                                                                                                                                    |
| R-12 | A run opens at most 12 pages (5 for local models) across `fetch_url` and the browser, counting the homepage. The next one returns an error to the model and the run continues.                                                                                                                                              |
| R-13 | The browser works in the packaged app on Windows, macOS and Linux without a separate download, as decision 10 requires for the libraries.                                                                                                                                                                                   |

### Fetch rules for every site (decision 6)

| ID   | Requirement                                                                                                                                                                                                                                                                                               |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-14 | Before any page on a host is opened, by `fetch_url`, the browser or the homepage prefetch, and again at each redirect to a new host, NorthGTM reads that host's `/robots.txt` and obeys the group for the `NorthGTM` token, or `*` when none matches. The request's User-Agent stays `NorthGTM-research`. |
| R-15 | A robots.txt that answers 4xx, other than 429, allows everything. One that answers 429 or 5xx, times out after 10 seconds or can't be reached blocks the host for that run. This follows RFC 9309, except that 429 blocks.                                                                                |
| R-16 | A page blocked by robots.txt returns an error to the model that says so; nothing is recorded as opened and the run continues.                                                                                                                                                                             |
| R-17 | robots.txt is cached per host for 1 hour, at most 500 hosts, and the cache is dropped when the Brain restarts.                                                                                                                                                                                            |
| R-18 | Requests to one host start at least 2 seconds apart across all runs in the Brain, or the host's `Crawl-delay` if longer, up to 30 seconds. A request waits for its turn; the wait counts toward the run timeout.                                                                                          |
| R-19 | R-14 to R-18 apply to page requests, not to requests a page loads in the browser, and not to the search provider.                                                                                                                                                                                         |

### Buying signals (US-06, decision 7)

| ID   | Requirement                                                                                                                                                                                                                                                                                                                |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-20 | The research step may record up to 10 signals, kept apart from claims. Each has a kind (funding, hiring, leadership change, pricing change or other), a summary, the date it happened if a page states it, and at least one source. Today's `Signal` model requires a date and allows one source, so its contract changes. |
| R-21 | A signal that cites no page opened in the run is removed and recorded as an unknown, under the same rule as claims.                                                                                                                                                                                                        |
| R-22 | The account page lists signals with kind, summary, date and sources. **Accounts** shows a signals count next to **Sources**.                                                                                                                                                                                               |
| R-23 | Drafts don't use signals in Phase 3; the draft prompt and the **Claims cited** check are unchanged.                                                                                                                                                                                                                        |

### CSV import (US-07, decision 8)

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-24 | **Accounts** can import a CSV file into the active Space: UTF-8 (a byte-order mark is allowed), comma-separated, with a header row, at most 1 MB and 1,000 data rows. A larger file is refused whole and nothing is imported. Without an active Space, import is unavailable and says to choose one.                                                                                                                                                                               |
| R-25 | The domain comes from the first column named `domain` or `website`, ignoring case. A file with neither is refused before any row is read. Other columns are ignored.                                                                                                                                                                                                                                                                                                               |
| R-26 | Each value becomes a domain the way **Research account** does (`https://www.acme.example/` → `acme.example`).                                                                                                                                                                                                                                                                                                                                                                      |
| R-27 | A row is skipped, with its row number and reason, when the value is empty, isn't a domain, is an IP address or `localhost`, or repeats a domain earlier in the file. A domain is letters, digits and hyphens in dot-separated labels of 1 to 63 characters, at least two labels, at most 253 characters, with a last label that isn't all digits; Unicode names are stored in their `xn--` form. A domain already in the Space is reported as already there and isn't added again. |
| R-28 | Imported accounts appear on **Accounts** as not researched, with no claims. Importing starts no research and opens no page.                                                                                                                                                                                                                                                                                                                                                        |
| R-29 | **Accounts** lists every account in the Space, imported or researched, one row per domain. The newest-200-runs limit applies to runs, not to imported accounts.                                                                                                                                                                                                                                                                                                                    |
| R-30 | **Research account** started from an imported account has the website filled in.                                                                                                                                                                                                                                                                                                                                                                                                   |
| R-31 | The import result shows how many accounts were added, how many were already there, and every skipped row with its reason.                                                                                                                                                                                                                                                                                                                                                          |
| R-32 | The import result offers **Undo import**, which removes the accounts that import added, except any that have a run.                                                                                                                                                                                                                                                                                                                                                                |
| R-33 | An account with no runs can be removed from **Accounts**. An account with a run can't be removed in Phase 3.                                                                                                                                                                                                                                                                                                                                                                       |

### Playbook

| ID   | Requirement                                                                                                                                                                                           |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-34 | `account-outreach` research uses `search` and `browser` when they're available and still runs with `fetch_url` alone when they aren't, so a new user with only a local model can research an account. |
| R-35 | A playbook that requires `search` or `browser` runs when they're available. A test playbook that requires both runs end to end with a scripted model.                                                 |

### Not in Phase 3

- Contact discovery, email lookup and data-provider connectors (Phase 6).
- CRM import (Phase 6) and CRM write-back.
- Researching imported accounts in bulk; each is started by hand, and at most
  2 runs are in progress at once.
- Signals in drafts, and runs started by a signal (Phase 5).
- Signals that need a provider: web visits, product usage, job changes.
- Search or browser for the Session Researcher preset; it keeps its current
  tools.
- Saving page content.
- Removing an account that has a run; that needs run deletion (FR-15).

### Owner decisions (2026-12-11)

- Searches that contain the contact's name stay refused (R-5). Contact data
  comes from providers in Phase 6 (decision 7).
- Accounts with no runs can be removed, and an import can be undone (R-32,
  R-33).

### Exit criteria

From the roadmap, with the limits above:

- A playbook that requires `search` or `browser` runs; every page opened is a
  source and unopened results can't be cited (R-4, R-10, R-35).
- Every fetch obeys robots.txt and a per-site rate limit, with tests (R-14 to
  R-18).
- A CSV of domains imports into the active Space with every skipped row
  explained, and a mistaken import can be undone
  (R-24 to R-33).
- With a local model and a SearXNG instance, research on a public company
  opens at least one page found by search, and every claim and signal cites an
  opened page or is an unknown.

## 2. Design

Read before writing: [`docs/design-system/design.md`](../../design-system/design.md)
and the [terminology contract](../../product-terminology.md). Phase 3 adds no
primitive, token or exception. Copy is English; every new key also goes into
the other 10 locales. **Bold** words are exact UI copy.

### Search settings (R-1, R-2)

Settings, **Connectors**, **Web search** (the built-in Search connector,
`SearchSettingsPanel`) gains a group above the Querit group. The Querit and Google groups stay as they are.

- Heading **SearXNG**; description **Research searches the web through a
  SearXNG instance you run. NorthGTM doesn't start it.**
- `Input` titled **SearXNG address**, optional, placeholder
  `http://localhost:8080`, note **Turn on JSON results in its settings.yml
  (search.formats).**
- **Save changes** saves the address and, when the address changed, runs one
  test search for the fixed query `example`. While it runs, the button reads
  **Checking…** and is disabled.
- Result, shown under the field with the `Input` note and validation tone:
  - success: **Connected. Research can search the web.**
  - bad address: **Enter an address that starts with http:// or https://.**
  - no answer: **Couldn't reach {{address}}.**
  - JSON off: **This instance doesn't allow JSON results. Add json to
    search.formats in its settings.yml.**
  - anything else: **The test search failed: {{reason}}**
- Clearing the field and saving removes the provider; no test runs.
- Google Programmable Search keeps its fields. GTM runs use it only when
  SearXNG isn't set and both Google fields are filled.

### Research account (R-30, R-34)

`ResearchAccountDialog`, unchanged except:

- Opened from an account with no runs, **Company website** is filled in with
  the domain.
- With no search provider set, a meta line under the fields reads **Research
  opens the company website and pages it links to. To find more pages, set up
  search in Settings, Connectors, Web search.** It's text, not a link: leaving the
  dialog would lose what was typed. With a provider set, or while that isn't
  known yet, no line shows.

### Accounts (R-22, R-24, R-28 to R-33)

`AccountsView`:

- Header actions: **Import CSV** (`Button` secondary, `sm`, icon `Upload`)
  before **Research account** (primary). With no accounts, the empty state
  shows **Research account** as its action and **Import CSV** as its secondary
  action; the empty-state body becomes **Research an account or import a CSV
  of domains to get started. Nothing is sent.**
- Without an active Space, **Import CSV** still opens the dialog, which shows
  only **Choose a Space to import accounts.** and **Close**. A disabled button
  can't take focus, so a tooltip on it would never reach a keyboard user.
- Without an active Space, **Accounts** lists the accounts of every Space, as
  it lists their runs today.
- Columns: Account, Status, **Signals** (new), Sources, Claims, Unknowns,
  Last run. Signals uses a new key: the existing `gtm-col-signals` key already
  reads "Sources".
- A row with no runs: Status is a neutral `Tag` **Not researched**; the four
  counts show **–** followed by visually hidden text **None** (an
  `aria-label` on a plain `span` isn't read); Last run shows **Imported
  {{time}}**. An icon-only ghost `Button` `xs` with `Trash2` at
  `main-compact` (the xs icon slot is 12px), named **Remove {{domain}}**, sits
  in the Status cell where **Cancel** sits for a running row.
- **Remove** opens `ConfirmModal`: title **Remove {{domain}}?**, message **It
  hasn't been researched. Nothing else is deleted.**, confirm **Remove**
  (error tone). On success, focus moves to the next row's account button, or
  to **Import CSV** if the list is empty.
- Rows sort by their latest event, newest first: the last run, or the import
  time for rows with no runs.

### Import accounts dialog (R-24 to R-27, R-31, R-32)

A `Dialog` (`DialogContent size="sm"`, focus returns to **Import CSV**).

- Title **Import accounts**. Body **Choose a CSV file with a domain or website
  column, up to 1,000 rows and 1 MB. Importing doesn't start research.**
- **Choose file** (`Button` outline) opens the file picker (`.csv`); the file
  name then shows beside it as meta text. No drag-and-drop: the Skills upload
  drop zone is a clickable `div` that a keyboard can't reach, so it isn't
  reused.
- Footer: **Cancel** (ghost) and **Import** (primary, disabled until a file
  is chosen; **Importing…** while it runs).
- File errors, in an error `Alert` above the footer; nothing is imported:
  - **This file is larger than 1 MB.**
  - **This file has more than 1,000 rows after the header.**
  - **This file has no domain or website column.**
  - **This file isn't UTF-8 text.**
  - **The import failed: {{reason}}**
- Result, which replaces the body and is announced (`role="status"`):
  - One sentence per count that isn't zero, each a plural key (`_one`,
    `_other`, and the extra forms Arabic and Russian need), never joined
    from fragments: **Added {{count}} accounts.**, **{{count}} were already
    in this Space.**, **Skipped {{count}} rows.**
  - Under **Skipped rows**, a list of **Row {{row}}: {{reason}}** that
    scrolls inside the dialog (`scrollbar-always-visible`) so the footer
    stays visible at 200% zoom. Rows count CSV records with the header as row
    1, so a quoted value that spans lines is one row. Reasons: **Empty**,
    **Not a domain: {{value}}**, **IP address or localhost: {{value}}**,
    **Repeats row {{row}}**. `{{value}}` is cut to 100 characters and shown
    as text.
  - Footer: **Undo import** (outline) and **Done** (primary). **Undo import**
    replaces the summary with **Import undone. Removed {{removed}} accounts.**,
    plus **Kept {{kept}} that have research.** when any were kept.
  - Undo is offered only in this result. After **Done**, accounts are removed
    one at a time.

### Account page (R-21, R-22, R-30, R-33)

`AccountDetail` and `BriefView`:

- An account with no runs shows the **Not researched** tag beside its name
  and reuses the empty state: title **Not researched yet**, body **Imported
  {{time}}. Research it to get a brief with cited sources and a draft for
  review.**, action **Research account**, secondary action **Remove
  account**, which opens the same `ConfirmModal` and returns to **Accounts**
  with focus on **Import CSV**.
- A **Signals** `Card` between **Claims** and **Unknowns**, empty text **No
  signals were found.** Each signal:
  - a neutral outline `Tag` with its kind: **Funding**, **Hiring**,
    **Leadership change**, **Pricing change** or **Other**;
  - the summary;
    - meta text with the date at the precision the page gave (day, month or
      year, in the locale's format), or **Date not stated**;
  - its sources, listed as claims list theirs.
- Pages opened with the browser show as **Web** sources, like fetched pages.

### States checked in the test stage

Each surface above in light and dark themes, at 200% zoom, by keyboard alone,
with the longest locale strings, and with 1,000 accounts on **Accounts**.

## 3. Architecture

Recorded in [ADR 0003](../../architecture/0003-research-depth.md), which
gives the reasons and the options rejected.

| Part                    | Where                                                     | Requirements          |
| ----------------------- | --------------------------------------------------------- | --------------------- |
| Browser host            | `electron/main/gtmBrowser.ts`, started by Electron        | R-7 to R-13           |
| Browser tool            | `backend/app/gtm/browser_tool.py`, calls the host         | R-7, R-10, R-12       |
| Search tool and test    | `backend/app/gtm/search_tool.py`, `POST /gtm/search/test` | R-1 to R-6            |
| robots.txt, rate limits | `backend/app/gtm/site_rules.py`                           | R-14 to R-19          |
| Run budgets, tools      | `backend/app/gtm/service.py`                              | R-3, R-12, R-34, R-35 |
| Signals                 | `Signal`, `ResearchBrief` in `libs/gtm`; runner prompt    | R-20 to R-23          |
| Import rules            | `libs/gtm/account_import.py`                              | R-24 to R-28          |
| Accounts store and API  | `backend/app/gtm/store.py`, `gtm_controller.py`           | R-28 to R-33          |
| UI                      | `src/features/gtm`, `SearchSettingsPanel`                 | Design section        |

- No new dependency.
- Contracts: the `playbook`, `research-brief` and `signal` schemas change.
- Secrets: the search key and address are sent with each run, like the model
  key, and dropped from the stored request.

**Requirement change, approved 2026-12-11:** R-7 limits the browser to 400,000 bytes
read. A page that streams without a length can't be cut there, so the browser
is limited by the 20-second load time and the character caps instead. The
byte limit stays on `fetch_url`.

## 4. Implementation

Built 2026-12-11 on `claude/happy-hawking-in70cq`, in four parts: Electron
browser host, libraries and Brain, UI, and the platform server's Search
config names. Two fixes came out of the test stage: research windows are kept
out of the app's window list, and the homepage note names the search and
browser tools a run has.

## 5. Test

Run 2026-12-11 in this container: Electron on a virtual display, a local
SearXNG at `127.0.0.1:8888`, Ollama on CPU with qwen2.5 3B and 7B.

### Exit criteria results

| Criterion                                                                                    | Result      | Evidence                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A playbook that requires `search` or `browser` runs; only opened pages can be cited          | Passed      | `test_a_playbook_requiring_search_and_browser_runs_end_to_end` with a scripted model. In the app, the browser tool opened `https://linear.app/about` through the Electron host and the proxy, and the page was recorded as opened.                                                                                 |
| Every fetch obeys robots.txt and a per-site rate limit, with tests                           | Passed      | 25 tests in `test_site_rules.py`.                                                                                                                                                                                                                                                                                  |
| A CSV imports with every skipped row explained, and an import can be undone                  | Passed      | In the app: 2 added, 2 already there, 6 skipped rows each with its reason; **Undo import** removed the 2.                                                                                                                                                                                                          |
| With a local model and SearXNG, research opens a page found by search; every claim cites one | **Not met** | SearXNG returned real results for a test query, and a query with the contact's name was refused. But in 5 runs, qwen2.5 3B never called search or the browser, including 1 run after the homepage note named them. Its signals were made up from the run's inputs. The 7B run timed out after 1,800 s on this CPU. |

### States

| State                                         | Result      | Notes                                                                                      |
| --------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------ |
| Light theme, 100% and 200%                    | Passed      | Accounts, import dialog and result, account page, Search settings.                         |
| Dark theme, 100% and 200%                     | Passed      | Same surfaces.                                                                             |
| Keyboard only                                 | Passed      | Import dialog: focus ring, tab order stays inside, Escape returns focus to **Import CSV**. |
| Longest locale (German), 100% and 200%        | Passed      | No page-wide sideways scroll; at 200% the table scrolls inside its own area.               |
| 1,000 accounts on **Accounts**                | Passed      | 1,000-row import added 1,000; all rows rendered; scrolling to the end kept frames short.   |
| SearXNG address wrong                         | Passed      | "Couldn't reach http://127.0.0.1:8899."                                                    |
| SearXNG with JSON results off                 | Not checked |                                                                                            |
| Screen reader, Windows and macOS packaged app | Not checked | No packaged build was made; decision 10's smoke test is still to come.                     |

### Automated checks

- Libraries: 166 passed, 1 skipped; ruff, import contracts and the 10
  contract schemas pass.
- Brain: GTM and scripted end-to-end tests, 266 passed, 2 skipped; ruff shows
  only the 5 findings that were already there.
- Frontend: 411 tests in the GTM, Connectors and browser-host files; type
  check, import boundaries, i18n parity and design tokens pass.
- Platform server: 226 passed.

### Found in testing

- Fixed: when research hit the 2,048-token answer limit in its formatting
  step, the run failed, because only steps without tools retried (resend.com
  run). The formatting step now asks once more with the JSON requested in the
  prompt only. Covered by two engine tests; not rerun with a live model.
- Not fixed: a small model's brief can restate the Space's target companies
  and the persona as claims about the account, citing the homepage, and all
  draft checks still pass (issue 63).

### Owner decision on the open criterion (2026-12-11)

Phase 3 goes to review with the search criterion open. It is checked on a
real machine with a local model of 7B or larger, together with Phase 2's
exit criteria.
