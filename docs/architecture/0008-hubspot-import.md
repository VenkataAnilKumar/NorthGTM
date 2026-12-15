# ADR 0008: Import accounts and contacts from HubSpot

- **Status:** Accepted (2026-12-15)
- **Date:** 2026-12-15
- **Deciders:** project owner
- **Scope:** the Space's HubSpot connection and its key, the import job,
  stored contacts, and the contact picker. Plan:
  [Phase 6](../07-implementation/phases/phase-6.md).

## Context

- Imported accounts live in the GTM store's `accounts` table (one row per
  domain in a Space, with `import_id`). `GtmStore.import_accounts`,
  `undo_import` and `remove_account` exist from Phase 3; `undo_import` keeps
  any account a run in its Space names.
- The desktop secret store holds the mailbox password (ADR 0007). The app
  stores a value with `workspaceSecretPut` under a `revision_id` and
  `slot_id` (`src/features/gtm/mailbox.ts`); the Brain resolves it through the
  loopback broker with the full binding (`backend/app/gtm/drafts_folder.py`).
- Research fetches use `httpx` (already a dependency) and the opt-in research
  proxy, `NORTHGTM_GTM_FETCH_PROXY` (`backend/app/gtm/fetch_tool.py`).
- Runs execute as asyncio tasks in `GtmService`; on start the store marks
  runs left running as "interrupted by a Brain restart".
- HubSpot's CRM API, as documented on 2026-12-15: a service key or a legacy
  private app token is sent as `Authorization: Bearer`. Companies are listed
  100 a page with an `after` cursor; associations are read in batches of up to
  1,000 companies; contacts are read in batches of up to 100. Private apps and
  service keys may send 100 requests per 10 seconds on Free and Starter
  accounts; a `429` carries `Retry-After`.

## Decision

### Key

- The app stores the key exactly as the mailbox password, under
  `revision_id` `gtm-hubspot` and `slot_id` `service-key`. The two helpers in
  `mailbox.ts` (`storePassword`, `deletePassword`) move to
  `src/features/gtm/spaceSecrets.ts` and take the revision and slot, so both
  features share one path. The Brain's resolver in `drafts_folder.py` moves to
  `backend/app/gtm/space_secrets.py` the same way.
- The key is read for each test or import and held only in that call's
  memory. It is never in the GTM database, a log, an error or an API reply.

### HubSpot client

`backend/app/gtm/hubspot.py`, on `httpx`:

- Base URL `https://api.hubapi.com`, certificates verified, 20-second timeout
  per request, the research proxy when set.
- An allowlist of the only requests it can make; any other method or path
  raises before sending, and a test checks the module has no other:

  | Request                                                                | For                                                                                                                                                      |
  | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `GET /crm/v3/objects/companies?limit=…&properties=name,domain&after=…` | Test (limit 1) and company pages (100)                                                                                                                   |
  | `GET /crm/v3/objects/contacts?limit=1`                                 | Test of the contacts scope                                                                                                                               |
  | `POST /crm/v4/associations/companies/contacts/batch/read`              | Contact ids of up to 1,000 companies; only each company's first page of results is read, and a company whose result has a next page counts in `over_100` |
  | `POST /crm/v3/objects/contacts/batch/read`                             | Up to 100 contacts: `firstname`, `lastname`, `jobtitle`, `email`                                                                                         |

  The two `POST` requests are HubSpot's batch reads; they change nothing.

- One limiter for the whole Brain allows at most 10 HubSpot requests in any
  1-second window (so at most 100 in 10 seconds), across every import and
  test: two Spaces may use the same HubSpot key, and HubSpot counts the
  limit per key. A `429` waits `Retry-After` (at most 60 seconds) and
  retries; 3 in a row stop the import with `rate_limited`.
- A `5xx` answer or a network error is retried twice, 2 seconds apart;
  then the import stops as `failed` with the status or error, and keeps what
  it stored. Timeouts count as network errors.
- `401` maps to `bad_key`; `403` maps to `missing_scope` with the scope of the
  endpoint that refused (`crm.objects.companies.read` for companies,
  `crm.objects.contacts.read` for contacts and associations).
- A full import of 10,000 companies is about 100 company pages, 10
  association batches and up to 500 contact batches: about 610 requests,
  just over a minute at the limit.

### Storage

New tables in the GTM SQLite store:

- `gtm_hubspot_connections`: `space_id` (key), `secret_ref`,
  `account_scope_digest`, `updated_at`.
- `gtm_hubspot_imports`: `id`, `space_id`, `started_by`, `started_at`,
  `ended_at`, `state`, `companies_read`, `added`, `existing`, `contacts`,
  `skipped_json`, `over_100`, `reason`. `state` is one of `running`, `finished`,
  `company_limit`, `contact_limit`, `rate_limited`, `cancelled`,
  `key_rejected`, `failed`, `interrupted`. A partial unique index on
  `space_id WHERE state='running'` allows one running import per Space.
- `gtm_contacts`: `id`, `space_id`, `domain`, `hubspot_id`, `name`,
  `title`, `email`, `import_id`, `imported_at`, indexed on `space_id` and
  `domain`.
