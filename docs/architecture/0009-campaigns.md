# ADR 0009: Campaigns

- **Status:** Accepted (2026-12-16)
- **Date:** 2026-12-16
- **Deciders:** project owner
- **Scope:** campaign storage, the Brain's campaign queue, contact matching,
  the API, and the app's Campaigns view, account ticks and Review filter.
  Plan: [Phase 7](../07-implementation/phases/phase-7.md).

## Context

- Runs are stored in `playbook_runs` (GTM store, SQLite). `GtmStore.create_run`
  counts running runs and inserts in one `BEGIN IMMEDIATE` transaction and
  raises `TooManyRunsError` at `NORTHGTM_GTM_MAX_CONCURRENT_RUNS` (default 2).
  `GtmService` launches each run as an asyncio task and drops it from
  `_run_tasks` when it ends. On start, `fail_interrupted` marks runs left
  running as failed.
- Every run request carries `model` and `search` from the app; the stored
  request leaves out the API key and the search keys.
- Accounts in a Space are the `accounts` table (imported) plus the
  `company_domain` of the Space's runs (`GtmStore._run_domains`). The app's
  **Accounts** list reads imported accounts in full and runs only from the
  newest 200.
- HubSpot contacts are in `gtm_contacts` (ADR 0008); the suppression list in
  `gtm_suppressions` (ADR 0007); `northgtm_gtm.mail.is_suppressed` checks an
  address against it.
- `list_review_views` returns the newest 200 items of a status.
- The app polls runs every 3 seconds while one runs and every 15 seconds
  otherwise (`runsPoll.ts`); run notices only cover runs that end after the
  app starts (`GtmRunNotifications.tsx`).

## Decision

### Library: matching and seniority

`libs/gtm/src/northgtm_gtm/campaigns.py`, pure functions with no I/O:

- `parse_title_words(text) -> list[str]`: split on commas, trim, drop empty
  entries, keep order, drop repeats ignoring case.
- `match_contact(contacts, words, suppressed) -> Contact | None`: for each
  word in order, the contacts whose title contains it ignoring case; among
  them, those with an email before those without, then by name ignoring
  case; a contact whose email `is_suppressed` is passed over (C-5).
- `raised_seniority(title, picked) -> Seniority`: the higher of `picked` and
  what whole-word, case-ignoring title words give: VP, SVP, EVP or Vice
  President give at least VP; Chief, CEO, CFO, CTO, COO, CMO, CRO, President
  (when not part of Vice President), Founder or Co-founder give C-level
  (C-15). It never lowers.

### Storage

Four tables in the GTM store, created with the others:

