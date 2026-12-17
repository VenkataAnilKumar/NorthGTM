# ADR 0010: Pipeline digest and Analyst role

- **Status:** Accepted (2026-12-17)
- **Date:** 2026-12-17
- **Deciders:** project owner
- **Scope:** deal exports (CSV and HubSpot), their storage, the figures and
  **Figures traced**, the **Pipeline digest** playbook and its runner, the
  API, the app's **Deals** view and digest views, and the Analyst preset.
  Plan: [Phase 8](../07-implementation/phases/phase-8.md).

## Context

- The runner (`northgtm_gtm/runner.py`) runs a research step and then one
  writing step (`writing_kind`); a playbook of any other shape is refused
  with `PlaybookConfigError`. `PlaybookRun` holds one output field per kind,
  and `OutputEdit` (ADR 0006) holds a person's edit of exactly one of them.
  `check_output` and `recheck_output` check the current output.
- `InputType` is `text`, `number`, `choice` or `list`; `OutputKind` has no
  digest. Playbook YAML is validated by `northgtm_gtm.playbooks.Playbook`.
- Runs are stored in `playbook_runs` (`request_json`, `result_json`) and
  review items in `review_items`. `GtmService._prepare_run` validates and
  records a run; the run task calls `run_playbook` with the engine's
  `AgentRunner`. The run cap is `NORTHGTM_GTM_MAX_CONCURRENT_RUNS`
  (default 2); campaign runs use at most `max(1, cap - 1)` (ADR 0009).
- `HubSpotClient` (`backend/app/gtm/hubspot.py`) allows only listed
  `(method, path)` pairs, maps each path to a scope, turns a 403 into
  `HubSpotError(MISSING_SCOPE, scope=…)`, pages 100 at a time and shares one
  10-per-second limiter. The key is read from the Space's secret (ADR 0008)
  and never stored in the GTM database.
- The account CSV import (`account_import.py`) reads one column; it has no
  multi-column reader.
- The run page shows "Researching this account." while a run goes
  (`RunActivity.tsx`); it names no agent.
- The Brain's terminal toolkit is built with `safe_mode=True` and the
  Session's `file_save_path` folder when a custom worker lists
  `terminal_toolkit` (`backend/app/agent/tools.py`). The **Add agent** picker
  doesn't list it.
- HubSpot's developer guides state that a deal stage's `probability` is
  `1.0` for Closed Won and `0.0` for Closed Lost, and name the deal
  properties `dealname`, `dealstage` and `pipeline`; `amount` and `closedate`
  appear in their examples. The pages read on 2026-12-17 didn't show the
  scopes for `/crm/v3/objects/deals` or `/crm/v3/pipelines/deals`, nor
  `deal_currency_code`.

## Decision

### Library: deals

New `northgtm_gtm/deals.py`, no I/O:

- `Deal`: `row` (number in the file, or `None` from HubSpot), `deal_id`,
  `name`, `pipeline` (`""` when there is none), `stage`, `amount`
  (`Decimal | None`), `close_date` (`date | None`), `stage_mark`
  (`open`, `won`, `lost` or `None`; set only from HubSpot).
- `DealMapping`: the column for each field, `date_order`
  (`day_first`, `month_first` or `None`).
- `MAX_DEAL_CSV_BYTES = 2_000_000`, `MAX_DEAL_ROWS = 5000`.
- `read_deal_csv_header(text, saved)`: headers, row count, the proposed
  mapping, and the columns whose dates read day first and month first
  (`date_order_columns`). Raises `DealCsvError` with a code (`too_large`,
  `too_many_rows` with `rows`, `not_csv`, `no_header`).
- `propose_mapping(headers, saved)`: the saved mapping where its columns
  still exist, then header names compared without case, spaces or
  punctuation (`recordid`, `dealid`, `id`; `dealname`, `name`; `dealstage`,
  `stage`; `amount`; `closedate`; `pipeline`; `currency`, `dealcurrencycode`).
- `parse_deals_csv(text, mapping)`: `ParsedDeals` with `deals`, `skipped`
  (`row`, `reason`, `value`, `repeats_row`) and `currencies`. Amounts: strip
  spaces, one leading currency symbol or 3-letter code, and `,` thousands
  separators, then `Decimal`; `-` is allowed. Dates: `YYYY-MM-DD`, an ISO
  timestamp (date part), or `D/M/YYYY` / `M/D/YYYY` by `date_order`, with
  `/`, `.` or `-`. Raises `DealCsvError(mixed_currency)` with the currencies
  when more than one appears.