- `accounts` gets `source TEXT NOT NULL DEFAULT 'csv'` (`csv` or
  `hubspot`), added with `ALTER TABLE` when missing, so stored rows load.

Rules, each in one `BEGIN IMMEDIATE` transaction:

- Accounts are added per company page with the Phase 3 domain rule, under the
  import's id, `source='hubspot'`; a domain already in the Space counts as
  existing.
- Contacts are written per association batch. The first time this import
  writes a domain, its contacts from earlier imports are deleted
  (`import_id` other than this one); later batches for the same domain only
  add, so two companies sharing a domain in different batches keep both
  sets (H-9). At most 100 per company (H-6). An import that stops early
  leaves domains it never reached as they were.
- `remove_account`, `undo_import` and a new `delete_contacts` (by Space and
  domain) delete the domain's contacts with the account.
- On Brain start, imports left `running` become `interrupted`.
- While an import runs in a Space, `delete_contacts` for that Space is
  refused with `409 import_running`, so the import can't write back contacts
  the person just deleted. **Remove account** stays allowed; a removed domain
  the import reaches later is added again and counted as added.
- **Remove connection** while an import runs sets its cancel flag first; the
  import ends as `cancelled` at its next request, and the key is deleted only
  after the connection row is gone.

### Import job

`backend/app/gtm/hubspot_import.py`: `start_import(space_id, started_by)`
inserts the running row (the unique index refuses a second) and launches an
asyncio task that runs the blocking client in a thread. The thread checks a
cancel flag before each request and writes progress (`companies_read`) to the
row after each page. A finished, limited, cancelled or failed import records
its state and counts; what was stored stays.

### API

| Request                                        | Does                                                         |
| ---------------------------------------------- | ------------------------------------------------------------ |
| `GET /gtm/spaces/{id}/hubspot`                 | Connection (no key), key state, last import (running or not) |
| `PUT /gtm/spaces/{id}/hubspot`                 | Body `secret_ref`, `account_scope_digest`: test, then save   |
| `DELETE /gtm/spaces/{id}/hubspot`              | Delete the connection; returns it so the app deletes the key |
| `POST /gtm/spaces/{id}/hubspot/imports`        | Start an import; `409` if one runs                           |
| `GET /gtm/hubspot/imports/{import_id}`         | State, counts, skipped companies                             |
| `POST /gtm/hubspot/imports/{import_id}/cancel` | Ask the import to stop                                       |
| `GET /gtm/spaces/{id}/contacts?domain=…`       | Stored contacts of one account                               |
| `DELETE /gtm/spaces/{id}/contacts?domain=…`    | Delete them                                                  |

The key state comes from the broker's verify call without reading the key,
as the mailbox's does: `available`, `missing`, `needs_rebind` or `unknown`.
For `PUT`, the app stores the new key first and sends its reference; if the
test fails the app deletes it, and on success it deletes the replaced key
returned in the reply, so a failed change keeps the old key (design).

**Undo import** reuses `DELETE /gtm/imports/{import_id}`, which now also
deletes the contacts of accounts it removes. Account list rows get `source`.

### App

- `GtmHubSpotSettings.tsx` (after the mailbox), `HubSpotImportDialog.tsx`,
  a `ContactsCard` on the account page, and the **Contact** `Select` in
  `ResearchAccountDialog.tsx`, fed from the contacts endpoint.
- The dialog polls the import every 2 seconds while it runs. When it is
  closed, `AccountsView` takes the running import from
  `GET /gtm/spaces/{id}/hubspot`, polls it the same way and announces the
  end; on reopening, the dialog takes it from there too.
- Contact details reach a run only as the contact fields the person submits,
  which research already withholds (Phase 3 R-5).

### Build order

Libraries are unchanged. Brain (client, store, job, API, with an
`httpx.MockTransport` fake of HubSpot for tests), then the app.

## Options rejected

- **OAuth.** Needs a registered public app and a client secret that a
  local-first app can't keep (owner decision).
- **One association request per company.** About 10,000 requests, 17
  minutes at the limit.
- **HubSpot's search API** to filter companies: a separate 5-requests-a-second
  limit, and filtering isn't in scope.
- **Running the import in the app's renderer.** It would stop when the window
  closes and would need the key in the renderer.
- **A fake HubSpot server as a separate process.** `httpx.MockTransport`
  covers the same paths with no new tool.

## Risks

- HubSpot versions its APIs; the `v3`/`v4` paths above are documented today
  but HubSpot also lists dated paths. A changed path fails the test with the
  status, and the client is the one place to update.
- The live check against a real HubSpot account is the owner's to run; until
  then the request shapes are checked only against HubSpot's documentation.
- Stored contacts are personal data on this computer. They are removable per
  account, and the compliance guide says so; there is no automatic expiry.

## Review (2026-12-15)

Fixed before approval: contacts of two companies sharing a domain in
different batches would have deleted each other's; the rate limiter was per
import, so two Spaces with one key could exceed HubSpot's limit; association
results with more than one page were unspecified; how a failed key change
keeps the old key; where the key state and a running import are read from;
column lists rewritten so they render.

Second pass: `5xx` answers and network errors, deleting contacts while an
import runs, and removing the connection while an import runs.
