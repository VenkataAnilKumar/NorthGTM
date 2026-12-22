# ADR 0013: Deleting GTM data

- **Status:** Accepted (2026-12-21)
- **Date:** 2026-12-21
- **Deciders:** project owner
- **Scope:** Brain deletes, deletion log, Delete old records, the Space
  delete path, secure deletion in `gtm.sqlite3`, and the app flow that
  deletes linked Sessions first. Plan:
  [Phase 11](../07-implementation/phases/phase-11.md).

## Context

- `GtmStore._connect` opens a new SQLite connection per call, in WAL mode
  with `foreign_keys=ON` and a 10-second busy timeout. Writes use
  `BEGIN IMMEDIATE`. The campaign tables (from `gtm_campaigns`) and `gtm_deals` (from
  `gtm_deal_exports`) use `ON DELETE CASCADE`; `review_items`,
  `gtm_draft_saves` and `gtm_digest_deals` have plain `REFERENCES`. No other
  table has a foreign key.
- 19 of the 23 tables have a `space_id` column (21 of 25 with this phase's
  `gtm_deletions` and `gtm_retention`); `playbook_runs.account_domain`
  (ADR 0012) names a run's account; `gtm_search_rows`, `gtm_account_names`,
  `accounts` and `gtm_contacts` are keyed by Space and website.
- A run in progress has `state='running'` in `playbook_runs` and a task in
  `GtmService._run_tasks`. A save to a drafts folder holds its item id in
  `DraftsFolderService._saving` under a `threading.Lock`. A HubSpot import in
  progress has `state='running'` in `gtm_hubspot_imports`; a deals load is in
  `DealLoadService._loads`.
- `GtmService` is created on the first `/gtm` request; nothing GTM runs at
  Brain start.
- Removing a mailbox or HubSpot connection returns its `secret_ref`, and the
  app deletes the secret with `deleteSecret` (`spaceSecrets.ts`).
- `deleteSpaceAndSessions` (`spaceDeletion.ts`) stops every Session of the
  Space, then archives and deletes each one (`proxyUpdateSpaceProject`,
  `deleteSessionTaskData`), then deletes the Space on the local server. The
  Brain isn't called.
- SQLite leaves deleted rows' bytes in freed pages and in earlier WAL frames
  until they are reused or checkpointed.

## Decision

### Store

1. **`gtm_deletions`** (`id`, `space_id` null for No Space, `at`,
   `deleted_by`, `kind` (`account`, `run`, `age`), `domain`, `playbook_id`,
   `run_started_at`, `days`, `runs`, `drafts`, `contacts`, `sessions`),
   index `(space_id, at, id)`. No other text.
2. **`gtm_retention`** (`space_id` primary key, `days`, `updated_at`). A row
   means **Delete old records** is on. It is not part of `SpaceSettings`,
   which is the runs' contract in `libs/gtm` and is saved with a revision by
   the settings form.
3. **`gtm_schedule_firings.run_deleted_at`**, set when the run a firing
   started is deleted; its `run_id` and `review_item_id` are cleared.
4. **Deletes are explicit,** per table, in `app/gtm/deletion.py`, in one
   `BEGIN IMMEDIATE` transaction per call, or per batch of 500 for many
   accounts. The tables gain no new foreign
   keys: SQLite can't add them without rebuilding each table.
   - **A run** (D-3, D-6): its `gtm_draft_saves`, `review_items`,
     `gtm_digest_deals`, search rows (`ref` = item id, and claim rows of
     its account rebuilt from the newest remaining run, as ADR 0012 does
     after a move), then the run. `gtm_campaign_run_accounts.run_id` and
     the firing's ids are cleared.
   - **An account** (D-1, D-2): every run of `(space_id, account_domain)`
     as above, then `accounts`, `gtm_account_names`, `gtm_contacts`,
     `gtm_campaign_accounts` and `gtm_campaign_run_accounts` of the Space's
     campaigns, `session_links` (`kind='account'`, `ref` = website) and the
     account's search rows. The number of session links deleted is the log
     line's `sessions`.
   - **A Space** (D-5): every row whose `space_id` is the Space, in every
     table that has the column, found from `sqlite_master` rather than a
     list, plus `gtm_digest_deals` through its runs and the campaign and
     deal tables by cascade.
     A selection of 10,000 accounts is deleted 500 accounts per transaction,
     so other requests wait at most one batch; each batch writes its log
     lines. The blocks below are checked for the whole selection before the
     first batch. A run started on a selected account between batches stops
     the delete at that batch: the answer is 409 with the block's code and
     the counts already deleted, which are in the log.
5. **Secure deletion (D-9):** every connection sets `PRAGMA
secure_delete=ON`, so freed space is zeroed. After a delete commits, the
   same connection runs `PRAGMA wal_checkpoint(TRUNCATE)`, which waits for
   readers through the busy timeout and empties the `-wal` file. At the
   first start with this code, the Brain runs `VACUUM` once, so text freed
   before secure deletion was on is gone too, and records it in `PRAGMA
user_version`.

### Blocks (D-10)

The delete transaction checks, before deleting:

- a run of the target with `state='running'` → 409 `researching`;
- a HubSpot import of the Space with `state='running'` (accounts only) → 409
  `import_running`;
- a review item of the target in `DraftsFolderService._saving` → 409
  `saving`. The delete holds that service's lock from the check to the
  commit, so a save can't start in between.

An account `waiting` in a campaign run loses that place with its other
campaign rows; the campaign queue skips it as it does after **Remove** (C-3).

### Delete old records (D-6)

