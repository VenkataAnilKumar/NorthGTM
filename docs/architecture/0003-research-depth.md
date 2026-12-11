# ADR 0003: Search, browser, site rules and imported accounts

- **Status:** Accepted (2026-12-11)
- **Date:** 2026-12-11
- **Deciders:** project owner
- **Scope:** how GTM runs search and browse, where robots.txt and rate limits
  are enforced, how signals are stored, and how imported accounts are kept

## Context

[Phase 3](../07-implementation/phases/phase-3.md) gives GTM runs search and a
browser (decision 6), buying signals (decision 7) and CSV import (decision 8).
Today the Brain has one research tool, `fetch_url` in
`backend/app/gtm/fetch_tool.py`, and an account exists only as runs in the GTM
SQLite store. The desktop app is Electron 33.4.11, which starts the Brain and
already opens a Chrome DevTools Protocol (CDP) port for Session browsing.

A spike on 2026-12-11 checked two ways of reaching Electron's Chromium:

- Over CDP, `Target.createBrowserContext` fails with "Failed to create browser
  context", so the Brain can't open a page with its own cookie store that way.
- In Electron's main process, a hidden `BrowserWindow` on an in-memory session
  (`session.fromPartition` without `persist:`) ran the page's script, returned
  its text and links, and `webRequest.onBeforeRequest` cancelled the page's
  request to a second local port before it was sent. The default session's
  cookies were untouched.

## Decision

### 1. The browser runs in Electron's main process

- `electron/main/gtmBrowser.ts` serves one endpoint, `POST /open`, on
  `127.0.0.1` at a free port. Each request needs a bearer token of 32 random
  bytes, made at start and compared in constant time.
- Electron passes `NORTHGTM_GTM_BROWSER_URL` and `NORTHGTM_GTM_BROWSER_TOKEN`
  to the Brain when it starts it. Without them, as with `uv run` or in
  backend tests, GTM runs have no `browser` capability.
- Each `/open` makes a new in-memory session and a hidden window with
  `sandbox`, `contextIsolation`, no Node integration and no preload, loads the
  URL, waits for the load event plus 1.5 seconds, reads `document.title`,
  `document.body.innerText` and the links, then destroys the window and clears
  the session. No cookie or storage outlives one page.
- Every request the page makes goes through `onBeforeRequest`: the host is
  resolved with `session.resolveHost`, Chromium's own resolver, and a
  private, loopback, link-local or unspecified address cancels the request
  (R-9). Downloads, pop-ups and permission requests are refused.
- A main-frame redirect or script navigation is not followed. The page stops
  and `/open` returns `redirected_to`; the Brain checks that address under
  the same rules as `fetch_url` and opens it again, up to 4 redirects.
- At most 2 pages are open at once, matching the 2-run limit; a third waits.
  A page that hasn't loaded after 20 seconds is closed and returns an error
  (R-11).
- With the opt-in fetch proxy set, the session uses it with
  `session.setProxy`.

### 2. Search runs in the Brain

- `backend/app/gtm/search_tool.py` gives runs a `search_web(query)` tool for
  one provider:
  - SearXNG: `GET {address}/search?q=…&format=json`. The address is one the
    user typed, so it may be private or loopback; it is the only address
    exempt from the private-address rule.
  - Google Programmable Search: `GET
https://www.googleapis.com/customsearch/v1` with the key and engine ID.
- A query is refused when it carries a withheld input, with the same word
  matching as `check_not_leaking` (R-5).
- The start request gains `search`: `{provider: "searxng", url}` or
  `{provider: "google", api_key, engine_id}`. The frontend fills it from the
  platform server's `search` config group, as it fills `model` today. The
  stored request keeps only `search.provider`; the address, key and engine ID
  are dropped, as `model.api_key` is dropped today.
- `POST /gtm/search/test` with `{url}` runs the test query `example` and
  answers `{ok}` or `{ok: false, code, message}` with `code` one of
  `bad_address`, `unreachable`, `json_disabled` or `other`.

### 3. Site rules in front of every page request

- `backend/app/gtm/site_rules.py` holds one `SiteRules` for the Brain process.
  `fetch_url`, the homepage prefetch and the browser call it before each page
  request and each redirect hop.
- robots.txt is parsed by NorthGTM's own parser, following RFC 9309: group
  matching by product token, longest-match `Allow` and `Disallow`, `*` and `$`
  patterns, and at most 500 KiB read. Python's `urllib.robotparser` uses first
  match, not longest match, so it isn't used. `Crawl-delay` is read even
  though RFC 9309 doesn't define it.
- robots.txt is fetched with the same vetted client as `fetch_url`. Answers
  are cached per host for 1 hour, at most 500 hosts, least recently used
  first out. A 429, 5xx or unreachable answer blocks the host for the run
  that saw it and isn't cached.