| Table                       | Columns                                                                                                                                                                                                                                                                                                          |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gtm_campaigns`             | `id`, `space_id`, `name`, `name_key` (trimmed, lower case), `created_at`, `updated_at`; unique (`space_id`, `name_key`)                                                                                                                                                                                          |
| `gtm_campaign_accounts`     | `campaign_id`, `domain`, `added_at`; primary key (`campaign_id`, `domain`)                                                                                                                                                                                                                                       |
| `gtm_campaign_runs`         | `id`, `campaign_id`, `space_id`, `playbook_id`, `state` (`running`, `paused`, `finished`, `cancelled`), `paused_by` (`person`, `restart` or null), `persona`, `angle`, `title_words_json`, `seniority`, `scope` (`all`, `without_draft`), `model_platform`, `model_type`, `created_at`, `updated_at`, `ended_at` |
| `gtm_campaign_run_accounts` | `campaign_run_id`, `domain`, `position`, `state` (`waiting`, `started`, `no_match`, `start_failed`, `cancelled`), `contact_json`, `run_id`, `error`; primary key (`campaign_run_id`, `domain`)                                                                                                                   |

- A partial unique index allows one `running` or `paused` run per campaign
  (C-9).
- `playbook_runs` gains `campaign_id` and `campaign_run_id` (null for runs
  started by hand), added like `space_id` was, with an index on each. They
  stay after a campaign is deleted, so Review can say "Campaign deleted"
  (C-13).
- The contact is matched for every account when the campaign run starts and
  stored in `contact_json`, so the counts match the preview. The draft
  checks still run on each draft, so a contact suppressed later fails
  **Recipient not suppressed**.
- An account's shown state comes from its row and its run: `waiting`;
  `started` with the run `running` is Researching; completed with a
  `pending`, `approved` or `rejected` item is In Review, Approved or
  Rejected; a failed run, a failed result or `start_failed` is Failed;
  a cancelled run or `cancelled` row is Cancelled; `no_match` is No matching
  contact. A completed run always has an item: the runner writes one or
  fails the run.
- **Removing** an account from a campaign, from the Space, or undoing its
  import deletes its `waiting` rows in the same transaction (C-3). **Delete
  contacts** turns that account's `waiting` rows into `no_match` and clears their `contact_json`, so no
  deleted contact is used later (Phase 6 H-16).
- **Every account in the Space** is `accounts` plus `_run_domains`; **Select
  all** sends that choice, not a list, and the Brain resolves it (C-2).
- A campaign holds at most 1,000 accounts; an add that would pass it is
  refused whole with the current and resulting counts.

### Queue

`backend/app/gtm/campaigns.py` holds `CampaignStore` (the tables above) and
`CampaignQueue`, owned by `GtmService`.

- **Model in memory only.** `CampaignQueue` keeps, per campaign run, the
  `ModelSettings` and `SearchSettings` from the start or resume request in a
  dict. They are never written; the table keeps only `model_platform` and
  `model_type` for the summary (C-8, C-17).
- **Pump.** `pump()` runs under one `asyncio.Lock`. For each `running`
  campaign run with settings in memory, oldest first, it starts the next
  `waiting` account while all campaign runs together have fewer than
  `max(1, cap - 1)` runs going, so two campaigns don't take the slot left
  for research by hand. `start` and `resume` store the run's state and its
  settings under the same lock, so a pump never sees a running campaign run
  without them. Each start goes through the same
  `_prepare_run` as a run started by hand, with `campaign_id` and
  `campaign_run_id` passed to `create_run`, which still enforces the total
  cap. `TooManyRunsError` stops the pump until a run ends. Any other error
  before the run is stored marks the account `start_failed` with the
  message and goes on (C-10).
- **When it pumps:** after a campaign run starts or resumes, and from the
  done callback of every run task, hand-started or not, so a slot freed by
  either is used.
- **Finishing:** a `running` campaign run with no `waiting` row and no run
  going becomes `finished` with `ended_at`.
- **Pause:** `paused`, `paused_by = person`; runs going finish. **Resume:**
  takes `model` and `search` again, stores them in memory, sets `running`,
  pumps (C-9). **Cancel:** `waiting` rows become `cancelled`, then each run
  going is cancelled with `cancel_run`, then the campaign run is
  `cancelled`.
- **Restart:** at start, after `fail_interrupted`, every `running` campaign
  run becomes `paused` with `paused_by = restart` (C-8). Nothing resumes on
  its own: the key isn't there.
- **Delete campaign:** cancel its run as above, then delete the campaign,
  its accounts and its run rows; `playbook_runs` keep their columns.

### API

New router `backend/app/controller/gtm_campaigns_controller.py` under
`/gtm`:

| Request                                                       | Does                                                                                                                      |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `GET /spaces/{id}/campaigns`                                  | Campaigns, newest first, each with its account count and latest run state, `done` and `total`                             |
| `POST /spaces/{id}/campaigns`                                 | Body `name` and optional `domains` or `all_in_space`; creates and adds in one transaction; `409` name taken or over 1,000 |
| `GET /spaces/{id}/accounts/count`                             | Every account in the Space, for **Select all {{total}}**                                                                  |
| `PATCH /campaigns/{id}`                                       | Rename; `409` name taken                                                                                                  |
| `DELETE /campaigns/{id}`                                      | Cancel its run and delete it                                                                                              |
| `GET /campaigns/{id}`                                         | Campaign, latest run (state, `paused_by`, playbook, model, times) and the eight counts                                    |
| `GET /campaigns/{id}/accounts?after=…&limit=100`              | Rows in added order with state, contact, run id and reason; `total`                                                       |
| `POST /campaigns/{id}/accounts`                               | Body `domains` or `all_in_space`; returns `added`, `already`; `409` over 1,000                                            |
| `DELETE /campaigns/{id}/accounts/{domain}`                    | Remove one                                                                                                                |
| `POST /campaigns/{id}/preview`                                | Body `title_words`, `scope`: `total`, `matched`, `unmatched`, `researched_before`, `slots`                                |
| `POST /campaigns/{id}/runs`                                   | Body playbook, `persona`, `angle`, `title_words`, `seniority`, `scope`, `model`, `search`; `409` if one goes              |
| `POST /campaign-runs/{id}/pause`                              | Pause                                                                                                                     |
| `POST /campaign-runs/{id}/resume`                             | Body `model`, `search`                                                                                                    |
| `POST /campaign-runs/{id}/cancel`                             | Cancel                                                                                                                    |
| `GET /campaign-runs?limit=50`                                 | Latest campaign runs in every Space with their counts, for notices                                                        |
| `GET /campaigns/{id}/review-items?status=…&after=…&limit=100` | That campaign's items of a status, newest first, and `total`                                                              |

- Paging uses a cursor (`after` = the last row's sort key), not an offset,
  so removing an account or deciding a draft doesn't skip a row (design).
- `RunRecord` gains `campaign_id`; `AccountRecord` gains `campaigns`, the
  number of campaigns holding the account, for the **Remove account** text.
- A read-only Space is enforced in the app, as Space settings are: the Brain doesn't know a Space's status (C-14). The model key is accepted only in the
  start and resume bodies and never returned.

### App

- `src/features/gtm/campaigns.ts`: API calls and hooks; polls the open
  campaign at the runs cadence (3 or 15 seconds).
- Components: `CampaignsView.tsx`, `CampaignPage.tsx`,
  `CampaignNameDialog.tsx`, `AddToCampaignDialog.tsx`,
  `CampaignRunDialog.tsx`; ticks and the selection bar in `AccountsView.tsx`;
  the **Campaign** filter in `ReviewView.tsx`; the sidebar item in
  `GtmSidebar.tsx`; `campaign` in the address in `src/pages/Gtm.tsx`.
- `GtmRunNotifications.tsx` skips runs with a `campaign_id` and gives the
  campaign notices from `GET /campaign-runs`; `RunStateAnnouncer` skips them
  on **Accounts**.
- Start and **Resume** send the model from `resolveModelSettings` and the
  search settings, as **Research account** does.

### Build order

Library functions and their tests, then the Brain (store, queue, API, tests
with the scripted model in `tests/e2e_scripted` and a cap of 2), then the
app. No new dependency; no contract change (campaign models are the Brain's
API, like HubSpot's).

## Options rejected

- **Queue in the app.** Stops when the window closes or the app restarts,
  and every client would need its own queue.
- **Storing the model key** so the queue resumes alone: owner decision.
- **Matching each contact when its account starts.** The counts could
  differ from the preview, and a contact deleted meanwhile would need the
  same handling anyway.
- **A job-queue library.** A dependency for what one lock and the existing
  run tasks do.
- **Offset paging.** Removing an account or deciding a draft while paging
  skips one.

## Risks

- **Time.** A campaign uses 1 slot with the default cap of 2. With a local
  model, where one run can take up to 30 minutes, 100 accounts can take up to about two days. The start dialog shows the slot count; the guides will say
  this.
- **Cost.** 1,000 runs on a cloud model cost what 1,000 runs started by hand
  cost; the dialog says so (C-17).
- The exit criterion with a local model on a real machine is the owner's to
  run.