`app/gtm/deletion.py` deletes, per Space with a `gtm_retention` row, runs
with `created_at` before now minus `days` days that are not `running`, have
no `pending` review item, and whose `campaign_run_id` is null or names a
campaign run not `running` or `paused`, and that have no draft being saved
to a drafts folder. It deletes 500 runs per transaction
and writes one log line per pass with the totals (none when 0). A loop
started from the Brain's startup hook (`main.py`) reaches the store through
the drafts-folder service, so a pass shares its save lock, runs a pass, then sleeps 24 hours. Saving the setting runs a pass
at once (design addition to D-6).

### Endpoints

| Endpoint                                 | Answer                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /gtm/deletions/preview`            | Body: a target, `{"run_id"}` or `{"space_id" or "no_space": true, "domains"}` or `{"space_id", "all_in_space": true, "q", "except_domains"}` (as campaigns take them). `{runs, drafts, contacts, session_ids, blocked}`; `blocked` is null or a 409 code above.                                                                                                                                                   |
| `POST /gtm/deletions`                    | The same body with `deleted_by` (1 to 200 characters). Deletes; `{runs, drafts, contacts, sessions, accounts}`. 409 with a block's code and `deleted`, the counts from batches already deleted, which stay deleted.                                                                                                                                                                                               |
| `GET /gtm/deletions`                     | The log: `space_id` or `no_space=true`, `after`, `limit` 1 to 100. `{entries, next_after}`, newest first.                                                                                                                                                                                                                                                                                                         |
| `GET /gtm/spaces/{id}/retention`         | `{days}`, null when off.                                                                                                                                                                                                                                                                                                                                                                                          |
| `GET /gtm/spaces/{id}/retention/preview` | `?days=` 30 to 3,650: `{runs, drafts}` a pass would delete now.                                                                                                                                                                                                                                                                                                                                                   |
| `PUT /gtm/spaces/{id}/retention`         | `{days}` (null for off). Saves, runs a pass when on, returns `{days, runs, drafts}` deleted.                                                                                                                                                                                                                                                                                                                      |
| `DELETE /gtm/spaces/{id}`                | D-5: starts no new run in the Space; stops its HubSpot import and deals load, cancels its campaign runs and runs, waits for their tasks, its digest firings and its saves to a drafts folder, deletes, and returns `{mailbox, hubspot}` (each `{secret_ref, account_scope_digest}` or null). 503 `busy` when one doesn't stop within 30 seconds; nothing is deleted. Deleting an unknown Space returns both null. |

Review item actions on a deleted item already answer 404; the app shows
"This draft was deleted." for a 404 there.

### The app

- **`src/features/gtm/deletion.ts`** runs a delete: preview; if not
  blocked, delete the linked Sessions; then `POST /gtm/deletions`. If a
  Session fails, the Brain isn't called (D-4).
- **Sessions** are deleted by `deleteSessions(spaceId, projectIds,
identity)`, taken out of `deleteSpaceAndSessions` so both use one path
  (stop, archive, delete task data, remove from the store).
- **`deleteSpaceAndSessions`** calls `DELETE /gtm/spaces/{id}` in the desktop
  app after every Session is stopped and before any is deleted, then
  deletes the returned secrets with `deleteSecret`. The Workspace Bundle
  check runs first even for a Space with no Sessions, since the server's
  refusal would come after the GTM data is gone. A Brain failure stops
  there with the new failure `gtm`, so the Space and its Sessions stay. The
  web build has no Brain GTM API and skips the call.
- **Firings during a Space delete:** the schedule runner keeps its firing
  requests in flight per Space. Space deletion marks the Space, so the
  runner posts no new firing for it, and waits for those requests before
  calling the Brain, so no firing reaches the Brain after its delete.
- Components: the delete dialog, **Account actions**, the selection bar's
  **Delete**, **Activity** and run-page **Delete run**, the two Space
  settings sections, the No Space log in **Usage**, the deleted-draft alert
  in **Review**, and "Its run was deleted." in schedule history.

### Build order

Brain (tables, deletes, blocks, secure deletion and the one-time `VACUUM`,
retention loop, endpoints, tests, timing script), then the app (Session
helper, deletion flow, Space deletion, components, copy in 11 locales).

## Options rejected

- **Marking rows deleted and hiding them:** the text would stay readable
  (D-9).
- **Rebuilding tables with `ON DELETE CASCADE`:** every table would be
  copied at the first start, and the explicit deletes are tested per table
  anyway.
- **`VACUUM` after every delete:** rewrites the whole file each time;
  `secure_delete` and a checkpoint give D-9 for the deleted rows.
- **The Brain deleting Sessions:** it has no local-server identity; the app
  already deletes Sessions for a Space.
- **Deleting the Space's GTM data last,** after the local server: a Brain
  failure would leave GTM data of a Space that no longer exists, which D-5
  rules out.

## Risks

- **Sessions go first.** If a run starts between the preview and the Brain
  delete, the Brain answers 409 after the Sessions are deleted. The dialog
  shows the block; a second delete removes the rest. The same holds for a
  bulk delete stopped between batches.
- **A run's task can outlive its cancel.** `finish_run` writes a result,
  draft and search rows only when its `UPDATE` of a still-`running` run
  changes a row, so a late finish for a deleted run writes nothing.
- **`secure_delete`** zeroes freed pages on every write, not only deletes;
  the timing script reports the cost on the Phase 10 file.
- **A checkpoint that can't finish** within the busy timeout leaves old
  frames in `-wal` until the next checkpoint. It is retried after each
  delete and on the next start; the D-9 test runs it with polling readers.
- **The one-time `VACUUM`** rewrites the file at the first start; the timing
  script measures it on the 20,000-run file from Phase 10.
- **Session data on the local server** is deleted by its existing path;
  PostgreSQL may keep the bytes until its own vacuum. D-9 covers the GTM
  files only.
