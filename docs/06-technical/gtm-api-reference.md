# GTM API reference

Status: Reference · Updated: 2026-12-06

The `/gtm` API on the local Brain lists playbooks, starts and reads playbook
runs, cancels running runs, and records review decisions. It has no send
endpoint. Desktop app only.

Code: `backend/app/controller/gtm_controller.py`, `backend/app/gtm/`,
`libs/gtm`. Schemas: `libs/contracts/schemas/`, generated from the `libs/gtm`
models with `uv run northgtm-contracts` (run in `libs/`). The Brain also
serves its OpenAPI document at `/docs`.

| Method | Path                                                            |
| ------ | --------------------------------------------------------------- |
| `GET`  | [`/gtm/playbooks`](#list-playbooks)                             |
| `POST` | [`/gtm/playbook-runs`](#start-a-playbook-run)                   |
| `GET`  | [`/gtm/playbook-runs`](#list-playbook-runs)                     |
| `GET`  | [`/gtm/playbook-runs/{run_id}`](#get-a-playbook-run)            |
| `POST` | [`/gtm/playbook-runs/{run_id}/cancel`](#cancel-a-playbook-run)  |
| `GET`  | [`/gtm/review-items`](#list-review-items)                       |
| `POST` | [`/gtm/review-items/{item_id}/approve`](#approve-a-review-item) |
| `POST` | [`/gtm/review-items/{item_id}/reject`](#reject-a-review-item)   |

## Base URL

`http://127.0.0.1:5001`. `NORTHGTM_BRAIN_HOST` and `NORTHGTM_BRAIN_PORT`
change it; a `url_prefix` setting is put in front of every path.

## Authentication

Send the desktop control capability in `X-NorthGTM-Local-Capability`. The
desktop app generates it at start-up, passes it to the Brain, and gives it
only to its own renderer, so the API is usable only from inside the desktop
app.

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
| 404                  | FastAPI default                                          | Any `/gtm` path when the GTM libraries aren't installed    |
| 409                  | `{"detail": {"message": "...", "failed_checks": [...]}}` | Review decision not allowed                                |
| 409                  | `{"detail": "..."}`                                      | Cancel a run that isn't running                            |
| 422                  | `{"detail": "..."}`                                      | Start run only: invalid playbook, inputs or model platform |
| 429                  | `{"detail": "..."}`                                      | Start run only: too many runs in progress                  |
| 500                  | `{"code": 500, "message": "..."}`                        | Unexpected error                                           |

> Validation errors return HTTP 200, not 422. An app-wide handler turns every
> FastAPI validation error into `{"code": 100, "error": [...]}`, with the
> error list translated to the request's `Accept-Language`. Check for a
> non-zero numeric `code` in every 200 response.

```json
{
  "code": 100,
  "error": [
    {
      "type": "string_too_short",
      "loc": ["body", "reviewer"],
      "msg": "String should have at least 1 character",
      "input": ""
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

The runner supports one playbook shape: a `research_brief` step followed by a
`draft` step. Both steps get every run input; an empty optional input is
shown as not provided. Each agent turn is capped at 20 model calls
(`NORTHGTM_GTM_MAX_ITERATIONS`).

| Limit             | Default     | Setting                            | When reached                                               |
| ----------------- | ----------- | ---------------------------------- | ---------------------------------------------------------- |
| Run time          | 600 seconds | `NORTHGTM_GTM_RUN_TIMEOUT_SECONDS` | The run ends `failed`, `error` `Timed out after N seconds` |
| Runs in `running` | 2           | `NORTHGTM_GTM_MAX_CONCURRENT_RUNS` | The start call returns 429 and stores nothing              |

Both settings take a positive integer; any other value uses the default.

**Request body** (`StartRunRequest`):

| Field         | Type                                                                 | Required | Notes                                                                                                                                |
| ------------- | -------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `playbook_id` | string                                                               | Yes      | An id from `GET /gtm/playbooks`                                                                                                      |
| `inputs`      | object, string to string                                             | No       | Default `{}`. Must match the playbook's inputs                                                                                       |
| `contact`     | [`Contact`](../../libs/contracts/schemas/contact.schema.json)        | Yes      | `id`, `account_id`, `name`, `seniority` required; `title`, `email` optional. `account_id` becomes the brief's and draft's account id |
| `send_policy` | [`SendPolicy`](../../libs/contracts/schemas/send-policy.schema.json) | No       | Defaults `max_words` 90, `banned_phrases` `[]`, `human_owned_from` `vp`                                                              |
| `model`       | `ModelSettings`                                                      | Yes      | `model_platform` (a CAMEL platform, for example `ollama`), `model_type`, optional `api_key`, optional `api_url`                      |

`seniority` is one of `individual`, `manager`, `director`, `vp`, `c_level`.
`model.api_key` is never stored.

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
| 404                  | `unknown playbook '<id>'`                                                                         |
| 422                  | `playbook '<id>' is invalid: <file>: <reason>`                                                    |
| 422                  | `playbook '<id>' requires capabilities this host does not provide: <names> (provided: web_fetch)` |
| 422                  | `unknown inputs: <names>`, `missing required input: <name>`, `input '<name>' must be one of: ...` |
| 422                  | `unknown model_platform '<value>'`                                                                |
| 429                  | `Too many runs in progress. Wait for one to finish or cancel it.`                                 |

## List playbook runs

`GET /gtm/playbook-runs`

Returns stored runs, newest first.

| Query   | Type           | Default |
| ------- | -------------- | ------- |
| `limit` | integer, 1–500 | 100     |

**Response 200:** array of [`RunRecord`](#get-a-playbook-run). Out-of-range
`limit` returns 200 with `code: 100`.

> The desktop app requests `limit=200` and builds **Accounts** from that
> window. Older runs don't show.

## Get a playbook run

`GET /gtm/playbook-runs/{run_id}`

**Response 200:** a `RunRecord`.

| Field                      | Type                                                                             | Notes                                                                                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                       | string                                                                           | 12 hex characters                                                                                                                                         |
| `playbook_id`              | string                                                                           |                                                                                                                                                           |
| `state`                    | `running`, `completed`, `failed`, `cancelled`                                    |                                                                                                                                                           |
| `request`                  | object                                                                           | The start request without `model.api_key`                                                                                                                 |
| `result`                   | [`PlaybookRun`](../../libs/contracts/schemas/playbook-run.schema.json) or `null` | Set when the playbook finished                                                                                                                            |
| `error`                    | string or `null`                                                                 | Failure outside the playbook: crash, unsupported shape, `Timed out after N seconds`, or `interrupted by a Brain restart`; `Cancelled` for a cancelled run |
| `created_at`, `updated_at` | date-time, UTC                                                                   |                                                                                                                                                           |

`PlaybookRun` fields: `run_id`, `playbook_id`, `playbook_version`, `status`
(`completed` or `failed`), `failed_step`, `reason`, `brief`, `draft`,
`checks`, `review_item`. A failed run has `failed_step` and `reason`, no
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
run. Returns at most 200 items, with no paging; older items don't show.

| Query    | Type                              | Default |
| -------- | --------------------------------- | ------- |
| `status` | `pending`, `approved`, `rejected` | All     |

**Response 200:** array of `ReviewItemView`. Another `status` value returns
200 with `code: 100`.

| Field        | Type                                                                                 | Notes                               |
| ------------ | ------------------------------------------------------------------------------------ | ----------------------------------- |
| `run_id`     | string                                                                               |                                     |
| `item`       | [`ReviewItem`](../../libs/contracts/schemas/review-item.schema.json)                 | Current decision state              |
| `draft`      | [`Draft`](../../libs/contracts/schemas/draft.schema.json) or `null`                  | From the run result                 |
| `brief`      | [`ResearchBrief`](../../libs/contracts/schemas/research-brief.schema.json) or `null` | The restricted brief the draft used |
| `created_at` | date-time, UTC                                                                       | When the item was queued            |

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

## Storage

| Item      | Value                                                                              |
| --------- | ---------------------------------------------------------------------------------- |
| Database  | SQLite at `~/.northgtm/gtm.sqlite3`; override with `NORTHGTM_GTM_DB_PATH`          |
| Tables    | `playbook_runs`, `review_items`; WAL journal                                       |
| Decisions | One `BEGIN IMMEDIATE` transaction per decision, so only one decision per item wins |
| Restart   | Runs still `running` at Brain start are marked `failed`; `cancelled` runs stay     |
| Scope     | Not tied to a Space or Session: no `space_id` or `project_id` column               |