- `needs_date_order(values)`: true when some date has both parts at most 12
  and none has a part above 12.

### Library: figures and the digest

New `northgtm_gtm/digest.py`:

- `FigureName` (`open`, `open_in_stage`, `closing_30_days`,
  `past_close_date`, `new`, `gone`, `won`, `lost`, `stage_changed`,
  `close_date_later`, `amount_changed`), `Figure`: `name`, `pipeline`
  (`None` for all pipelines), `stage` (for `open_in_stage`), `count`,
  `amount` (`Decimal`, sum of known amounts), `deals: list[FigureDeal]`.
  `FigureDeal` is the deal's fields plus `before` (`stage`, `pipeline`,
  `close_date` or `amount` before, for a change).
- `ExportRef`: `id`, `name`, `source`, `loaded_at`, `currency`.
- `compute_figures(current, previous, marks, as_of)`: pure. `marks` maps
  `(pipeline, stage)` to a mark; a HubSpot deal's own `stage_mark` wins. A
  deal is open unless its mark is `won` or `lost`. Figures for all pipelines together, then for each pipeline when there are two or more, in `FigureName` order; `open_in_stage` in the
  order stages first appear in the export. With `previous=None`, only the
  first four names. "Won since" is won now and open or absent before; the
  same for lost. `as_of` is the export's load time; "closing in 30 days" is
  `as_of.date() <= close_date <= as_of.date() + 30 days`, "past close date" is
  `close_date < as_of.date()`.
- `top_deals(deals)`: a figure's deals sorted by amount (largest first,
  missing last), then deal ID; at most 10. These are the deals sent to the
  model.
- `PipelineDigest`: `export`, `previous`, `figures`, `missing_amount`,
  `missing_close_date`, `summary` (at most 200 words). Its figures are
  `DigestFigure`s: the figure's name, scope, count and amount, and only its
  `top_deals`. `build_digest` makes it from computed figures. The digest is
  stored whole in the run's result, so deleting an export changes no digest
  (A-6). Every deal of every figure is stored apart (`gtm_digest_deals`):
  the runs list returns results in full and the app polls it every 3
  seconds, and a 5,000-deal export would put about 30,000 deals in one run.
- `check_digest(digest, policy)`, on the digest's summary: **Figures traced**, **No banned
  phrases** (the Space's policy, as for other content) and **Length** (at
  most 200 words). **Figures traced** reads every run of digits (with `,`
  and `.` inside) and allows it when, with separators removed, it equals a
  figure's count or amount, the amount, close date part or year of a deal
  the model was given, 30 (the closing window), or a part of either export's load date, or is such a deal's whole ID, or
  appears in its name with no digit right before or after it. Amounts are
  compared at their stored precision, and `1240000.00` matches `1240000`.
  The failing detail lists at most 10 numbers, then how many more.
- `digest_markdown(digest, summary, deals)`: the summary, each scope's figures as a
  table, and each figure's deals by deal ID and name.
- `run_digest(playbook, digest, runner, *, policy, now, run_id, context_versions)`, in `runner.py` because `runner.py` imports the digest's models: one engine call with `AgentSpec(name="analyst")`, the
  step's instructions, and a prompt holding the figures and the model deals
  as JSON; output `DigestSummary(summary: str)`. Returns a `PlaybookRun`
  with `digest` set, its checks, and a pending `USE_CONTENT` review item
  (`subject_id = "{run_id}:pipeline_digest"`). An engine error returns a
  failed run at step `summary`. `DIGEST_PROMPT_VERSION` goes in provenance.

Changes to existing modules:

- `playbooks.py`: `InputType.EXPORT = "export"`;
  `OutputKind.PIPELINE_DIGEST = "pipeline_digest"`.
- `runner.py`: `PlaybookRun.digest: PipelineDigest | None`;
  `OutputEdit.digest: PipelineDigest | None`, built by `edit.py` from a `DigestEdit(summary)` so only the summary can change; `is_digest(playbook)` (one step producing
  `pipeline_digest`); `check_output` and `recheck_output` handle the digest.
  `writing_kind` is unchanged and isn't called for a digest.
- Contracts: new `pipeline-digest.schema.json`; `playbook.schema.json` and
  `playbook-run.schema.json` regenerate.
- `content/playbooks/pipeline-digest.yaml`: input `export` (type `export`),
  one step `summary`, agent `analyst`, producing `pipeline_digest`;
  `requires: []`. Its instructions tell the Analyst to use only the given
  figures and deals, write numbers in digits exactly as given, and not to
  round or estimate.

### Storage

