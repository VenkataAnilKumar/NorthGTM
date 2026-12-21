# ADR 0012: Long lists

- **Status:** Accepted (2026-12-20)
- **Date:** 2026-12-20
- **Deciders:** project owner
- **Scope:** Brain store columns and tables, paged and counted list
  endpoints, global search in the Brain, and the app hooks that read them.
  Plan: [Phase 10](../07-implementation/phases/phase-10.md).

## Context

- `playbook_runs` keeps a run's request as JSON (`request_json`). The
  account's website is `inputs.company_domain` inside it. Phase 7's
  `GtmStore._run_domains` reads it with `json_extract` and normalises each
  value in Python to count a Space's accounts.
- `GET /gtm/playbook-runs` returns the newest `limit` runs (at most 500), and
  `GET /gtm/review-items` the newest 200 items of a status, with no cursor.
  The app builds **Accounts**, **No Space**, the account page, **Home**'s
  counts and global search from those lists (`runsPoll.ts`, `accounts.ts`,
  `searchItems.ts`).
- Campaign pages already page with a `(created_at, id)` cursor and a total
  (`CampaignStore.review_page`, `ReviewPage`), and refresh by reading again
  from the newest up to as many items as are loaded (C-12).
- `accounts` has `(space_id, domain)` unique. A HubSpot import adds only
  domains the Space has neither imported nor researched
  (`HubSpotStore.add_accounts`), and keeps no company name.
- `review_items.item_json` holds the draft; claims are in the run's
  `result_json`. Neither is searchable without parsing JSON per row.

## Decision

### Store

1. **`playbook_runs.account_domain TEXT`**, the normalised
   `inputs.company_domain` (`normalize_domain`), null for runs without one
   (battlecards, launch kits, digests). Set on insert. When the column is
   added, every existing row is filled in, in Python with the same
   `normalize_domain`, in the transaction that adds the column and the
   search table, so a start stopped part way leaves the file as it was. Index
   `playbook_runs_account(space_id, account_domain, created_at, id)`: with
   `id`, the index also gives "newest run of an account" its order, so
   SQLite doesn't walk the Space's runs by date instead.
   `_run_domains` reads the column instead of the JSON.
2. **`gtm_account_names(space_id, domain, name, updated_at)`**, primary key
   `(space_id, domain)`. A HubSpot import upserts the name of every company
   with a usable domain, whether or not `add_accounts` adds the domain, so
   researched accounts get names too (L-13). Undoing an import or removing
   an account leaves names; they are only shown next to an account that
   exists.
3. **`gtm_search_rows(id, space_id, kind, ref, domain, text, title, at)`**: one row
   per account (`kind='account'`, text = domain and name), per claim of each
   account's newest brief in a scope (`kind='claim'`, `ref` = run id and
   claim id), and per draft (`kind='draft'`, `ref` = item id, text = subject
   and body). `text` is stored case-folded (`str.casefold`), and queries are
   case-folded the same way, so case is ignored for any script, not only
   ASCII. `title` is what search shows: the company name, the claim, or
   the draft's subject (else its first line). `space_id` null is No Space.
   Indexes `(space_id, kind, at)`, `(domain, kind)` and `(ref)`.
   It is written by the store in the same transaction as the change it
   follows:
   - a run's result is stored: its account's claim rows in that scope are
     rebuilt from the newest run with a brief;
   - a review item is added or edited: its draft row is replaced;
   - runs are moved into a Space: their draft rows move, and claim rows of
     each moved account are rebuilt in both scopes;
   - an account is imported, named or removed, or an import undone: its
     account row is replaced or deleted.
     When the table is created, it is filled from every run and item.
4. **Indexes for paging:** `playbook_runs(space_id, created_at, id)` and
   `review_items(space_id, status, created_at, id)`.

### Endpoints (all new or additive; nothing removed)

