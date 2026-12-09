# Phase 3 plan: research depth

Status: Requirements, awaiting owner approval · Updated: 2026-12-09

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

| ID  | Requirement                                                                                                                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-1 | GTM runs get a `search` tool when a search provider is set on this device. The default provider is a SearXNG instance the user runs, reached at an address they enter. NorthGTM doesn't bundle or start it.                                  |
| R-2 | The optional provider is Google Programmable Search with the user's own key and engine ID, which Sessions already support. Keys are stored with the other device secrets and never logged or sent to the model.                              |
| R-3 | A search returns at most 10 results, each with title, URL and snippet. A run makes at most 5 searches; the sixth returns an error to the model and the run continues.                                                                        |
| R-4 | A search result is not a source. A claim or signal can cite a result only after the page is opened with `fetch_url` or the browser. Citations of unopened results are removed and recorded as unknowns, as cited pages not opened are today. |
| R-5 | A search query that contains the persona's name or email, or the offer text, is refused, as `fetch_url` refuses such URLs today.                                                                                                             |
| R-6 | With no provider set, a playbook that requires `search` is refused before it is stored, and the error names the setting to fill in.                                                                                                          |

### Browser (US-05, decision 6)

| ID   | Requirement                                                                                                                                                                                                                              |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-7  | GTM runs get a `browser` tool that opens a page in a headless browser, runs its scripts and returns the page text and links, with the same caps as `fetch_url` (400,000 bytes read, 12,000 characters returned, 3,000 for local models). |
| R-8  | The browser only opens addresses and follows links. It doesn't fill forms, sign in, download files or keep cookies between runs.                                                                                                         |
| R-9  | Every request the browser makes, including redirects, frames and scripts, to a private, loopback or link-local address is blocked. A test opens a public page that loads a resource from `127.0.0.1` and checks the request was blocked. |
| R-10 | A page opened with the browser is a source with origin `web`, the requested and final URL, and the retrieval time, exactly like `fetch_url`. Page content isn't saved.                                                                   |
| R-11 | A page load stops after 20 seconds and returns an error to the model; the run continues.                                                                                                                                                 |
| R-12 | A run opens at most 12 pages across `fetch_url` and the browser, counting the homepage. The thirteenth returns an error to the model and the run continues.                                                                              |

### Fetch rules for every site (decision 6)

| ID   | Requirement                                                                                                                                                                                                          |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-13 | Before any page on a host is opened, by `fetch_url`, the browser or the homepage prefetch, NorthGTM reads that host's `/robots.txt` and obeys its rules for the `NorthGTM` user agent, or for `*` when none name it. |
| R-14 | A robots.txt that answers 4xx allows everything. One that answers 5xx, times out after 10 seconds or can't be reached blocks the host for that run, following RFC 9309.                                              |
| R-15 | A page blocked by robots.txt returns an error to the model that says so; nothing is recorded as opened and the run continues.                                                                                        |
| R-16 | robots.txt is cached per host for 1 hour, at most 500 hosts, and the cache is dropped when the Brain restarts.                                                                                                       |
| R-17 | Requests to one host start at least 2 seconds apart across all runs in the Brain, or the host's `Crawl-delay` if longer, up to 30 seconds. A request waits for its turn; the wait counts toward the run timeout.     |
| R-18 | R-13 to R-17 apply to page requests, not to requests a page loads in the browser, and not to the search provider.                                                                                                    |

### Buying signals (US-06, decision 7)

| ID   | Requirement                                                                                                                                                                                                                         |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-19 | The research step may record up to 10 signals, kept apart from claims. Each has a kind (funding, hiring, leadership change, pricing change or other), a summary, the date it happened if a page states it, and at least one source. |
| R-20 | A signal that cites no page opened in the run is removed and recorded as an unknown, under the same rule as claims.                                                                                                                 |
| R-21 | The account page lists signals with kind, summary, date and sources. **Accounts** shows a signals count next to **Sources**.                                                                                                        |
| R-22 | Drafts don't use signals in Phase 3; the draft prompt and the **Claims cited** check are unchanged.                                                                                                                                 |

### CSV import (US-07, decision 8)

| ID   | Requirement                                                                                                                                                                                                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-23 | **Accounts** can import a CSV file into the active Space: UTF-8 (a byte-order mark is allowed), comma-separated, with a header row, at most 1 MB and 1,000 data rows.                                                                                  |
| R-24 | The domain comes from the first column named `domain` or `website`, ignoring case. A file with neither is refused before any row is read. Other columns are ignored.                                                                                   |
| R-25 | Each value becomes a domain the way **Research account** does (`https://www.acme.example/` → `acme.example`).                                                                                                                                          |
| R-26 | A row is skipped, with its row number and reason, when the value is empty, isn't a domain, is an IP address or `localhost`, or repeats a domain earlier in the file. A domain already in the Space is reported as already there and isn't added again. |
| R-27 | Imported accounts appear on **Accounts** as not researched, with no claims. Importing starts no research and opens no page.                                                                                                                            |
| R-28 | **Research account** started from an imported account has the website filled in.                                                                                                                                                                       |
| R-29 | The import result shows how many accounts were added, how many were already there, and every skipped row with its reason.                                                                                                                              |

### Playbook

| ID   | Requirement                                                                                                                                                                                           |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-30 | `account-outreach` research uses `search` and `browser` when they're available and still runs with `fetch_url` alone when they aren't, so a new user with only a local model can research an account. |
| R-31 | A playbook that requires `search` or `browser` runs when they're available. A test playbook that requires both runs end to end with a scripted model.                                                 |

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

### Exit criteria

From the roadmap, with the limits above:

- A playbook that requires `search` or `browser` runs; every page opened is a
  source and unopened results can't be cited (R-4, R-10, R-31).
- Every fetch obeys robots.txt and a per-site rate limit, with tests (R-13 to
  R-17).
- A CSV of domains imports into the active Space with every skipped row
  explained (R-23 to R-29).
- With a local model and a SearXNG instance, research on a public company
  opens at least one page found by search, and every claim and signal cites an
  opened page or is an unknown.