New tables in the GTM store, each change in one `BEGIN IMMEDIATE`
transaction:

- `gtm_deal_exports`: `id`, `space_id`, `source` (`csv` or `hubspot`),
  `name`, `loaded_at`, `loaded_by`, `currency`, `deal_count`,
  `pipeline_count`, `missing_amount`, `missing_close_date`, `skipped_json`;
  indexed on `(space_id, source, loaded_at)`.
- `gtm_deals`: `export_id` (`ON DELETE CASCADE`), `row`, `deal_id`, `name`,
  `pipeline`, `stage`, `amount` (`TEXT`, the `Decimal` as written),
  `close_date` (`TEXT`, ISO), `stage_mark`, `position` (order in the
  export); primary key `(export_id, deal_id)`.
- `gtm_deal_settings`: `space_id` (key), `mapping_json`, `revision`,
  `updated_at`.
- `gtm_deal_stages`: `space_id`, `pipeline`, `stage`, `mark`
  (`open`, `won`, `lost`), `marked` (set once a person saves the stage),
  `first_seen_at`, `position`; key `(space_id, pipeline, stage)`. A CSV
  load adds its stages not yet listed as `open`, not marked, and reports
  how many it added (A-3); `gtm_deal_settings.revision` goes up when it
  adds any and on every save of marks. HubSpot stages aren't listed: their
  marks come with the deals.
- `gtm_digest_deals`: `run_id`, `figure` (its index in the digest),
  `position`, `deal_json`; key `(run_id, figure, position)`. Written with the
  run, in figure order, deals sorted by deal ID.
- `playbook_runs.export_name` (added, nullable): the export's name when a
  digest run starts; null for other runs. A run that fails or is cancelled
  has no digest, so the runs list and notices read the name from here.
- Deleting an export deletes its deals. Runs keep their digest, its deals
  and `export_name`.

### HubSpot deals

`hubspot.py` allows three more reads, the first two mapped to the scope
`crm.objects.deals.read`:

- `GET /crm/v3/objects/deals` with `properties=dealname,dealstage,pipeline,
amount,closedate,deal_currency_code`, 100 per page, following `after`.
- `GET /crm/v3/pipelines/deals`: pipeline labels, stage labels and
  `metadata.probability`; `1.0` is won, `0.0` is lost, any other value open.
  `isClosed` isn't used: the guides don't define it.
- `GET /account-info/v3/details`: the account's `timeZone`. Each `closedate`
  timestamp is taken as a date in that zone; a zone this computer doesn't
  know falls back to `utcOffsetMilliseconds`, and a 403 to UTC. The guides
  don't name this read's scope.

`read_deals(cancelled, on_progress)` reads the pipelines first, so a missing
scope stops it before any deal is read, then the deals; more than 5,000
deals stops it with `too_many_deals`. Deals hold the stage and pipeline
labels, not ids. A deal with an empty `deal_currency_code` counts as the
same currency as the others; two or more codes refuse the load
(`mixed_currency`).

Whether `crm.objects.deals.read` alone covers the pipelines read isn't
stated in the guides read; a 403 there reports that scope. The owner's run
with a real HubSpot account confirms it, as for Phase 6.

A HubSpot load is a job like the Phase 6 import, but held in Brain memory:
`POST` reads the key and starts a thread (one load per Space; a second gets
`409 load_running`), and the app polls its progress every 2 seconds. A
skipped HubSpot deal's row is its place in the order HubSpot gave the
deals. Nothing is stored until all deals are read; then the
export is written in one transaction. A restart drops a load in progress,
and the app shows it as ended without an export.

### Running a digest

- `_prepare_run` sees `is_digest(playbook)`: the input `export` must be an
  export in the run's Space. It loads that export's deals, the previous
  export (same Space and source, newest `loaded_at` before it), and the
  Space's stage marks, and calls `compute_figures` in the worker thread.
  Every figure's deals go into `gtm_digest_deals` in the transaction that
  stores the run, and the `PipelineDigest` without a summary goes to the run
  task, so the run has its figures even if the export is deleted while it
  runs.
- The run task calls `run_digest` with the run's model. The digest shares
  the run cap, cancel and timeout with other runs. It has no contact, no
  research, and no `company_domain`; the runs list shows the export's name
  in **For**.
- Review: `USE_CONTENT`, checks from `check_digest`. **Edit** saves a `DigestEdit` as `OutputEdit.digest` and reruns the checks (ADR 0006's revision
  rule unchanged).
- Export: the existing review export endpoint returns `digest_markdown` as
  `pipeline-digest-{export date}.md`.