| Endpoint                                         | Answer                                                                                                                                                                                                                   |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /gtm/account-rows`                          | `{rows, total, next_after}`. Scope `space_id`, `no_space=true`, or neither for every Space's researched accounts; `q`; `after`; `limit` 1 to 1,000 (100 by default).                                                     |
| `GET /gtm/playbook-runs/page`                    | `{runs, total, next_after}`. Scope; `playbook_id`; `account_domain`; `after`; `limit` 1 to 100.                                                                                                                          |
| `GET /gtm/review-items/page`                     | `ReviewPage` (`{items, total, next_after}`, as campaigns). Scope; `status`; `after`; `limit` 1 to 1,000.                                                                                                                 |
| `GET /gtm/review-items` (existing)               | Gains repeated `run_id` (at most 100): only those runs' items. Unchanged without it.                                                                                                                                     |
| `GET /gtm/spaces/{id}/accounts/count` (existing) | Gains `q`.                                                                                                                                                                                                               |
| `GET /gtm/accounts` (existing)                   | Gains `domain`: only that account's imports, for the account page.                                                                                                                                                       |
| `POST /gtm/campaigns/{id}/accounts` (existing)   | With `all_in_space`, gains `q` (only the matches are added) and `except_domains` (accounts unticked after **Select all**, left out).                                                                                     |
| `POST /gtm/spaces/{id}/runs/move` (existing)     | Body takes `run_ids` (as now), or `domains`, or `all: true` (every No Space run with an account, as the group lists); the Brain finds them, through a temporary table rather than one parameter per run.                 |
| `GET /gtm/search`                                | `{accounts, claims, drafts}`, each at most `limit` (1 to 50). Scope `space_id`, or none for every Space, where an account is listed once, from its newest scope; `q` up to 200 characters, empty for the newest of each. |

An **account row** is `{domain, name, at, run_count, latest, imported}`:
`latest` is a run summary (`id`, `state`, `playbook_id`, `campaign_id`,
`created_at`, `error`, and the brief's `signals`, `sources`, `claims` and
`unknowns` counts) or null; `imported` is the existing `AccountRecord` or
null. A row's `at` is its latest run's `created_at`, or the import's for an
account never researched. Rows are ordered by `at` then `domain`, newest
first; `next_after` is `"{at}|{domain}"`. The query groups the scope's runs
by `account_domain` (max `created_at`, count), unions imported domains
without runs, and joins the page's latest runs and names. With `q`, only
domains whose `account` search row contains the case-folded `q` are kept
(`LIKE '%q%' ESCAPE '\'`, with `%`, `_` and `\` escaped).

Paging pages use the `(created_at, id)` or `(at, domain)` cursor, so a row
added between two requests doesn't repeat a row. A refresh reads from the
newest again with `limit` = rows loaded (at most 1,000), as campaigns do; the
app keeps the newer answer per key. An account that moves to the top
between requests is shown once, at the top.

Search orders accounts whose domain or name starts with `q` first, then the
rest; claims and drafts newest first.

### The app

- **`useAccountRows(scope, query)`** replaces `listAccountRows` for
  **Accounts** and **No Space**: pages from `/gtm/account-rows`, refreshed on
  the runs poll's cadence (3 s while a loaded row's run researches, 15 s
  otherwise) with `limit` = rows loaded. The 250 ms search delay lives here.
- **`useReviewPage(status, spaceId)`** replaces `useReviewItems` for
  **Review**, the sidebar count and **Home**, which shows the first 5 of the
  pending page and its `total`. `useReviewItems` is then unused and is
  removed.
- **The account page** reads `/gtm/playbook-runs/page?account_domain=` and
  the decisions of the runs shown through `run_id`.
- **Playbooks** reads `/gtm/playbook-runs/page?playbook_id=`.
- **`useGtmRuns`** stays for the run notifier, **Home**'s **Researching**
  and GTM setup: the newest 200 runs are enough for them (L-12).
- **Global search:** `GlobalSearchSourceProps` gains `query`, and a source
  may set `searchesItself`, so the dialog shows its rows without filtering
  them again. The GTM source asks `/gtm/search` 250 ms after the last key
  and maps rows as `searchItems.ts` does today.

### Build order

Brain (columns, tables, backfill, endpoints, tests, timing script), then the
app (hooks, views, global search, copy in 11 locales).

## Options rejected

- **Full-text search (SQLite FTS5).** Ranks by words, not the substring
  match the design asks for, and isn't present in every Python build of
  SQLite. `LIKE` over `gtm_search_rows` stays within L-11 (measured in the
  test stage).
- **Searching the JSON directly** with `json_extract` or `json_each`: every
  keystroke would parse every run's result.
- **Offset paging** (`LIMIT … OFFSET`): repeats or skips rows when one is
  added between pages.
- **Names on `accounts`:** researched accounts have no `accounts` row, and
  HubSpot import doesn't add them one (Phase 6).

## Risks

- **The backfill runs once, at the first start with this code,** over every
  run and item; if that start is stopped, the next one runs it again. A timing script measures it for 20,000 runs and 20,000
  items; the start-up waits for it.
- **A search row can drift from its source** if a write path is missed. Each
  write path in Decision 3 has a test that searches for the new text.
- **Refreshing 1,000 loaded rows** every 3 seconds while a run researches
  costs one query and a 1,000-row answer; past 1,000 loaded rows only the
  first 1,000 are refreshed.
