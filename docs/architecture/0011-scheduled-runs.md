# ADR 0011: Scheduled runs

- **Status:** Accepted (2026-12-18)
- **Date:** 2026-12-18
- **Deciders:** project owner
- **Scope:** GTM schedules on the local server's triggers, the Brain's
  schedule firings, the app's firing handler, and the schedule UI. Plan:
  [Phase 9](../07-implementation/phases/phase-9.md).

## Context

- The local server keeps schedules as `trigger` rows
  (`server/app/model/trigger/trigger.py`) with a cron expression and a
  `ScheduleTriggerConfig` (`timezone`, `date`, `expirationDate`,
  `max_failure_count`). `project_id` is required (`NOT NULL` since the
  `feat_trigger` migration) and names the Session a firing runs in.
- Celery beat runs `poll_trigger_schedules` every minute. `fetch_due_schedules`
  returns every active schedule whose `next_run_at` has passed, however long
  ago; `dispatch_trigger` creates a `pending` `trigger_execution`, moves
  `next_run_at` on from now and publishes `execution_created` through Redis
  to the app's WebSocket.
- The app acknowledges at once (`useExecutionSubscription.ts`), which makes
  the execution `running`, and queues the event in `triggerStore`;
  `useTriggerTaskExecutor` runs the task prompt in the Session and later
  reports the outcome with `PUT /executions/{id}`. A terminal status can't
  be changed afterwards (`update_execution`).
- `check_execution_timeouts` marks a `pending` execution `missed` after 60
  seconds. A `running` one is only logged after 600 seconds.
- `update_execution_status` counts `failed` and `missed` toward
  `consecutive_failures`, resets the count on `completed`, and leaves it on
  `cancelled`. `_check_auto_disable` turns a trigger off at
  `max_failure_count`. `activate` doesn't reset the count. At most 25
  triggers per person are active (`MAX_ACTIVE_PER_USER`), and 5 per Session.
- The Brain starts a campaign run with `CampaignQueue.start` (settings,
  model, search) and refuses a second run of a running or paused campaign;
  after a restart, running campaign runs are paused (`paused_by='restart'`).
  A HubSpot deals load is a job in Brain memory
  (`DealLoadService.start`, one per Space). A digest run is a playbook run
  (`pipeline-digest`, input `export`). The model key reaches the Brain with
  each start and is held in memory only.
- `src/components` may not import `src/features`
  (`scripts/check-import-boundaries.mjs`). `GtmRunNotifications` is mounted
  with the main shell, so it runs whichever page is open.

## Decision

### Where a GTM schedule lives

A GTM schedule is a `trigger` row of type `schedule` with `space_id` set,
`project_id` empty and `config.gtm` holding what to run. The server keeps
timing, on and off, the failure count and the history (its
`trigger_execution` rows), as for Session schedules; the Brain keeps no copy
of the schedule.

- **Migration:** `trigger.project_id` becomes nullable. `TriggerIn` takes an
  optional `project_id`; create refuses a trigger with neither a
  `project_id` nor `config.gtm`, and one with both. No placeholder Session is
  made for a GTM schedule, and the 5-per-Session limit doesn't apply; the
  25-per-person limit does.
- **`ScheduleTriggerConfig.gtm`** (optional, validated):

  | Field         | Campaign run                                                                                      | HubSpot digest   |
  | ------------- | ------------------------------------------------------------------------------------------------- | ---------------- |
  | `kind`        | `campaign_run`                                                                                    | `hubspot_digest` |
  | `campaign_id` | the campaign                                                                                      | —                |
  | `run`         | `playbook_id`, `persona`, `angle`, `title_words`, `seniority`, `scope` (`all` or `without_draft`) | —                |

  `max_failure_count` is set to 3 for a GTM schedule, whatever is sent.

- **Late and missed (S-5).** For a GTM schedule only, the poll compares
  `next_run_at` with now. More than 300 seconds late, it records each
  scheduled time from `next_run_at` up to now as a `missed` execution (at
  most 20, the history the app shows) with `input_data.scheduled_at` set to
  that time, publishes nothing, and moves `next_run_at` on from now. Session
  schedules keep today's behaviour. A one-time GTM
  schedule missed this way is done, as one that fired is.