### API

| Request                                                    | Does                                                                                                   |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `POST /gtm/spaces/{id}/deal-exports/csv/header`            | Body `{text}`: headers, row count, proposed mapping, whether a date order is needed                    |
| `POST /gtm/spaces/{id}/deal-exports/csv`                   | Body `{text, file_name, mapping, loaded_by}`: stores the export and the mapping; returns counts, skips |
| `POST /gtm/spaces/{id}/deal-exports/hubspot`               | Body `{loaded_by}`: starts a HubSpot load                                                              |
| `GET /gtm/spaces/{id}/deal-exports/hubspot`                | The load's state and deals read so far                                                                 |
| `DELETE /gtm/spaces/{id}/deal-exports/hubspot`             | Cancels the load                                                                                       |
| `GET /gtm/spaces/{id}/deal-exports?cursor=`                | Exports, newest first, 100 at a time, with the latest digest run of each                               |
| `DELETE /gtm/deal-exports/{id}`                            | Deletes an export and its deals                                                                        |
| `GET /gtm/playbook-runs/{id}/digest-deals?figure=&cursor=` | One figure's deals, 100 at a time                                                                      |
| `GET` and `PUT /gtm/spaces/{id}/deal-stages`               | CSV stages and marks; `PUT` takes `revision`, `409` when it changed                                    |
| `POST /gtm/runs` with `playbook_id: "pipeline-digest"`     | Existing; `inputs.export` is the export id                                                             |

Errors follow the existing `{code, message}` shape: `deal_csv_too_large`,
`deal_csv_too_many_rows`, `deal_csv_not_csv`, `deal_csv_no_header`,
`deal_mapping_incomplete`, `deal_mapping_repeats`, `mixed_currency`,
`too_many_deals`, `hubspot_not_connected`, `missing_scope` (with `scope`),
`load_running`, `key_unavailable` (503), `export_not_found`,
`revision_conflict`. A read-only Space is the app's rule, as for campaigns: the app offers no change there (A-16); the Brain has no read-only flag.

### App

- `DealsView.tsx` (list, header actions, delete), `LoadDealsCsvDialog.tsx`
  (file, columns, result), `LoadDealsHubSpotDialog.tsx`,
  `DealStagesDialog.tsx`, `DigestView.tsx` (comparison line, summary, figure
  tables, **Show deals** dialog), used on the run page and in the Review
  card. `GtmSidebar` adds **Deals**; `GtmWorkspace` routes `view=deals`.
- `StartPlaybookDialog` renders an `export` input as a `Select` of the
  Space's exports and the A-14 line.
- The run page, while a digest runs, shows "Writing the digest" / "The
  figures are ready. The Analyst is writing the summary." instead of
  "Researching" (the design's "agent in the activity list" doesn't exist;
  this is where the run page names the step). The summary is headed
  "Summary · Analyst".
- `ApprovedActions` adds the digest's copy and download.
- `agentRolePresets.ts` adds `analyst` with `terminal_toolkit` and
  `file_write_toolkit`; `AgentRoleId` and `workerInfo.role` gain `analyst`.
- Amounts are shown with `Intl.NumberFormat` in the app language, with the
  export's currency code when it has one.

### Build order

Library (deals, digest, playbook and runner changes, contracts), then the
Brain (store, HubSpot reads, load job, digest runs, API), then the app.

## Options rejected

- **The model computes the figures in a terminal:** owner decision; a 7B
  model writes wrong code often, and tracing each number is harder.
- **Storing only the figures, not the deals:** the next digest needs the
  previous export's deals to compare.
- **Matching deals by name:** names repeat; Deal ID is required.
- **Making the digest a research-and-writing playbook:** it has no research
  step; forcing one would send web pages nowhere.
- **A stored HubSpot load job:** 5,000 deals are 50 pages, about 5 seconds at the shared limit of 10 requests a second, and nothing is stored until the load ends, so there is nothing to resume.
- **Sending every deal to the model:** 5,000 deals don't fit a 7B model.

## Risks

- **Figures traced is a digit match.** It can pass a number that matches a
  figure by chance (a count of 3 used as "3 weeks"), and it doesn't read
  numbers written as words. The person still reviews the summary.
- **HubSpot scopes and `deal_currency_code`** aren't confirmed from the
  guides; the owner's run with a real account checks them.
- **Data in the database.** An export of 5,000 deals adds about 1 MB to the
  local GTM database; exports stay until deleted.
- The exit criterion with a local model on a real machine is the owner's to
  run.
- **No new dependency.**
