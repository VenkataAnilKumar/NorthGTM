# Phase 3 plan: research depth

Status: Requirements approved 2026-12-11; design next · Updated: 2026-12-11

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

| ID   | Requirement                                                                                                                                                                                                                              |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-7  | GTM runs get a `browser` tool that opens a page in a headless browser, runs its scripts and returns the page text and links, with the same caps as `fetch_url` (400,000 bytes read, 12,000 characters returned, 3,000 for local models). |
| R-8  | The browser only opens addresses and follows links. It doesn't fill forms, sign in, download files or keep cookies between runs.                                                                                                         |
| R-9  | Every request the browser makes, including redirects, frames and scripts, to a private, loopback or link-local address is blocked. A test loads a page whose script requests `127.0.0.1` and checks that request was blocked.            |
| R-10 | A page opened with the browser is a source with origin `web`, the requested and final URL, and the retrieval time, exactly like `fetch_url`. Page content isn't saved.                                                                   |
| R-11 | A page load stops after 20 seconds and returns an error to the model; the run continues.                                                                                                                                                 |
| R-12 | A run opens at most 12 pages (5 for local models) across `fetch_url` and the browser, counting the homepage. The next one returns an error to the model and the run continues.                                                           |
| R-13 | The browser works in the packaged app on Windows, macOS and Linux without a separate download, as decision 10 requires for the libraries.                                                                                                |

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