- The rate limit is a per-host next-allowed time behind a lock. A request
  sleeps until its slot; robots.txt requests take slots too.

### 4. Run budgets and capabilities

- The Brain gives each run a `RunBudget`: pages opened (12, or 5 for local
  models, counting the homepage) and searches (5, or 2). A tool over budget
  returns an error to the model.
- The capabilities a run gets are `web_fetch`, plus `search` when the request
  has `search`, plus `browser` when Electron passed the browser endpoint.
- The playbook schema gains `uses`: capabilities a playbook uses when they're
  present. `account-outreach` v3 has `requires: [web_fetch]` and
  `uses: [search, browser]`. A playbook whose `requires` isn't met is still
  refused before it is stored.

### 5. Signals in the brief

- `Signal` in `libs/gtm` becomes: `id`, `kind`, `summary` (1 to 300
  characters), `occurred_on` (`YYYY`, `YYYY-MM` or `YYYY-MM-DD`, or null) and
  `source_ids` (at least 1). `account_id` and `observed_at` are removed:
  nothing reads `Signal` today.
- `ResearchBrief` gains `signals`, at most 10, defaulting to empty so stored
  briefs still load. The evidence rule that drops citations of unopened pages
  applies to signals; a signal left with no source becomes an unknown.
- The research step's output instructions ask for signals with the 5 kinds
  in R-20. `PROMPT_VERSION` becomes 4.

### 6. Imported accounts in the GTM store

- New table `accounts`: `id`, `space_id` (not null), `domain`, `import_id`,
  `created_at`, unique on `(space_id, domain)`. Researched accounts still
  come from runs; the list merges the two by domain.
- `libs/gtm/account_import.py` holds the pure parts: `normalize_domain`,
  `is_domain` (R-27) and `parse_account_csv(text)`, which returns the rows to
  add and the skipped rows. The frontend's `normalizeDomain` and this one are
  tested against the same cases.
- API:
  - `POST /gtm/spaces/{space_id}/accounts/import` with `{csv}`, the file's
    text: 413 over 1 MB, 422 for a file-level error with a `code`, otherwise
    `{import_id, added, existing, skipped: [{row, reason, value}]}`. One
    transaction.
  - `DELETE /gtm/imports/{import_id}` removes that import's accounts that no
    run in the Space names: `{removed, kept}`.
  - `GET /gtm/accounts?space_id=` lists imported accounts, all Spaces when
    omitted.
  - `DELETE /gtm/accounts/{id}`: 409 if a run in its Space names its domain.
- The frontend decodes the file as UTF-8 with `fatal: true` before sending,
  for the "isn't UTF-8 text" error.

## API and schema changes

- `libs/contracts`: `playbook`, `research-brief` and `signal` schemas change;
  regenerate with `uv run northgtm-contracts`.
- Brain: the endpoints in section 6, `POST /gtm/search/test`, and `search` on
  `POST /gtm/playbook-runs`.
- Platform server: one more `search` config, `SEARXNG_URL`. No schema change.
- Import boundaries: `libs/gtm` stays free of I/O; the parser and domain rules
  are pure functions. `libs/gtm` reaches CAMEL only through `libs/engine`.

## Options considered

### Browser

- **CDP into Electron's Chromium.** No isolated context (spike above), so
  pages would share the app's cookies. Rejected for R-8.
- **Playwright with its own Chromium.** A separate download of about 150 MB
  per platform. Rejected for R-13.
- **A second Electron process as a headless browser.** Isolates well, but
  doubles memory and adds a process to start and stop. Not needed while the
  main process can host hidden windows.

### Search

- **Bundling SearXNG.** It's a Python web app with its own settings and
  engines; the owner decided users run it (R-1).

### robots.txt

- **`protego`.** RFC 9309-compliant and BSD-licensed, but the rule is to
  prefer no dependency, and the parser is about 150 lines with tests.

## Consequences

- No new dependency.
- The browser needs the desktop app. Backend tests use a fake `/open`
  server; the Electron endpoint gets unit tests with mocked sessions and one
  run in the app in the test stage.
- **Requirement change, approved 2026-12-11:** R-7's 400,000-byte read limit can't be
  enforced on a page that streams without a length. For the browser, the
  limits are the 20-second load time and the character caps; the byte limit
  stays on `fetch_url`.
- **DNS rebinding:** `resolveHost` uses Chromium's resolver and cache, so the
  address checked is normally the one used, but the check and the connection
  are separate steps. Behind the fetch proxy, the proxy resolves again, as
  with `fetch_url`.
- A page's script runs in a sandboxed renderer with no Node access. A
  Chromium flaw in that renderer is outside what NorthGTM can block; Electron
  updates are the fix.
- The robots.txt and rate-limit state is lost when the Brain restarts.