- **Read-only Space (S-15).** Create, update, activate, deactivate and
  delete refuse a GTM schedule in a Space whose `source_type` is `legacy`
  (the Spaces the app shows read-only, `isLegacySpace`) with 403.
- **Counting (S-11).** For a GTM schedule, `missed` and `cancelled` don't
  change `consecutive_failures`; `failed` adds one; `completed` resets it.
  `activate` resets the count and `auto_disabled_at` for a GTM schedule.
- **The event.** `execution_created` carries `gtm` (the config's `gtm`) and
  `trigger_name`, so the app can route it without a lookup. For a GTM
  schedule, `input_data.scheduled_at` is the scheduled time, not the
  dispatch time, so the history shows when it was meant to run.

### Outcomes on the server

| Outcome (S-7) | `trigger_execution.status` | `output_data.gtm`                                                           |
| ------------- | -------------------------- | --------------------------------------------------------------------------- |
| Started       | `completed`                | `outcome`, `campaign_run_id` and `queued`, or `run_id` and `review_item_id` |
| Failed        | `failed`                   | `outcome`, `reason` (code), `params`                                        |
| Skipped       | `cancelled`                | `outcome`, `reason`, `params`                                               |
| Interrupted   | `cancelled`                | `outcome`                                                                   |
| Missed        | `missed`                   | none                                                                        |

`cancelled` is used for skipped and interrupted because it already leaves the
failure count alone; `output_data.gtm.outcome` tells them apart. Reasons are
codes with parameters, not text, so the app shows them in the person's
language.

### The Brain: schedule firings

A new table `gtm_schedule_firings`: `execution_id` (key), `trigger_id`,
`schedule_name`, `space_id`, `kind`, `state` (`running`, `started`,
`failed`, `skipped`, `interrupted`), `reason`, `params_json`,
`campaign_run_id`, `run_id`, `review_item_id`, `created_at`, `ended_at`,
`reported_at`.

- `POST /gtm/spaces/{space_id}/schedule-firings` with `execution_id`,
  `trigger_id`, `schedule_name`, the `gtm` spec, and the model settings and
  search settings a run start takes, or `model: null`. A second call with
  the same `execution_id` returns the existing firing.
- **No model:** `failed`, `no_model`.
- **Campaign run:** the campaign is gone or empty → `failed`,
  `campaign_empty`; a run of it is running or paused → `skipped`,
  `campaign_running` or `campaign_paused` with the campaign's name; scope
  **Only accounts without a draft** and every account already has one →
  `skipped`, `no_new_accounts`; no account in scope has a matching contact
  → `failed`, `no_match`. Otherwise `CampaignQueue.start` with the
  stored settings, and the firing is `started` with the campaign run and the
  number queued. The checks and the start race with a person starting a run
  by hand: `CampaignRunActiveError` from the start is `skipped`,
  `campaign_running`, and `NoMatchingContactError` is `failed`, `no_match`.
- **HubSpot digest:** no key → `failed`, `hubspot_not_connected`; a load in
  progress, or `LoadRunningError` from the start → `skipped`,
  `load_running`. Otherwise `DealLoadService.start`;
  the firing stays `running` while a Brain task waits for the load. A
  refused or failed load → `failed` with the load's code (`missing_scope`, `too_many_deals`, `mixed_currency`, `bad_key`, `rate_limited`, or `load_failed` for any other failure). A finished load starts a
  `pipeline-digest` run on the new export. When the run cap is reached
  (`TooManyRunsError`), the task waits for a slot, checking every 5 seconds;
  campaigns leave one slot free (ADR 0009), so only runs started by hand
  hold it. the firing is `started` with the
  run and its review item when the run completes, or `failed`,
  `digest_failed` with the run's error when it fails or times out. A
  person cancelling the digest run makes it `started` without a review item.
- The model key is held in memory by the waiting task only, as for
  campaigns.
- **Restart:** at start-up, firings still `running` become `interrupted`.
- `GET /gtm/schedule-firings?unreported=true` lists firings that have ended
  and aren't reported; `POST /gtm/schedule-firings/{execution_id}/reported`
  marks one reported.
- Runs record who started them: `gtm_campaign_runs` and `playbook_runs`
  gain a nullable `schedule_name`, returned in `CampaignRun` and
  `RunRecord`, for "Started by the schedule …".

### The app

- **Routing.** `useExecutionSubscription` acknowledges every event as
  today. An event with `gtm` is queued in `triggerStore` as a separate GTM
  event, which `useTriggerTaskExecutor` ignores. It is released to the
  runner only when the server's `ack_confirmed` for it arrives: an execution
  the server already marked missed is never run.
- **Types.** `TriggerOut.project_id` and the app's `Trigger.project_id`
  allow `null`; Session code that reads it (`triggerExecutionRequests.ts`,
  `TriggerDialog.tsx`) is reached only for Session schedules.
- **`GtmScheduleRunner`** (`src/features/gtm`), mounted next to
  `GtmRunNotifications`, takes each GTM event, reads the model selected now
  (as the run dialogs do), and posts the firing to the Brain. Every 5
  seconds while any firing is running, and once at start-up, it reads
  unreported firings, sends each outcome with `PUT /executions/{id}`, marks
  it reported, and for a failure shows the notice (S-14), reading the
  trigger back to see whether it turned off. A report the server doesn't
  accept stays unreported and is sent again on the next read, except a 404:
  the schedule was deleted, so the firing is marked reported. GTM events
  wait in `triggerStore` until the runner is mounted, so an event that
  arrives on a page outside the main shell isn't lost.
- **At start-up** it also finds GTM executions the server still has as
  `running` with no firing in the Brain (NorthGTM closed between the
  acknowledgement and the Brain's answer) and reports them interrupted. An
  execution it can't read yet is read again every 5 seconds.
- **A firing it can't post** (the Brain refused it or didn't answer) is read
  again 5 seconds later: if the Brain has no firing, it is reported
  `failed`, `not_started`, with the error, and gives the failure notice.
- **Schedules** are made, edited, paused, resumed and deleted through the
  existing trigger API (`triggerApi.ts`). History reads
  `GET /executions?trigger_id=…&size=20`.
- **Deleting a campaign** deletes its schedules on the server first; if that
  fails, the campaign isn't deleted and the error is shown.
- **The automations list** reads `config.gtm` for the label, the failure
  wording and read-only menus, and opens `/gtm?view=campaigns&campaign=…` or
  `/gtm?view=deals`, with `&schedule=<id>` to open the edit dialog.
- `SchedulePicker` gains a prop that hides its failure-count field.

### Build order

Server (migration, config, poll, counting, event), Brain (table, firings,
run columns, API), app (routing, runner, schedule UI, list changes).

## Options rejected

- **A placeholder Session per GTM schedule.** It would satisfy the
  `project_id` column, but adds Sessions nobody opens and the 5-per-Session
  limit.
- **Keeping schedules in the Brain.** The server already fires on time,
  counts failures and keeps history; a second scheduler would duplicate it
  and run only while the Brain does.
- **New execution statuses `skipped` and `interrupted`.** Every Session
  history view would need them; `cancelled` with `output_data.gtm.outcome`
  has the same counting behaviour.
- **The app orchestrating load then digest.** A firing would stop whenever
  the page or app reloaded mid-step; the Brain task survives reloads and is
  testable in Brain tests.

## Risks

- **The model key lives in Brain memory** for a digest firing's few minutes,
  as for a campaign run; it is never stored.
- **The same event twice.** The server sends each event to every WebSocket
  the person has open (`handle_pubsub_message`). Firings are keyed by
  `execution_id`, so a second post returns the first firing.
- **Clock changes:** times are computed by the server in the schedule's time
  zone, as for Session schedules.

## Differences found while building (2026-12-18)

- The campaign queue is `CampaignQueue.start`; the load codes are the
  existing `LoadCode` values (`too_many_deals`, `mixed_currency`, `bad_key`,
  `rate_limited`), with `load_failed` for anything else.
- The firings are a separate instance (`get_schedule_firings`), not part of
  `GtmService`: the service may not import the HubSpot code (the Brain's
  import layers).
- A person cancelling the scheduled HubSpot load ends the firing `started`
  with no run, as cancelling the digest run does.
- `execution_created` has no `space_id`; the runner reads the trigger.
- At the 25-automations limit the server saves a new trigger switched off
  instead of refusing it (`_determine_initial_status`); the app deletes it
  and shows the limit message.
- Activating a GTM schedule also moves `next_run_at` to the next time from
  now, so the time it was off isn't recorded as missed.
- `trigger_to_out` now returns `consecutive_failures` and
  `auto_disabled_at`, which it never filled before.
