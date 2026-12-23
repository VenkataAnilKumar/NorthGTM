# GTM API reference

Status: Reference · Updated: 2026-12-23

The `/gtm` API on the local Brain lists playbooks, starts and reads playbook
runs, cancels running runs, records review decisions, keeps each Space's
GTM settings and deal exports, runs the firings of GTM schedules, counts the
usage of each Space and of No Space, links Sessions to the accounts they
are about, deletes runs, accounts and a Space's GTM data, and holds the
settings of the [MCP server](mcp-server-reference.md). It has no send
endpoint. Desktop app only.

Code: `backend/app/controller/gtm_controller.py`,
`backend/app/controller/gtm_deals_controller.py`,
`backend/app/controller/gtm_schedules_controller.py`,
`backend/app/controller/gtm_deletions_controller.py`,
`backend/app/controller/gtm_mcp_controller.py`, `backend/app/gtm/`,
`libs/gtm`. Schemas: `libs/contracts/schemas/`, generated from the `libs/gtm`
models with `uv run northgtm-contracts` (run in `libs/`). The Brain also
serves its OpenAPI document at `/docs`.

| Method   | Path                                                            |
| -------- | --------------------------------------------------------------- |
| `GET`    | [`/gtm/playbooks`](#list-playbooks)                             |
| `POST`   | [`/gtm/playbook-runs`](#start-a-playbook-run)                   |
| `GET`    | [`/gtm/playbook-runs`](#list-playbook-runs)                     |
| `GET`    | [`/gtm/playbook-runs/{run_id}`](#get-a-playbook-run)            |
| `POST`   | [`/gtm/playbook-runs/{run_id}/cancel`](#cancel-a-playbook-run)  |
| `GET`    | [`/gtm/review-items`](#list-review-items)                       |
| `GET`    | [`/gtm/playbook-runs/page`](#pages-of-runs-and-review-items)    |
| `GET`    | [`/gtm/review-items/page`](#pages-of-runs-and-review-items)     |
| `GET`    | [`/gtm/account-rows`](#account-rows)                            |
| `GET`    | [`/gtm/search`](#search)                                        |
| `POST`   | [`/gtm/review-items/{item_id}/approve`](#approve-a-review-item) |
| `POST`   | [`/gtm/review-items/{item_id}/reject`](#reject-a-review-item)   |
| `GET`    | [`/gtm/review-items/{item_id}/export`](#export-a-review-item)   |
| `GET`    | [`/gtm/spaces/{space_id}/settings`](#get-space-gtm-settings)    |
| `PUT`    | [`/gtm/spaces/{space_id}/settings`](#save-space-gtm-settings)   |
| `GET`    | [`/gtm/spaces/{space_id}/usage`](#get-space-usage)              |
| `GET`    | [`/gtm/usage/no-space`](#get-no-space-usage)                    |
| `POST`   | [`/gtm/spaces/{space_id}/runs/move`](#move-runs-into-a-space)   |
| `POST`   | [`/gtm/session-links`](#link-a-session-to-an-account)           |
| `GET`    | [`/gtm/session-links`](#list-session-links)                     |
| `POST`   | [`/gtm/session-links/delete`](#delete-a-session-link)           |
| `POST`   | [`/gtm/deletions/preview`](#delete-gtm-data)                    |
| `POST`   | [`/gtm/deletions`](#delete-gtm-data)                            |
| `GET`    | [`/gtm/deletions`](#delete-gtm-data)                            |
| `GET`    | [`/gtm/spaces/{space_id}/retention`](#delete-gtm-data)          |
| `PUT`    | [`/gtm/spaces/{space_id}/retention`](#delete-gtm-data)          |
| `GET`    | [`/gtm/spaces/{space_id}/retention/preview`](#delete-gtm-data)  |
| `DELETE` | [`/gtm/spaces/{space_id}`](#delete-gtm-data)                    |
| `GET`    | [`/gtm/mcp`](#mcp-server-settings)                              |
| `PUT`    | [`/gtm/mcp`](#mcp-server-settings)                              |
| `POST`   | [`/gtm/mcp/token`](#mcp-server-settings)                        |
| `PUT`    | [`/gtm/mcp/spaces`](#mcp-server-settings)                       |
| `PUT`    | [`/gtm/mcp/runtime`](#mcp-server-settings)                      |
| `DELETE` | [`/gtm/mcp/runtime`](#mcp-server-settings)                      |
| `GET`    | [`/gtm/mcp/calls`](#mcp-server-settings)                        |

## Base URL

`http://127.0.0.1:5001`. `NORTHGTM_BRAIN_HOST` and `NORTHGTM_BRAIN_PORT`
change it; a `url_prefix` setting is put in front of every path.

## Authentication

Send the desktop control capability in `X-NorthGTM-Local-Capability`. The
desktop app generates it at start-up, passes it to the Brain, and gives it
only to its own renderer, so the API is usable only from inside the desktop
app. Other programs use the [MCP server](mcp-server-reference.md) instead.

| Status | `detail.code`                           | When                                                            |
| ------ | --------------------------------------- | --------------------------------------------------------------- |
| 401    | `local_control_capability_required`     | Header missing or wrong                                         |
| 403    | `local_control_loopback_required`       | Request not from a loopback address                             |
| 503    | `local_control_capability_unconfigured` | Desktop Brain started without a capability                      |
| 503    | `local_control_auth_unconfigured`       | Brain not started by the desktop app, for example the web build |

## Errors

| Status               | Body                                                     | When                                                       |
| -------------------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| 200 with `code: 100` | `{"code": 100, "error": [...]}`                          | Request body or query fails validation                     |
| 404                  | `{"detail": "..."}`                                      | Unknown playbook, run or review item                       |
| 409                  | `{"detail": "..."}`                                      | Move a run that belongs to another Space                   |
| 404                  | FastAPI default                                          | Any `/gtm` path when the GTM libraries aren't installed    |
| 409                  | `{"detail": {"message": "...", "failed_checks": [...]}}` | Review decision not allowed                                |
| 409                  | `{"detail": "..."}`                                      | Cancel a run that isn't running                            |
| 422                  | `{"detail": "..."}`                                      | Start run only: invalid playbook, inputs or model platform |
| 429                  | `{"detail": "..."}`                                      | Start run only: too many runs in progress                  |
| 500                  | `{"code": 500, "message": "..."}`                        | Unexpected error                                           |

> Validation errors return HTTP 200, not 422. An app-wide handler turns every
> FastAPI validation error into `{"code": 100, "error": [...]}`, with the
> error list translated to the request's `Accept-Language`. Each error has
> `type`, `loc` and `msg`, never the value sent, so a model key or password
> in a refused body isn't returned or logged. Check for a non-zero numeric
> `code` in every 200 response.

```json
{
  "code": 100,
  "error": [
    {
      "type": "string_too_short",
      "loc": ["body", "reviewer"],
      "msg": "String should have at least 1 character"
    }
  ]
}
```

## List playbooks

`GET /gtm/playbooks`

Returns every valid playbook in `content/playbooks/` (override with
`NORTHGTM_PLAYBOOKS_DIR`), sorted by file name, read on each request. Files
that can't be parsed, fail validation or repeat an id are skipped and logged.
Returns `[]` if the folder is missing.

**Response 200:** array of
[`Playbook`](../../libs/contracts/schemas/playbook.schema.json).

```json
[
  {
    "id": "account-outreach",
    "name": "Account research and outreach draft",
    "description": "Researches one account from public sources, ...",
    "version": 2,
    "inputs": [
      {
        "name": "company_domain",
        "label": "Company website",
        "type": "text",
        "required": true,
        "options": []
      },
      {
        "name": "persona",
        "label": "Who to write to",
        "type": "text",
        "required": true,
        "options": []
      },
      {
        "name": "angle",
        "label": "Offer",
        "type": "text",
        "required": false,
        "options": []
      }
    ],
    "steps": [
      {
        "id": "research",
        "agent": "scout",
        "instructions": "Research {company_domain} ...",
        "produces": ["research_brief"]
      },
      {
        "id": "draft",
        "agent": "outreach",
        "instructions": "Write a first email ...",
        "produces": ["draft"]
      }
    ],
    "outputs": [
      { "name": "research_brief", "kind": "research_brief" },
      { "name": "draft", "kind": "draft" }
    ],
    "requires": ["web_fetch"],
    "send_policy": "human_approval"
  }
]
```

## Start a playbook run

`POST /gtm/playbook-runs`

Validates the request, stores a run in state `running`, starts it in the
background and returns at once. Poll [get a playbook run](#get-a-playbook-run)
until `state` isn't `running`. Nothing is stored when the call fails.

The runner supports one playbook shape: a `research_brief` step followed by
one writing step, whose output kind is `draft`, `sequence`, `battlecard` or
`launch_kit`. Draft and sequence playbooks write to one contact; battlecard
and launch kit playbooks take none. A step gets the required inputs and any
optional input its instructions name; an empty optional input is shown as not
provided. The research step opens the run's target first: `company_domain`,
`competitor_domain` or `launch_url`. Each agent turn is capped at 20 model
calls (`NORTHGTM_GTM_MAX_ITERATIONS`).

`pipeline-digest` is the other shape: one `analyst` step with output kind
`pipeline_digest`. Its one input, `export`, is a deal export id in the run's
Space; it takes no contact and opens no pages. The figures are computed
when the run is stored, and the step makes one model call for the summary.
See [Deals and pipeline digests](#deals-and-pipeline-digests).

| Limit             | Default     | Setting                            | When reached                                               |
| ----------------- | ----------- | ---------------------------------- | ---------------------------------------------------------- |
| Run time          | 600 seconds | `NORTHGTM_GTM_RUN_TIMEOUT_SECONDS` | The run ends `failed`, `error` `Timed out after N seconds` |
| Runs in `running` | 2           | `NORTHGTM_GTM_MAX_CONCURRENT_RUNS` | The start call returns 429 and stores nothing              |

Both settings take a positive integer; any other value uses the default.

**Request body** (`StartRunRequest`):

| Field         | Type                                                                 | Required                          | Notes                                                                                                                                                                                |
| ------------- | -------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `playbook_id` | string                                                               | Yes                               | An id from `GET /gtm/playbooks`                                                                                                                                                      |
| `inputs`      | object, string to string                                             | No                                | Default `{}`. Must match the playbook's inputs                                                                                                                                       |
| `contact`     | [`Contact`](../../libs/contracts/schemas/contact.schema.json)        | Draft and sequence playbooks only | `id`, `account_id`, `name`, `seniority` required; `title`, `email` optional. `account_id` becomes the brief's and draft's account id. Battlecard and launch kit playbooks refuse one |
| `space_id`    | string or `null`                                                     | No                                | The Space the run belongs to. Its send policy applies, and its persona and offer fill empty `persona` and `angle` inputs                                                             |
| `send_policy` | [`SendPolicy`](../../libs/contracts/schemas/send-policy.schema.json) | No                                | Only without `space_id`. Defaults `max_words` 90, `banned_phrases` `[]`, `human_owned_from` `vp`                                                                                     |
| `model`       | `ModelSettings`                                                      | Yes                               | `model_platform` (a CAMEL platform, for example `ollama`), `model_type`, optional `api_key`, optional `api_url`                                                                      |

`seniority` is one of `individual`, `manager`, `director`, `vp`, `c_level`.
`model.api_key` is never stored. With `space_id`, the stored `request` holds
the Space's send policy and filled inputs, and the run's `produced_by`
records `space_settings` as `<space_id>@<revision>`. The draft's checks follow
the Space's policy as saved when the run finishes.

```json
{
  "playbook_id": "account-outreach",
  "inputs": { "company_domain": "acme.example", "persona": "Head of RevOps" },
  "contact": {
    "id": "ct1",
    "account_id": "acme.example",
    "name": "Dana Lee",
    "title": "Head of RevOps",
    "seniority": "director",
    "email": "dana@acme.example"
  },
  "send_policy": { "max_words": 90, "banned_phrases": ["circle back"] },
  "model": {
    "model_platform": "ollama",
    "model_type": "qwen2.5:7b",
    "api_url": "http://localhost:11434/v1"
  }
}
```

**Response 202:** a [`RunRecord`](#get-a-playbook-run) with `state`
`running`, `result` `null`, and `request` holding the saved request.

| Status               | `detail`                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| 200 with `code: 100` | Body fails validation, for example a missing `contact` or unknown `seniority`                     |
| 200 with `code: 100` | `send_policy` sent with `space_id`, or a `space_id` that isn't a valid Space id                   |
| 404                  | `unknown playbook '<id>'`                                                                         |
| 422                  | `playbook '<id>' is invalid: <file>: <reason>`                                                    |
| 422                  | `playbook '<id>' requires capabilities this host does not provide: <names> (provided: web_fetch)` |
| 422                  | `unknown inputs: <names>`, `missing required input: <name>`, `input '<name>' must be one of: ...` |
| 422                  | `playbook '<id>' needs a contact` or `playbook '<id>' takes no contact`                           |
| 422                  | `unknown model_platform '<value>'`                                                                |
| 422                  | `playbook 'pipeline-digest' runs in a Space` or `export '<id>' is not in this Space`              |
| 422                  | `This Space is being deleted.` while [a Space delete](#delete-a-spaces-gtm-data) runs             |
| 429                  | `Too many runs in progress. Wait for one to finish or cancel it.`                                 |

## List playbook runs

`GET /gtm/playbook-runs`

Returns stored runs, newest first.

| Query         | Type           | Default |
| ------------- | -------------- | ------- |
| `limit`       | integer, 1–500 | 100     |
| `space_id`    | Space id       | None    |
| `no_space`    | boolean        | `false` |
| `playbook_id` | playbook id    | None    |

`playbook_id` lists only that playbook's runs. With neither Space filter, runs of every Space and of No Space are listed.
`space_id` lists that Space's runs, `no_space=true` the runs without a Space,
and both together the two combined.

**Response 200:** array of [`RunRecord`](#get-a-playbook-run). Out-of-range
`limit` returns 200 with `code: 100`.

> The desktop app uses this list for run notices, **Home**'s
> **Researching** and GTM setup, with the newest 200 runs. **Accounts**,
> the account page and **Playbooks** read
> [pages](#pages-of-runs-and-review-items) instead.

## Get a playbook run

`GET /gtm/playbook-runs/{run_id}`

**Response 200:** a `RunRecord`.

| Field                      | Type                                                                             | Notes                                                                                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                       | string                                                                           | 12 hex characters                                                                                                                                         |
| `playbook_id`              | string                                                                           |                                                                                                                                                           |
| `space_id`                 | string or `null`                                                                 | `null` for a run in No Space                                                                                                                              |
| `state`                    | `running`, `completed`, `failed`, `cancelled`                                    |                                                                                                                                                           |
| `request`                  | object                                                                           | The start request without `model.api_key`                                                                                                                 |
| `result`                   | [`PlaybookRun`](../../libs/contracts/schemas/playbook-run.schema.json) or `null` | Set when the playbook finished                                                                                                                            |
| `error`                    | string or `null`                                                                 | Failure outside the playbook: crash, unsupported shape, `Timed out after N seconds`, or `interrupted by a Brain restart`; `Cancelled` for a cancelled run |
| `export_name`              | string or `null`                                                                 | A digest run's export name, kept when the run fails or the export is deleted; `null` for other runs                                                       |
| `created_at`, `updated_at` | date-time, UTC                                                                   |                                                                                                                                                           |

`PlaybookRun` fields: `run_id`, `playbook_id`, `playbook_version`, `status`
(`completed` or `failed`), `failed_step`, `reason`, `brief`, `draft`,
`sequence`, `battlecard`, `launch_kit`, `digest`, `checks`, `review_item`. A failed run has `failed_step` and `reason`, no
`review_item`, and may carry the `brief` and `draft` produced before it
failed. `result.review_item` is the item as created; read decisions from
[list review items](#list-review-items).

```json
{
  "id": "3f9c2a1b7d4e",
  "playbook_id": "account-outreach",
  "state": "completed",
  "request": { "playbook_id": "account-outreach", "...": "..." },
  "result": {
    "run_id": "3f9c2a1b7d4e",
    "playbook_id": "account-outreach",
    "playbook_version": 2,
    "status": "completed",
    "failed_step": null,
    "reason": null,
    "brief": {
      "account_id": "acme.example",
      "claims": [
        {
          "id": "c1",
          "text": "Acme has 6 open SDR roles.",
          "source_ids": ["s1"]
        }
      ],
      "unknowns": [
        {
          "topic": "Budget owner",
          "note": "No page names who owns the budget."
        }
      ],
      "sources": [
        {
          "id": "s1",
          "title": "Careers",
          "origin": "web",
          "url": "https://acme.example/careers",
          "retrieved_at": "2026-12-04T09:30:00Z"
        }
      ],
      "produced_by": {
        "agent": "scout",
        "agent_version": "2",
        "context_versions": { "playbook": "account-outreach@2" },
        "created_at": "2026-12-04T09:29:41Z"
      }
    },
    "draft": {
      "id": "3f9c2a1b7d4e:draft",
      "account_id": "acme.example",
      "contact_id": "ct1",
      "channel": "email",
      "subject": "Hiring SDRs",
      "body": "Hi Dana, saw you are hiring six SDRs. ...",
      "claim_ids": ["c1"],
      "produced_by": { "agent": "outreach", "...": "..." }
    },
    "checks": [
      { "name": "claims_cited", "passed": true, "detail": "1 of 1 cited" },
      { "name": "no_banned_phrases", "passed": true, "detail": "0 matches" },
      { "name": "merge_fields_filled", "passed": true, "detail": "all filled" },
      {
        "name": "recipient_not_human_owned",
        "passed": true,
        "detail": "director"
      },
      { "name": "length", "passed": true, "detail": "42 words (limit 90)" }
    ],
    "review_item": {
      "id": "3f9c2a1b7d4e:review",
      "status": "pending",
      "...": "..."
    }
  },
  "error": null,
  "created_at": "2026-12-04T09:29:41Z",
  "updated_at": "2026-12-04T09:30:12Z"
}
```

| Status | `detail`        |
| ------ | --------------- |
| 404    | `run not found` |

## Cancel a playbook run

`POST /gtm/playbook-runs/{run_id}/cancel`

Stops a run in state `running`. The run is stored as `cancelled` with `error`
`Cancelled` before its work stops, and it queues no review item, even when the
playbook finishes at the same moment. No request body.

**Response 200:** the updated [`RunRecord`](#get-a-playbook-run).

```json
{
  "id": "3f9c2a1b7d4e",
  "playbook_id": "account-outreach",
  "state": "cancelled",
  "request": { "playbook_id": "account-outreach", "...": "..." },
  "result": null,
  "error": "Cancelled",
  "created_at": "2026-12-04T09:29:41Z",
  "updated_at": "2026-12-04T09:29:58Z"
}
```

| Status | `detail`             |
| ------ | -------------------- |
| 404    | `run not found`      |
| 409    | `Run is not running` |

A run that ended first keeps its state; the call returns 409.

## List review items

`GET /gtm/review-items`

Returns review items, newest first, each with the draft and brief from its
run. Returns at most 200 items; for every item, read
[pages](#pages-of-runs-and-review-items).

| Query      | Type                              | Default |
| ---------- | --------------------------------- | ------- |
| `status`   | `pending`, `approved`, `rejected` | All     |
| `space_id` | Space id                          | None    |
| `no_space` | boolean                           | `false` |
| `run_id`   | run id, repeated, at most 100     | None    |

`run_id` returns every item of those runs, without the 200 limit; the
account page reads its decisions this way.

`space_id` and `no_space` filter as in [list playbook runs](#list-playbook-runs).

**Response 200:** array of `ReviewItemView`. Another `status` value returns
200 with `code: 100`.

| Field                    | Type                                                                                 | Notes                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `run_id`                 | string                                                                               |                                                                                                                        |
| `space_id`               | string or `null`                                                                     | `null` for an item in No Space                                                                                         |
| `item`                   | [`ReviewItem`](../../libs/contracts/schemas/review-item.schema.json)                 | Current decision state                                                                                                 |
| `draft`                  | [`Draft`](../../libs/contracts/schemas/draft.schema.json) or `null`                  | From the run result                                                                                                    |
| `sequence`               | [`Sequence`](../../libs/contracts/schemas/sequence.schema.json) or `null`            | From the run result                                                                                                    |
| `battlecard`             | [`Battlecard`](../../libs/contracts/schemas/battlecard.schema.json) or `null`        | From the run result                                                                                                    |
| `launch_kit`             | [`LaunchKit`](../../libs/contracts/schemas/launch-kit.schema.json) or `null`         | From the run result                                                                                                    |
| `brief`                  | [`ResearchBrief`](../../libs/contracts/schemas/research-brief.schema.json) or `null` | The restricted brief the draft used                                                                                    |
| `created_at`             | date-time, UTC                                                                       | When the item was queued                                                                                               |
| `original`               | object or `null`                                                                     | The model's output when a person edited the item; `draft`, `sequence`, `battlecard` and `launch_kit` are then the edit |
| `edited_by`, `edited_at` | string, date-time or `null`                                                          | Who edited last, and when                                                                                              |
| `saves`                  | array of `DraftSaveRecord`                                                           | Every save to a drafts folder, oldest first; see [save to drafts](#save-to-drafts)                                     |
| `contact_email`          | string or `null`                                                                     | The run's contact address as entered                                                                                   |
| `recipient_suppressed`   | boolean                                                                              | Whether the latest save's address is on the Space's suppression list                                                   |

```json
[
  {
    "run_id": "3f9c2a1b7d4e",
    "item": {
      "id": "3f9c2a1b7d4e:review",
      "action": "send_email",
      "subject_id": "3f9c2a1b7d4e:draft",
      "checks": [
        { "name": "claims_cited", "passed": true, "detail": "1 of 1 cited" }
      ],
      "status": "pending",
      "decided_by": null,
      "decided_at": null,
      "reason": null
    },
    "draft": { "id": "3f9c2a1b7d4e:draft", "...": "..." },
    "brief": { "account_id": "acme.example", "...": "..." },
    "created_at": "2026-12-04T09:30:12Z"
  }
]
```

## Pages of runs and review items

`GET /gtm/playbook-runs/page` and `GET /gtm/review-items/page` return one
page, newest first, with the total and a cursor for the next page.

| Query            | Applies to   | Type                              | Default   |
| ---------------- | ------------ | --------------------------------- | --------- |
| `space_id`       | Both         | Space id                          | None      |
| `no_space`       | Both         | boolean                           | `false`   |
| `playbook_id`    | Runs         | playbook id                       | None      |
| `account_domain` | Runs         | website; normalised               | None      |
| `status`         | Review items | `pending`, `approved`, `rejected` | `pending` |
| `after`          | Both         | `next_after` of the page before   | None      |
| `limit`          | Both         | runs 1–100, review items 1–1,000  | 100       |

`space_id` and `no_space` filter as in
[list playbook runs](#list-playbook-runs).

**Response 200:** runs: `{"runs": [RunRecord, ...], "total", "next_after"}`;
review items: `{"items": [ReviewItemView, ...], "total", "next_after"}`.
`next_after` is null on the last page. A page is ordered by time,
then id, so a record added between two requests doesn't repeat one. An
`after` that isn't a cursor from an earlier page returns 422.

## Account rows

`GET /gtm/account-rows`

One row per account, newest first: an account's latest run, or its import
for an account never researched. **Accounts** and **No Space** read this.

| Query      | Type                            | Default |
| ---------- | ------------------------------- | ------- |
| `space_id` | Space id                        | None    |
| `no_space` | boolean                         | `false` |
| `q`        | up to 200 characters            | None    |
| `after`    | `next_after` of the page before | None    |
| `limit`    | 1–1,000                         | 100     |

`space_id` lists that Space's accounts, imported or researched;
`no_space=true` the accounts without a Space. With neither, it lists every
account researched in any Space or No Space, one row per website; imported
accounts need a Space. Both together return 422. `q` keeps the accounts
whose website or HubSpot company name contains it, ignoring case.

**Response 200:** `{"rows": [...], "total", "next_after"}`. `total` counts
the accounts in the scope, or those `q` finds.

| Field       | Type                    | Notes                                                                                                                          |
| ----------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `domain`    | string                  | The website                                                                                                                    |
| `name`      | string or null          | The HubSpot company name, when stored                                                                                          |
| `at`        | timestamp               | The latest run's start, or the import's for an account never researched                                                        |
| `run_count` | integer                 | Runs of the account in the scope                                                                                               |
| `latest`    | object or null          | The latest run: `id`, `state`, `playbook_id`, `campaign_id`, `created_at`, `error`, `signals`, `sources`, `claims`, `unknowns` |
| `imported`  | `AccountRecord` or null | The import, for an imported account                                                                                            |

## Search

`GET /gtm/search`

Finds accounts by website or company name, claims of each account's newest
brief by text, and drafts by subject or body. Global search reads this.

| Query      | Type                 | Default |
| ---------- | -------------------- | ------- |
| `q`        | up to 200 characters | Empty   |
| `space_id` | Space id             | None    |
| `limit`    | 1–50                 | 20      |

Without `space_id`, it searches every Space and No Space, and lists an
account once, from its newest record. An empty `q` returns the newest of
each. Case is ignored.

**Response 200:** `{"accounts", "claims", "drafts"}`, each at most `limit`.
Accounts whose website or name starts with `q` come first, then newest
first; claims and drafts newest first.

| List       | Fields                                                   |
| ---------- | -------------------------------------------------------- |
| `accounts` | `domain`, `name`, `space_id`, `at`                       |
| `claims`   | `run_id`, `claim_id`, `domain`, `text`, `space_id`, `at` |
| `drafts`   | `item_id`, `domain`, `title`, `status`, `space_id`, `at` |

`title` is the draft's subject, or its first line without one.

## Approve a review item

`POST /gtm/review-items/{item_id}/approve`

Records that a named reviewer approves a pending item. Allowed only when every
check passed. Nothing is sent. Rules: [draft checks and approval](./approval-and-send-policy.md#approve).

**Request body:**

| Field      | Type                | Required | Notes                                                                                   |
| ---------- | ------------------- | -------- | --------------------------------------------------------------------------------------- |
| `reviewer` | string, 1–200 chars | Yes      | Surrounding whitespace stripped. Stored as `decided_by`; not checked against the caller |

```json
{ "reviewer": "Ana Reviewer" }
```

**Response 200:** the updated `ReviewItem`.

```json
{
  "id": "3f9c2a1b7d4e:review",
  "action": "send_email",
  "subject_id": "3f9c2a1b7d4e:draft",
  "checks": [
    { "name": "claims_cited", "passed": true, "detail": "1 of 1 cited" }
  ],
  "status": "approved",
  "decided_by": "Ana Reviewer",
  "decided_at": "2026-12-04T10:02:00Z",
  "reason": null
}
```

| Status               | `detail`                                                            |
| -------------------- | ------------------------------------------------------------------- |
| 200 with `code: 100` | `reviewer` missing, blank or too long                               |
| 404                  | `review item not found`                                             |
| 409                  | `message`: `review item '<id>' is already approved` (or `rejected`) |
| 409                  | `message`: `checks failing: <names>`                                |

Every 409 carries `failed_checks`, the item's failing checks:

```json
{
  "detail": {
    "message": "checks failing: claims_cited",
    "failed_checks": [
      { "name": "claims_cited", "passed": false, "detail": "c1 has no source" }
    ]
  }
}
```

## Reject a review item

`POST /gtm/review-items/{item_id}/reject`

Records that a named reviewer rejects a pending item, with a reason. Items
with failing checks can be rejected.

**Request body:**

| Field      | Type                  | Required | Notes                           |
| ---------- | --------------------- | -------- | ------------------------------- |
| `reviewer` | string, 1–200 chars   | Yes      | Surrounding whitespace stripped |
| `reason`   | string, 1–2,000 chars | Yes      | Surrounding whitespace stripped |

```json
{ "reviewer": "Ana Reviewer", "reason": "Claim c1 has no source." }
```

**Response 200:** the updated `ReviewItem` with `status` `rejected` and
`decided_by`, `decided_at` and `reason` set.

| Status               | `detail`                                                            |
| -------------------- | ------------------------------------------------------------------- |
| 200 with `code: 100` | `reviewer` or `reason` missing, blank or too long                   |
| 404                  | `review item not found`                                             |
| 409                  | `message`: `review item '<id>' is already rejected` (or `approved`) |

## Export a review item

`GET /gtm/review-items/{item_id}/export?format=md|pptx`

Returns an approved battlecard or pipeline digest as Markdown (`format=md`)
or an approved launch kit's slides as a PowerPoint file (`format=pptx`), with
a `Content-Disposition` file name such as `battlecard-acme.example-2026-12-14.md`
or `pipeline-digest-2026-12-17.md` (the export's load date).
Nothing is sent or stored.

| Status | `detail`                                                                                        |
| ------ | ----------------------------------------------------------------------------------------------- |
| 404    | `review item not found`                                                                         |
| 409    | `only an approved item has a file`, `the run has no output` or `this item has no <format> file` |

## Save to drafts

`POST /gtm/review-items/{item_id}/save-to-drafts`

Saves an approved email draft, or each unsaved email of an approved sequence,
to the drafts folder of the Space's mailbox over IMAP. Nothing is sent. The
checks run again first with the current send policy and suppression list.

| Body field  | Type             | Notes                                                   |
| ----------- | ---------------- | ------------------------------------------------------- |
| `saved_by`  | string, required | 1 to 200 characters                                     |
| `recipient` | string or `null` | Used only when the contact has no valid address         |
| `again`     | boolean          | Default `false`; confirms saving an item that was saved |

**Response 200:** `{"saves": [DraftSaveRecord, ...]}`, one per email saved by
this request.

| `DraftSaveRecord` field                  | Notes                               |
| ---------------------------------------- | ----------------------------------- |
| `id`, `review_item_id`, `space_id`       |                                     |
| `day`                                    | Sequence day, or `null` for a draft |
| `saved_by`, `approver`                   | Names as typed                      |
| `mailbox_address`, `recipient`, `folder` |                                     |
| `message_id`                             | The saved message's `Message-ID`    |
| `status`                                 | `saved` or `failed`                 |
| `failed_step`, `detail`                  | For a failed save                   |
| `at`                                     | date-time, UTC                      |

Errors have `detail` `{"code": …, "message": …}`:

| Status | `code`                                                                                                                                                                           |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 404    | `detail`: `review item not found`                                                                                                                                                |
| 409    | `in_progress`, `not_approved`, `no_space`, `no_output`, `not_email`, `no_mailbox`, `no_unsubscribe_line`, `check_failed` (with `failed_checks`), `suppressed` or `already_saved` |
| 422    | `no_recipient` or `bad_recipient`                                                                                                                                                |
| 502    | `mailbox`, with `step` (`connect`, `tls`, `login`, `drafts_folder`, `save`) and the `saves` this request recorded                                                                |
| 503    | `password_unavailable`                                                                                                                                                           |

## Mailbox

`GET /gtm/spaces/{space_id}/mailbox` returns `{"mailbox": …, "password_state":
…}`. `mailbox` is `null` when none is set; it never holds the password.
`password_state` is `available`, `missing`, `needs_rebind` or `unknown`.

`PUT /gtm/spaces/{space_id}/mailbox` tests and saves a mailbox. Body: `host`,
`port` (1 to 65535), `security` (`tls` or `starttls`), `username`,
`sender_name`, `sender_address`, `drafts_folder` (empty for the folder marked
Drafts), `secret_ref` and `account_scope_digest`. The password isn't in the
body: the desktop app stores it in its secret store, and the Brain reads it by
`secret_ref` over the loopback secret broker. The mailbox is saved only if
connect, TLS, login and the drafts folder all pass. Response:
`{"mailbox": …, "drafts_folder": …, "replaced_secret_ref": …}`.

| Status | `code`                                                                   |
| ------ | ------------------------------------------------------------------------ |
| 422    | `mailbox_test`, with `step` (`connect`, `tls`, `login`, `drafts_folder`) |
| 503    | `password_unavailable`                                                   |

`DELETE /gtm/spaces/{space_id}/mailbox` deletes the mailbox and returns it, so
the app can delete the stored password. Save records stay.

## Suppression list

| Request                                              | Does                                                                                                                                                                                                       |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /gtm/spaces/{space_id}/suppressions`            | `{"entries": [{"entry", "added_at"}], "total"}`, newest first. Query `q` (find), `limit` (1 to 100)                                                                                                        |
| `POST /gtm/spaces/{space_id}/suppressions`           | Body `{"entry"}`: an address or `@domain`. Returns `added`, `existing`, `rechecked`. 422 `not_address`                                                                                                     |
| `DELETE /gtm/spaces/{space_id}/suppressions?entry=…` | Returns `removed` and `rechecked`                                                                                                                                                                          |
| `POST /gtm/spaces/{space_id}/suppressions/import`    | Body `{"csv"}`: the file's text, with an `email` column. Returns `added`, `existing`, `rechecked`, `skipped`. 413 `too_large`; 422 `no_email_column`, `too_many_rows` or `bad_csv`; nothing is stored then |

`rechecked` is the number of pending drafts in the Space checked again.

## HubSpot

`GET /gtm/spaces/{space_id}/hubspot` returns `{"connection": …, "key_state":
…, "last_import": …}`. `connection` is `null` when the Space isn't connected;
it never holds the key. `key_state` is `available`, `missing`, `needs_rebind`
or `unknown`. `last_import` is the newest import, running or not.

`PUT /gtm/spaces/{space_id}/hubspot` tests and saves a connection. Body:
`secret_ref` and `account_scope_digest`; the desktop app stores the key in its
secret store, and the Brain reads it by `secret_ref` over the loopback secret
broker. The test reads one company and one contact. Response:
`{"connection": …, "replaced_secret_ref": …}`; the app deletes the replaced
key.

| Status | `code`                                     |
| ------ | ------------------------------------------ |
| 422    | `bad_key`, or `missing_scope` with `scope` |
| 502    | `failed` or `rate_limited`                 |
| 503    | `key_unavailable`                          |

`DELETE /gtm/spaces/{space_id}/hubspot` cancels a running import, deletes the
connection and returns it, so the app can delete the stored key. Accounts and
contacts stay.

| Request                                           | Does                                                                                                                                            |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /gtm/spaces/{space_id}/hubspot/imports`     | Body `{"started_by"}`. Starts an import and returns it, `202`. 409 `not_connected` or `import_running`; 503 `key_unavailable`                   |
| `GET /gtm/hubspot/imports/{import_id}`            | The import: `state`, `companies_read`, `added`, `existing`, `contacts`, `skipped`, `over_100`, `reason`, `started_by`, `started_at`, `ended_at` |
| `POST /gtm/hubspot/imports/{import_id}/cancel`    | Asks the import to stop before its next request; returns it                                                                                     |
| `GET /gtm/spaces/{space_id}/contacts?domain=…`    | The domain's stored contacts: `name`, `title`, `email`, `hubspot_id`, `import_id`, `imported_at`, by name                                       |
| `DELETE /gtm/spaces/{space_id}/contacts?domain=…` | Deletes them; returns `deleted`. 409 `import_running`                                                                                           |

`state` is `running`, `finished`, `company_limit`, `contact_limit`,
`rate_limited`, `cancelled`, `key_rejected`, `failed` or `interrupted`. An
import still `running` when the Brain starts is marked `interrupted`.
Imported accounts (`GET /gtm/accounts`) have `source` `hubspot` or `csv`;
`?domain=` returns only that account's. An import also stores each
company's name, shown in [account rows](#account-rows) and [search](#search).
**Undo import** is `DELETE /gtm/imports/{import_id}` with the HubSpot
import's id; it and `DELETE /gtm/accounts/{account_id}` delete the removed
accounts' contacts too.

## Campaigns

A campaign is a named list of up to 1,000 accounts in a Space. Errors are
`{"detail": {"code", "message", …}}`.

| Request                                               | Does                                                                                                                                                                                                               |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /gtm/spaces/{space_id}/campaigns`                | The Space's campaigns, newest first: `id`, `name`, `accounts`, `created_at`, `updated_at`, `latest_run`                                                                                                            |
| `POST /gtm/spaces/{space_id}/campaigns`               | Body `name` (1 to 100 characters), and `domains` or `all_in_space: true` (with it, optional `q` and `except_domains`, as below). Creates it with those accounts; returns `{"campaign", "added", "already"}`, `201` |
| `GET /gtm/spaces/{space_id}/accounts/count`           | `{"total"}`: accounts in the Space, imported or researched in any run; with `q`, those the **Accounts** search finds                                                                                               |
| `GET /gtm/campaigns/{id}`                             | The campaign                                                                                                                                                                                                       |
| `PATCH /gtm/campaigns/{id}`                           | Body `name`. Renames it                                                                                                                                                                                            |
| `DELETE /gtm/campaigns/{id}`                          | Cancels its run, deletes it, its account list and its run rows; `204`. Runs and review items stay                                                                                                                  |
| `GET /gtm/campaigns/{id}/accounts?after=&limit=`      | 100 at most, in the order added: `domain`, `added_at`, `state`, `contact`, `run_id`, `reason`; `total`, `next_after`                                                                                               |
| `POST /gtm/campaigns/{id}/accounts`                   | Body `domains` or `all_in_space: true`. With `all_in_space`, `q` adds only the accounts the **Accounts** search finds and `except_domains` leaves those accounts out. Returns `{"added", "already"}`               |
| `DELETE /gtm/campaigns/{id}/accounts/{domain}`        | Removes it and its waiting place in the run; `204`. 404 `not_in_campaign`                                                                                                                                          |
| `POST /gtm/campaigns/{id}/preview`                    | Body `title_words` (comma-separated), `scope`. Returns `total`, `matched`, `unmatched`, `researched_before`, `without_draft`, `slots`                                                                              |
| `POST /gtm/campaigns/{id}/runs`                       | Body `playbook_id` (`account-outreach` or `outbound-sequence`), `persona`, `angle`, `title_words`, `seniority`, `scope`, `model`, `search`. Starts a campaign run; returns it, `202`                               |
| `GET /gtm/campaign-runs?limit=`                       | The newest campaign runs of every Space, 50 by default, 100 at most                                                                                                                                                |
| `POST /gtm/campaign-runs/{run_id}/pause`              | No account starts after it returns; runs in progress finish                                                                                                                                                        |
| `POST /gtm/campaign-runs/{run_id}/resume`             | Body `model`, `search`. Goes on with the waiting accounts                                                                                                                                                          |
| `POST /gtm/campaign-runs/{run_id}/cancel`             | Waiting accounts become `cancelled` and runs in progress are cancelled                                                                                                                                             |
| `GET /gtm/campaigns/{id}/review-items?status=&after=` | The campaign's review items, newest first, 100 at most, with no 200-item limit: `items` as in [List review items](#list-review-items), `total`, `next_after`. `status` is `pending` by default                     |

| Status | `code`                                                                                                            |
| ------ | ----------------------------------------------------------------------------------------------------------------- |
| 404    | `not_found`, `not_in_campaign`                                                                                    |
| 409    | `name_taken`; `campaign_full` with `current` and `adding`; `run_active`; `wrong_state`                            |
| 422    | `not_in_space`; `no_matching_contact`; `invalid` (a playbook a campaign can't run, no title words or a bad model) |

A campaign run's `state` is `running`, `paused`, `finished` or `cancelled`;
`paused_by` is `person` or `restart`. `counts` has `waiting`, `researching`,
`in_review`, `approved`, `rejected`, `failed`, `cancelled` and `no_match`;
`done` counts the accounts whose run ended and `total` those with a matching
contact. An account's `state` is one of those or `not_run`. Each account's
contact is its first stored HubSpot contact whose title contains one of the
title words, tried in order; a title with VP, SVP, EVP or Vice President
raises the seniority to at least `vp`, and Chief, CEO, CFO, CTO, COO, CMO,
CRO, President, Founder or Co-founder to `c_level`.

The model and search settings, API key included, are held in Brain memory
only and never returned. When the Brain starts, a `running` campaign run
becomes `paused` with `paused_by` `restart`; **Resume** needs the model
again. All campaign runs together start at most `max(1, cap - 1)` accounts
at once, where the cap is `NORTHGTM_GTM_MAX_CONCURRENT_RUNS` (2 by default),
so one slot stays free for research started by hand. Playbook runs and
review items carry `campaign_id`; imported accounts carry `campaigns`, the
number of campaigns they're in.

## Deals and pipeline digests

Deal exports belong to a Space. Nothing here writes to a CRM. Errors are
`{"detail": {"code", "message", …}}`.

| Request                                                        | Does                                                                                                                                                                                                           |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /gtm/spaces/{space_id}/deal-exports/csv/header`          | Body `text`, the file. Returns `headers`, `rows`, `proposed` (a column per field; the Space's saved mapping first) and `date_order_columns`, whose dates read two ways                                         |
| `POST /gtm/spaces/{space_id}/deal-exports/csv`                 | Body `text`, `file_name`, `loaded_by`, `mapping`. Stores the export and saves the mapping; returns `export`, `skipped` (row, reason, value) and `new_stages`                                                   |
| `POST /gtm/spaces/{space_id}/deal-exports/hubspot`             | Body `loaded_by`. Starts reading the Space's HubSpot deals; returns the load, `202`. 409 `load_running` or `hubspot_not_connected`; 503 `key_unavailable`                                                      |
| `GET /gtm/spaces/{space_id}/deal-exports/hubspot`              | The Space's latest load since the Brain started, or `null`: `state`, `deals_read`, `export`, `skipped`, `code`, `message`, `scope`, `currencies`                                                               |
| `DELETE /gtm/spaces/{space_id}/deal-exports/hubspot`           | Stops a running load before its next request; nothing is stored                                                                                                                                                |
| `GET /gtm/spaces/{space_id}/deal-exports?cursor=`              | Exports, newest first, 100 at most: `id`, `source` (`csv` or `hubspot`), `name`, `loaded_at`, `loaded_by`, `currency`, `deal_count`, `pipeline_count`, `missing_amount`, `missing_close_date`, `latest_digest` |
| `DELETE /gtm/deal-exports/{export_id}`                         | Deletes the export and its deals, `204`; digests keep their figures and deals. 404 `export_not_found`                                                                                                          |
| `GET /gtm/spaces/{space_id}/deal-stages`                       | The Space's CSV stages, `stages` (`pipeline`, `stage`, `mark`: `open`, `won` or `lost`; `marked`: false until a person saves one), and `revision`                                                              |
| `PUT /gtm/spaces/{space_id}/deal-stages`                       | Body `revision`, `stages` (`pipeline`, `stage`, `mark`). 409 `revision_conflict` when the marks changed since `revision`                                                                                       |
| `GET /gtm/playbook-runs/{run_id}/digest-deals?figure=&cursor=` | One figure's deals, by index in `digest.figures`, 100 at a time: `deals`, `next_cursor`                                                                                                                        |

| Status | `code` (CSV)                                                                                                                                                                                    |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 413    | `deal_csv_too_large` (over 2 MB)                                                                                                                                                                |
| 422    | `deal_csv_too_many_rows` with `rows`; `deal_csv_not_csv`; `deal_csv_no_header`; `deal_mapping_incomplete`; `deal_mapping_repeats`; `deal_date_order_needed`; `mixed_currency` with `currencies` |

A HubSpot load's `state` is `running`, `finished`, `cancelled` or `failed`;
a failed load's `code` is `missing_scope` (with `scope`), `too_many_deals`,
`mixed_currency` (with `currencies`), `bad_key`, `rate_limited` or `failed`.
Deals are stored only when every deal is read. Won and lost come from each
stage's `metadata.probability` (`1.0` and `0.0`); close dates are taken in
the account's time zone from `GET /account-info/v3/details`, or UTC when
HubSpot refuses that read.

A digest's `figures` each have `name` (`open`, `open_in_stage`,
`closing_30_days`, `past_close_date`, `new`, `gone`, `won`, `lost`,
`stage_changed`, `close_date_later`, `amount_changed`), `pipeline` (`null`
for all pipelines together), `stage`, `count`, `amount` and `top_deals`, the
up to 10 deals the model was given. Its checks are `figures_traced`,
`no_banned_phrases` and `length`. An edit (`OutputEdit`) changes only
`digest.summary`.

## Schedule firings

A GTM schedule is a schedule trigger on the local server (`/api/v1/trigger`)
with `config.gtm` and no `project_id`: `{"kind": "hubspot_digest"}`, or
`{"kind": "campaign_run", "campaign_id", "run"}` where `run` holds the
**Run playbook** choices (`playbook_id`, `persona`, `angle`, `title_words`,
`seniority`, `scope`). The server sets `max_failure_count` to 3 and refuses
a GTM schedule in a read-only Space (403) and a `status` change outside
`activate` and `deactivate` (400). When one fires, the app posts the firing
to the Brain with the model selected at that moment, then reports its
outcome to the server with `PUT /api/v1/execution/{execution_id}`.

| Request                                              | Does                                                                                                                                                                                                              |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /gtm/spaces/{space_id}/schedule-firings`       | Body `execution_id`, `trigger_id`, `schedule_name`, `gtm`, `model` (or `null`), `search`. Starts the firing's run, or records why it can't start; returns the firing. A repeat `execution_id` returns it as it is |
| `GET /gtm/schedule-firings?unreported=true`          | Firings that ended and aren't marked reported, oldest first                                                                                                                                                       |
| `GET /gtm/schedule-firings/{execution_id}`           | The firing. 404 `not_found`                                                                                                                                                                                       |
| `POST /gtm/schedule-firings/{execution_id}/reported` | Marks an ended firing reported; a running one is left as it is. 404 `not_found`                                                                                                                                   |

A firing has `execution_id`, `trigger_id`, `schedule_name`, `space_id`,
`kind`, `state`, `reason`, `params`, `campaign_run_id`, `queued`, `run_id`,
`review_item_id`, `run_deleted_at`, `created_at`, `ended_at` and
`reported_at`. `run_deleted_at` is when the run the firing started was
deleted; `run_id` and `review_item_id` are then `null`. Its `state`:

| `state`       | `reason`                                                                                                                                                                                             | Server status |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `running`     | None. A digest firing's `params.step` is `loading` or `digest`                                                                                                                                       | `running`     |
| `started`     | None. A campaign firing has `campaign_run_id` and `queued`; a digest firing `run_id` and `review_item_id`, or neither when a person cancelled its load or run                                        | `completed`   |
| `failed`      | `no_model`, `campaign_empty`, `no_match`, `hubspot_not_connected`, `key_unavailable`, `missing_scope`, `too_many_deals`, `mixed_currency`, `bad_key`, `rate_limited`, `load_failed`, `digest_failed` | `failed`      |
| `skipped`     | `campaign_running`, `campaign_paused` (with `params.campaign`), `no_new_accounts`, `load_running`                                                                                                    | `cancelled`   |
| `interrupted` | None. The Brain restarted while the firing ran                                                                                                                                                       | `cancelled`   |

The app reports `failed` with `not_started` for an execution it couldn't
post when the Brain has no firing for it. The model key is held in memory by
the task that waits for a digest's load and run, never stored or returned.
A digest firing that finds every run slot taken tries again every 5 seconds.
Playbook runs and campaign runs carry `schedule_name`, the schedule that
started them, or `null`; both, and review items, carry `started_by_agent`,
true when an agent started the run over MCP. On the server, `missed` (NorthGTM closed at the
time, or the firing not acknowledged within 60 seconds) and `cancelled`
don't count toward the 3 failures that turn a GTM schedule off.

## Delete GTM data

Deletes a run, accounts, a Space's old runs or all of a Space's GTM data.
Deleted text is gone from `gtm.sqlite3` and its `-wal` file; see
[storage](#storage). The deletion log keeps counts, never content. Errors
are `{"detail": {"code", "message", …}}`, except the log's 422.

| Request                                        | Does                                                                                                                                                                    |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /gtm/deletions/preview`                  | Body: a target. Returns `runs`, `drafts`, `contacts`, `session_ids` and `blocked`, the block a delete would meet now or `null`. Nothing is deleted                      |
| `POST /gtm/deletions`                          | Body: a target and `deleted_by`. Deletes the target and logs it; returns `accounts`, `runs`, `drafts`, `contacts` and `sessions` deleted                                |
| `GET /gtm/deletions`                           | A Space's or No Space's [deletion log](#deletion-log), newest first                                                                                                     |
| `GET /gtm/spaces/{space_id}/retention`         | `{"days"}`: the age after which [Delete old records](#delete-old-records) deletes runs, or `null` when it's off                                                         |
| `PUT /gtm/spaces/{space_id}/retention`         | Body `{"days"}`: 30 to 3,650, or `null` to turn it off; `days` is required. When on, a pass runs at once. Returns `days`, and the `runs` and `drafts` that pass deleted |
| `GET /gtm/spaces/{space_id}/retention/preview` | Query `days`, 30 to 3,650, required. Returns the `runs` and `drafts` a pass with that age would delete now                                                              |
| `DELETE /gtm/spaces/{space_id}`                | Stops the Space's work, deletes all its GTM data and returns its secret references; see [delete a Space's GTM data](#delete-a-spaces-gtm-data)                          |

A target is one of:

| Target                   | Body                                                                                                                                                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One run                  | `{"run_id": "3f9c2a1b7d4e"}`, with no other target field                                                                                                                                                             |
| Listed accounts          | `space_id`, or `no_space: true`, with `domains`: up to 20,000 websites, each 1 to 253 characters                                                                                                                     |
| Every account of a Space | `space_id` and `all_in_space: true`, as [campaigns](#campaigns) take them: optional `q` (up to 200 characters) keeps the accounts the **Accounts** search finds; `except_domains` (up to 20,000) leaves accounts out |

Websites are reduced to their lower-case host without `www.`; a repeat
counts once. Any other combination returns 200 with `code: 100`.
`deleted_by` is 1 to 200 characters, surrounding whitespace stripped, and is
stored in the log.

```json
{
  "space_id": "space_a",
  "domains": ["acme.example", "globex.example"],
  "deleted_by": "Ana Reviewer"
}
```

**Response 200:**

```json
{ "accounts": 2, "runs": 3, "drafts": 3, "contacts": 7, "sessions": 1 }
```

For accounts in a Space, the preview's `contacts` counts their stored
HubSpot contacts and `session_ids` lists the Sessions (backend: Projects)
linked to them. A run, or accounts in No Space, give `contacts` 0 and no
`session_ids`. The desktop app deletes the listed Sessions before it calls
the delete.

| Deleted    | What goes                                                                                                                                                                                                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A run      | Its review items, saves to a drafts folder, digest deals and draft search rows, then the run. Campaign run accounts and schedule firings that name it keep their row without the id; a firing gets `run_deleted_at`. The account's claim search rows are rebuilt from its newest remaining run |
| An account | Every run of that website in the scope, as above, and its search rows. In a Space, also its imported account, stored company name, contacts, places in the Space's campaigns and campaign runs, and its account Session links (`sessions`)                                                     |

`accounts` counts the websites that had something to delete; one with
nothing isn't counted or logged. A run delete writes one log line, an
account delete one per account. Accounts are deleted 500 per transaction. No save to a drafts
folder starts while a delete's transaction is open.

| Status               | `code`                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------- |
| 200 with `code: 100` | A body that isn't one target, a `deleted_by` missing, blank or too long, or too many websites |
| 404                  | `not_found`, message `Run not found`: an unknown `run_id`, on preview and delete              |
| 409                  | A block, below; delete only. The preview returns the same code in `blocked`                   |

| Block            | `message`                                    | When                                                    |
| ---------------- | -------------------------------------------- | ------------------------------------------------------- |
| `researching`    | `A run here is still researching.`           | A run of the target is `running`                        |
| `import_running` | `A HubSpot import is running in this Space.` | Accounts only: a HubSpot import of the Space is running |
| `saving`         | `A draft here is being saved to a mailbox.`  | A draft of the target is being saved to a drafts folder |

Every account is checked before the first batch, and each batch checks its
own accounts again. The 409 body carries `deleted`, what earlier batches
removed before a later batch met the block; that stays deleted and is in the
log. A block met before the first batch deletes nothing, and `deleted` is
all zeros.

```json
{
  "detail": {
    "code": "researching",
    "message": "A run here is still researching.",
    "deleted": {
      "accounts": 500,
      "runs": 512,
      "drafts": 498,
      "contacts": 1460,
      "sessions": 3
    }
  }
}
```

### Deletion log

`GET /gtm/deletions`

| Query      | Type                                                  | Default |
| ---------- | ----------------------------------------------------- | ------- |
| `space_id` | Space id                                              | None    |
| `no_space` | boolean                                               | `false` |
| `after`    | `next_after` of the page before, up to 300 characters | None    |
| `limit`    | 1–100                                                 | 100     |

Send `space_id` or `no_space=true`; neither or both returns 422
`{"detail": "send space_id or no_space=true"}`.

**Response 200:** `{"entries": [...], "next_after"}`. `next_after` is the
last line's `at|id`, or `null` on the last page. Lines are ordered by `at`,
then `id`.

| Field                                    | Notes                                          |
| ---------------------------------------- | ---------------------------------------------- |
| `id`, `space_id`, `at`                   | `space_id` is `null` in No Space's log         |
| `deleted_by`                             | The name typed; `null` for Delete old records  |
| `kind`                                   | `account`, `run` or `age` (Delete old records) |
| `domain`                                 | The website, for `account` and `run`           |
| `playbook_id`, `run_started_at`          | For `run`                                      |
| `days`                                   | The age setting, for `age`                     |
| `runs`, `drafts`, `contacts`, `sessions` | Counts deleted                                 |

### Delete old records

A pass deletes the Space's runs started more than `days` days ago that are
not `running`, have no `pending` review item, aren't in a `running` or
`paused` campaign run, and have no draft being saved to a drafts folder.
Each run goes as in a run delete, 500 runs per transaction. A pass writes one
log line of `kind` `age` with the totals, and none when it deletes nothing.
Passes run for every Space with the setting on at Brain start and every 24
hours; a failed pass is logged and tried again 24 hours later. No Space has
no setting.

### Delete a Space's GTM data

`DELETE /gtm/spaces/{space_id}`

No run starts in the Space from the call until it returns; starting one
returns 422 `This Space is being deleted.` The Brain then:

1. Cancels the Space's running HubSpot import and waits up to 30 seconds
   for it to stop.
2. Stops its HubSpot deals load and waits up to 30 seconds.
3. Cancels its `running` and `paused` campaign runs and its `running` runs,
   and waits for the runs' tasks to end.
4. Waits up to 30 seconds for its scheduled digest firings to end.
5. Waits up to 30 seconds for its saves to a drafts folder to end.
6. Deletes every row with the Space's `space_id` in every table that has
   that column, the digest deals of its runs, and its campaign and deal rows.
   That includes its GTM settings, mailbox, HubSpot connection, suppression
   list, schedule firings, Session links, Delete old records setting and
   deletion log.

The desktop app deletes the Space's Sessions and the returned secrets.

**Response 200:** `{"mailbox", "hubspot"}`, each `{"secret_ref",
"account_scope_digest"}` or `null`. A Space with no GTM data returns both
`null`.

```json
{
  "mailbox": {
    "secret_ref": "...",
    "account_scope_digest": "..."
  },
  "hubspot": null
}
```

| Status               | `code`                                                                                                                                                           |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200 with `code: 100` | `space_id` isn't a valid Space id                                                                                                                                |
| 503                  | `busy`, message `The {thing} in this Space didn't stop in time.`: `HubSpot import`, `HubSpot deals load`, `scheduled digest`, `run` or `save to a drafts folder` |

After a 503 nothing is deleted and the Space can start runs again. Runs and
campaign runs it cancelled stay cancelled.

## MCP server settings

Settings of the [MCP server](mcp-server-reference.md), kept per signed-in
account. Every request except `DELETE /gtm/mcp/runtime` takes
`account_scope_digest`, 64 lower-case hex characters that stand for the
account: in the query of a `GET`, in the body of the rest.

| Request                   | Does                                                                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /gtm/mcp`            | The settings: `enabled`, `port`, `daily_limit`, `space_ids`, `token` (`last4`, `created_at`, or `null`), `used_today`, `status`                         |
| `PUT /gtm/mcp`            | Body `enabled`, `port` (1024 to 65535), `daily_limit` (1 to 500). Saves, then starts, moves or stops the server; returns the settings                   |
| `POST /gtm/mcp/token`     | Creates the token, or replaces it. Returns `token`, only in this reply, with `last4` and `created_at`                                                   |
| `PUT /gtm/mcp/spaces`     | Body `space_ids`, at most 1,000: the Spaces agents can use. Returns the settings                                                                        |
| `PUT /gtm/mcp/runtime`    | Body `spaces` (`id`, `name`: the account's active Spaces), `model` and `search` (both `null` while the server is off). Unticks Spaces not listed; `204` |
| `DELETE /gtm/mcp/runtime` | Forgets the runtime, at sign-out; `204`                                                                                                                 |
| `GET /gtm/mcp/calls`      | The newest 500 calls, newest first; `limit` 1 to 100, `after` is the previous page's `next_after`                                                       |

`status` is `off`, `starting`, `running` or `port_in_use`. The app sends the
runtime every 30 seconds; it's held in memory, model key included, never
returned, and not used after 90 seconds without an update.

A call has `id`, `at`, `tool`, `space_id`, `result` (`ok`, `refused` or
`failed`), `reason`, `run_id`, `campaign_run_id` and `campaign_id`. What it
returned isn't stored.

## Get Space GTM settings

`GET /gtm/spaces/{space_id}/settings`

Returns the Space's GTM settings. A Space with nothing saved returns the
defaults at `revision` 0. The Brain doesn't check that the Space exists.

A Space id is 1 to 200 letters, digits, `_`, `.`, `:` or `-`, starting with a
letter or digit. Another id returns 200 with `code: 100`.

**Response 200:**
[`SpaceSettings`](../../libs/contracts/schemas/space-settings.schema.json)
plus `space_id`, `revision` and `updated_at` (`null` until first saved).

```json
{
  "icp": {
    "persona": "Head of Revenue Operations",
    "target_companies": "Mid-market logistics, 200 to 2,000 people"
  },
  "offer": "Faster dispatch planning",
  "brand_voice": { "tone": "Plain, specific, no hype", "example_email": "" },
  "send_policy": {
    "max_words": 90,
    "banned_phrases": ["synergy"],
    "human_owned_from": "vp"
  },
  "unsubscribe_line": "Reply 'stop' and I won't email you again.",
  "space_id": "space_a",
  "revision": 3,
  "updated_at": "2026-12-07T10:00:00Z"
}
```

## Save Space GTM settings

`PUT /gtm/spaces/{space_id}/settings`

Replaces the Space's settings and adds 1 to `revision`. Every pending draft in
the Space is checked again against the new send policy in the same
transaction. Approved and rejected items keep their checks. ICP, offer and
brand voice apply to new runs only.

**Request body:** `SpaceSettings`. Every field is optional and defaults as in
the schema.

| Field                        | Limit                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| `icp.persona`                | Up to 200 characters                                                                  |
| `icp.target_companies`       | Up to 2,000 characters                                                                |
| `offer`                      | Up to 500 characters                                                                  |
| `brand_voice.tone`           | Up to 2,000 characters                                                                |
| `brand_voice.example_email`  | Up to 5,000 characters                                                                |
| `send_policy.max_words`      | 10 to 500                                                                             |
| `send_policy.banned_phrases` | Up to 100, each up to 200 characters; spaces collapsed, repeats dropped ignoring case |
| `unsubscribe_line`           | Empty, or 10 to 200 characters on one line                                            |

**Response 200:** the saved settings, as in
[get Space GTM settings](#get-space-gtm-settings), plus `rechecked`, the
number of pending drafts checked again. A body outside these limits returns
200 with `code: 100`.

## Get Space usage

`GET /gtm/spaces/{space_id}/usage`

Counts the Space's runs by state, its review items (one draft each) by
status, and its accounts: distinct company domains, lower-cased and without
`www.`. Read in one transaction, so the counts agree. Read-only; a Space with
no runs returns zeros. Model calls and tokens aren't recorded for GTM runs, so
they aren't counted. Runs in No Space are counted by
[get No Space usage](#get-no-space-usage). The Space id rules are as in
[get Space GTM settings](#get-space-gtm-settings).

**Response 200:**

```json
{
  "space_id": "space_a",
  "accounts": 3,
  "runs": {
    "running": 0,
    "completed": 4,
    "failed": 1,
    "cancelled": 0,
    "total": 5
  },
  "drafts": { "pending": 2, "approved": 1, "rejected": 1, "total": 4 }
}
```

## Get No Space usage

`GET /gtm/usage/no-space`

Counts the runs that have no Space, their review items and their accounts,
the same way as [get Space usage](#get-space-usage). `space_id` is `null`.
Read-only; with no such runs it returns zeros. A run moved into a Space is
counted there instead.

**Response 200:**

```json
{
  "space_id": null,
  "accounts": 1,
  "runs": {
    "running": 0,
    "completed": 2,
    "failed": 0,
    "cancelled": 0,
    "total": 2
  },
  "drafts": { "pending": 1, "approved": 1, "rejected": 0, "total": 2 }
}
```

## Move runs into a Space

`POST /gtm/spaces/{space_id}/runs/move`

Moves runs and their review items from No Space into the Space, and checks
their pending drafts against the Space's send policy. All or nothing. Runs
already in the Space are left as they are.

**Request body:** one of `{"run_ids": ["3f9c2a1b7d4e"]}` (1 to 500 ids),
`{"domains": ["acme.example"]}` (1 to 500 websites: every No Space run of
those accounts), or `{"all": true}` (every No Space run that names an
account).

**Response 200:** `{"space_id": "space_a", "moved": 1, "rechecked": 1}`.

| Status               | `detail`                                                           |
| -------------------- | ------------------------------------------------------------------ |
| 200 with `code: 100` | None or more than one of `run_ids`, `domains`, `all`; too many ids |
| 404                  | `run not found`                                                    |
| 409                  | `Run belongs to another Space`                                     |

## Link a Session to an account

`POST /gtm/session-links`

Records that a Session (backend: Project) in a Space is about an account.
The Session itself is not changed, and the Brain doesn't check that the Space
or Session exists. Storing the same link again returns the first one. From
then on the Brain treats the Session as an account Session on every tool
call; see [account Sessions](./approval-and-send-policy.md#account-sessions).

**Request body:**

| Field        | Type                | Required | Notes                                                          |
| ------------ | ------------------- | -------- | -------------------------------------------------------------- |
| `space_id`   | string, 1–200 chars | Yes      | Stored exactly as given                                        |
| `project_id` | string, 1–200 chars | Yes      | The Session id, stored exactly as given                        |
| `kind`       | `account`           | No       | Default `account`; the only kind                               |
| `ref`        | string, 1–253 chars | Yes      | The account's company domain; whitespace stripped, lower-cased |

```json
{
  "space_id": "space_a",
  "project_id": "proj_123",
  "kind": "account",
  "ref": "acme.example"
}
```

**Response 201:** the `SessionLink`: the four fields plus `created_at`
(date-time, UTC).

```json
{
  "space_id": "space_a",
  "project_id": "proj_123",
  "kind": "account",
  "ref": "acme.example",
  "created_at": "2026-12-07T10:00:00Z"
}
```

| Status               | `detail`                                           |
| -------------------- | -------------------------------------------------- |
| 200 with `code: 100` | A field missing, empty or too long; another `kind` |

## List session links

`GET /gtm/session-links`

Returns links, newest first.

| Query      | Type            | Default |
| ---------- | --------------- | ------- |
| `space_id` | string          | None    |
| `kind`     | `account`       | None    |
| `ref`      | string          | None    |
| `limit`    | integer, 1–1000 | 500     |

Each filter given narrows the list; `ref` is compared lower-cased.

**Response 200:** array of `SessionLink`. Out-of-range `limit` returns 200
with `code: 100`.

> The desktop app requests the list without filters, so it holds the newest
> 500 links. Older links don't show on account pages or in the **Agents**
> sidebar. The Brain's own check for an account Session reads every link.

## Delete a session link

`POST /gtm/session-links/delete`

Removes one link. The desktop app calls it when the server refused to create
the Session the link was stored for. Removing a link that isn't there is
harmless.

**Request body:** the same fields as
[link a Session to an account](#link-a-session-to-an-account).

**Response 204:** no body.

## Storage

| Item      | Value                                                                                                                                                                                                                                                                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database  | SQLite at `~/.northgtm/gtm.sqlite3`; override with `NORTHGTM_GTM_DB_PATH`                                                                                                                                                                                                                                                                                |
| Tables    | `playbook_runs`, `review_items`, `space_settings`, `session_links`, `gtm_hubspot_connections`, `gtm_hubspot_imports`, `gtm_contacts`, `gtm_deal_exports`, `gtm_deals`, `gtm_deal_settings`, `gtm_deal_stages`, `gtm_digest_deals`, `gtm_deletions`, `gtm_retention`, `gtm_mcp_settings`, `gtm_mcp_spaces`, `gtm_mcp_usage`, `gtm_mcp_calls`; WAL journal |
| Decisions | One `BEGIN IMMEDIATE` transaction per decision, so only one decision per item wins                                                                                                                                                                                                                                                                       |
| Deletes   | Every connection sets `PRAGMA secure_delete=ON`, so freed space is zeroed. Each delete commits, then runs `PRAGMA wal_checkpoint(TRUNCATE)` to empty the `-wal` file; the store runs it again each time it opens. A file with `PRAGMA user_version` below 1 gets one `VACUUM` when the store opens, then `user_version` 1                                |
| Restart   | Runs still `running` at Brain start are marked `failed`; `cancelled` runs stay                                                                                                                                                                                                                                                                           |
| Scope     | Runs and review items have a nullable `space_id`; rows from before it are `NULL`                                                                                                                                                                                                                                                                         |
