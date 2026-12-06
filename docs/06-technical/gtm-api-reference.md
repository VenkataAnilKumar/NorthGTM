# GTM API reference

Status: Draft · Updated: 2026-12-06

This is the reference for the Brain's `/gtm` HTTP API: list playbooks, start
and read playbook runs, and read and decide review items. It gives each
endpoint's method, path, request, response and status codes, with examples,
and describes where the data is stored. All of it is **Built**. The code is
`backend/app/controller/gtm_controller.py`, `backend/app/gtm/` and
`libs/gtm`. Terms are defined in the [glossary](../04-specs/glossary.md).

## Overview

| Method | Path                                  | Purpose                                      |
| ------ | ------------------------------------- | -------------------------------------------- |
| `GET`  | `/gtm/playbooks`                      | List the playbooks the Brain can run         |
| `POST` | `/gtm/playbook-runs`                  | Start a playbook run in the background       |
| `GET`  | `/gtm/playbook-runs`                  | List runs, newest first                      |
| `GET`  | `/gtm/playbook-runs/{run_id}`         | Read one run                                 |
| `GET`  | `/gtm/review-items`                   | List review items with their draft and brief |
| `POST` | `/gtm/review-items/{item_id}/approve` | Approve a review item                        |
| `POST` | `/gtm/review-items/{item_id}/reject`  | Reject a review item with a reason           |

Nothing in this API sends anything. Approving records a decision only. See
[approval and send policy](./approval-and-send-policy.md).

Not available: a single review item by id, cancelling a run, editing a draft,
deleting runs or items, and scoping by Space (no `space_id` field). These are
**Planned** or not designed yet.

## Base URL and authentication

- The Brain listens on `http://127.0.0.1:5001` by default
  (`NORTHGTM_BRAIN_HOST`, `NORTHGTM_BRAIN_PORT`). An optional `url_prefix`
  setting is put in front of every path.
- Every `/gtm` route requires the local control principal:
  - from the desktop app, the `X-NorthGTM-Local-Capability` header with the
    capability the app gave the Brain at start-up;
  - otherwise, Brain authentication from a configured auth provider.
- Missing or wrong credentials return HTTP 401. A Brain with no auth
  configured returns HTTP 503 for these routes.
- If the GTM libraries (`northgtm_gtm`, `northgtm_engine`) are not installed,
  the Brain starts without the `/gtm` routes and logs a warning; every path
  then returns HTTP 404.

## Storage

| Item      | Value                                                                                                                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Database  | SQLite, `~/.northgtm/gtm.sqlite3`                                                                                                                                                                      |
| Override  | `NORTHGTM_GTM_DB_PATH`                                                                                                                                                                                 |
| Tables    | `playbook_runs` (`id`, `playbook_id`, `state`, `request_json`, `result_json`, `error`, `created_at`, `updated_at`); `review_items` (`id`, `run_id`, `status`, `item_json`, `created_at`, `decided_at`) |
| Mode      | WAL journal; decisions use `BEGIN IMMEDIATE` so only one decision per item can win                                                                                                                     |
| Playbooks | Read from `content/playbooks/` on each request; override with `NORTHGTM_PLAYBOOKS_DIR`                                                                                                                 |
| API keys  | The model `api_key` is never stored; it is removed before the request is saved                                                                                                                         |
| Restart   | Runs still `running` when the Brain starts are marked `failed` with `interrupted by a Brain restart`                                                                                                   |

The data stays on the user's machine. It is separate from the Brain's run
journal and is not tied to a Space.

## Contracts

The JSON Schemas in `libs/contracts/schemas/` are generated from the
`libs/gtm` models with `uv run northgtm-contracts` (run in `libs/`). The UI's
wire types are checked against them.

| Schema                                                                                  | Model                            |
| --------------------------------------------------------------------------------------- | -------------------------------- |
| [`playbook.schema.json`](../../libs/contracts/schemas/playbook.schema.json)             | `Playbook`                       |
| [`playbook-run.schema.json`](../../libs/contracts/schemas/playbook-run.schema.json)     | `PlaybookRun` (the run `result`) |
| [`research-brief.schema.json`](../../libs/contracts/schemas/research-brief.schema.json) | `ResearchBrief`                  |
| [`draft.schema.json`](../../libs/contracts/schemas/draft.schema.json)                   | `Draft`                          |
| [`review-item.schema.json`](../../libs/contracts/schemas/review-item.schema.json)       | `ReviewItem`                     |
| [`send-policy.schema.json`](../../libs/contracts/schemas/send-policy.schema.json)       | `SendPolicy`                     |
| [`contact.schema.json`](../../libs/contracts/schemas/contact.schema.json)               | `Contact`                        |
| [`account.schema.json`](../../libs/contracts/schemas/account.schema.json)               | `Account` (not used by this API) |
| [`signal.schema.json`](../../libs/contracts/schemas/signal.schema.json)                 | `Signal` (not used by this API)  |

The API wrappers `RunRecord`, `ReviewItemView`, `StartRunRequest`,
`ApproveBody` and `RejectBody` are defined in the Brain and have no exported
schema. They are described below. The Brain also serves its OpenAPI document
at `/docs`.

## Errors

| Status               | When                                                                                                                                                            | Body                                                           |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 200 with `code: 100` | The request body or query fails validation (missing field, wrong type, empty or whitespace-only `reviewer` or `reason`, `limit` out of range, unknown `status`) | `{"code": 100, "error": [...]}`                                |
| 401                  | Missing or invalid capability or Brain auth                                                                                                                     | `{"detail": {"code": "...", "message": "..."}}`                |
| 404                  | Unknown playbook, run or review item                                                                                                                            | `{"detail": "..."}`                                            |
| 409                  | A review decision is not allowed                                                                                                                                | `{"detail": {"message": "...", "failed_checks": [...]}}`       |
| 422                  | The playbook file is invalid, needs a capability the Brain lacks, its inputs do not match, or the model platform is unknown (start run only)                    | `{"detail": "..."}`                                            |
| 500                  | Unexpected server error                                                                                                                                         | `{"code": 500, "message": "..."}`                              |
| 503                  | Control API authentication is not configured                                                                                                                    | `{"detail": {"code": "local_control_auth_unconfigured", ...}}` |

**Request validation answers HTTP 200.** The Brain registers an app-wide
handler that turns FastAPI request validation errors into HTTP 200 with
`code` `100` (`form_error`), not HTTP 422. This is still true for `/gtm`.
Clients must check for a numeric `code` in a 200 response. The UI client
(`src/features/gtm/api.ts`) treats any object with a non-zero numeric `code`
as an error. The 422 responses in the table come from the controller itself,
not from validation.

Example validation error (the `error` list is FastAPI's error list, possibly
translated to the request's `Accept-Language`):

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

## `GET /gtm/playbooks`

Lists every valid playbook in the playbooks folder, sorted by file name.

**Request:** no parameters.

**Response 200:** an array of `Playbook`.

```json
[
  {
    "id": "account-outreach",
    "name": "Account research and outreach draft",
    "description": "Researches one account from public sources, ...",
    "version": 1,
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

An empty array means the folder does not exist or holds no valid playbook.
A playbook file that cannot be read or parsed, fails validation, or repeats an
id already listed is left out; the Brain logs a warning
(`skipping invalid GTM playbook <file>: <reason>`) and returns the valid ones.

## `POST /gtm/playbook-runs`

Validates the request, stores a run in state `running`, and starts it in the
background. It returns at once with HTTP 202. Poll
`GET /gtm/playbook-runs/{run_id}` until `state` is no longer `running`.

**Request body** (`StartRunRequest`):

| Field         | Type                       | Required          | Notes                                                                                                                                              |
| ------------- | -------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `playbook_id` | string                     | Yes               | A playbook id from `GET /gtm/playbooks`                                                                                                            |
| `inputs`      | object of string to string | No (default `{}`) | Must match the playbook's inputs. Unknown names, missing required inputs and invalid choices return 422                                            |
| `contact`     | `Contact`                  | Yes               | `id`, `account_id`, `name` and `seniority` are required; `title` and `email` are optional. `account_id` must be the id the brief and draft use     |
| `send_policy` | `SendPolicy`               | No                | Defaults: `max_words` 90, `banned_phrases` `[]`, `human_owned_from` `vp`                                                                           |
| `model`       | `ModelSettings`            | Yes               | `model_platform` (a CAMEL model platform, for example `ollama` or `openai-compatible-model`), `model_type`, optional `api_key`, optional `api_url` |

Example:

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

**Response 202:** a `RunRecord` in state `running` (see the next section for
the shape). `request` holds the saved request without `model.api_key`.

| Status               | When                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------- |
| 202                  | Run stored and started                                                                |
| 200 with `code: 100` | Body fails validation (for example a missing `contact` or an unknown `seniority`)     |
| 404                  | `unknown playbook '<id>'`: no playbook file has this id                               |
| 422                  | `playbook '<id>' is invalid: <file>: <reason>`: the file exists but does not validate |
| 422                  | The playbook requires a capability the Brain does not provide (see below)             |
| 422                  | Inputs do not match the playbook, or `unknown model_platform '<value>'`               |

Nothing is stored when the call returns 404, 422 or a validation error.

### What a run does

1. The Researcher (`scout`) runs with the read-only `fetch_url` tool and
   returns a research brief.
2. Cited web sources that were never opened are removed. See the
   [evidence and citation model](./evidence-and-citation-model.md).
3. The Writer (`outreach`) writes a draft from the brief, with no tools.
4. The draft checks run.
5. On success the run is `completed` and one pending review item is stored in
   the same transaction.

Each agent turn is capped at 20 model iterations by default. Set
`NORTHGTM_GTM_MAX_ITERATIONS` (a positive integer) in the Brain's environment
to change it; an invalid value is ignored with a warning. The runner supports
only a research-brief step followed by a draft step; any other playbook shape
fails the run.

Before anything is stored, the playbook's `requires` is checked against the
capabilities the Brain provides. Today that is only `web_fetch` (the
`fetch_url` tool). A playbook that requires anything else returns 422 with
`playbook '<id>' requires capabilities this host does not provide: <names>
(provided: web_fetch)`.

## `GET /gtm/playbook-runs`

Lists stored runs, newest first.

| Query   | Type              | Default | Notes                                   |
| ------- | ----------------- | ------- | --------------------------------------- |
| `limit` | integer, 1 to 500 | 100     | Out of range returns a validation error |

**Response 200:** an array of `RunRecord`.

## `GET /gtm/playbook-runs/{run_id}`

Reads one run.

**Response 200:** a `RunRecord`.

| Field                      | Type                             | Notes                                                                                                                                                                         |
| -------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                       | string                           | 12 hex characters                                                                                                                                                             |
| `playbook_id`              | string                           |                                                                                                                                                                               |
| `state`                    | `running`, `completed`, `failed` |                                                                                                                                                                               |
| `request`                  | object                           | The start request, without `model.api_key`                                                                                                                                    |
| `result`                   | `PlaybookRun` or `null`          | Set when the playbook finished, completed or failed                                                                                                                           |
| `error`                    | string or `null`                 | Why the run failed outside the playbook, for example an unsupported playbook shape, a crash or a Brain restart. Step failures are in `result.failed_step` and `result.reason` |
| `created_at`, `updated_at` | ISO 8601 date-time               | UTC                                                                                                                                                                           |

`PlaybookRun` fields: `run_id`, `playbook_id`, `playbook_version`, `status`
(`completed` or `failed`), `failed_step`, `reason`, `brief`, `draft`,
`checks`, `review_item`. A failed run has `failed_step` and `reason` and no
`review_item`; it may still carry the `brief` and `draft` produced before the
failure.

Example of a completed run (shortened):

```json
{
  "id": "3f9c2a1b7d4e",
  "playbook_id": "account-outreach",
  "state": "completed",
  "request": {
    "playbook_id": "account-outreach",
    "inputs": { "company_domain": "acme.example", "persona": "Head of RevOps" },
    "...": "..."
  },
  "result": {
    "run_id": "3f9c2a1b7d4e",
    "playbook_id": "account-outreach",
    "playbook_version": 1,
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
        "agent_version": "1",
        "context_versions": { "playbook": "account-outreach@1" },
        "created_at": "2026-12-04T09:30:00Z"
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
      "produced_by": {
        "agent": "outreach",
        "agent_version": "1",
        "context_versions": { "playbook": "account-outreach@1" },
        "created_at": "2026-12-04T09:30:00Z"
      }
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

`result.review_item` is the item as created. Its decision is not updated
here; read decisions from `GET /gtm/review-items`.

| Status | When            |
| ------ | --------------- |
| 200    | Found           |
| 404    | `run not found` |

## `GET /gtm/review-items`

Lists review items, newest first, each with the draft and brief from its run.
At most 200 items are returned; there is no paging.

| Query    | Type                              | Default | Notes                                      |
| -------- | --------------------------------- | ------- | ------------------------------------------ |
| `status` | `pending`, `approved`, `rejected` | all     | Any other value returns a validation error |

**Response 200:** an array of `ReviewItemView`.

| Field        | Type                      | Notes                                                                                  |
| ------------ | ------------------------- | -------------------------------------------------------------------------------------- |
| `run_id`     | string                    |                                                                                        |
| `item`       | `ReviewItem`              | `id`, `action`, `subject_id`, `checks`, `status`, `decided_by`, `decided_at`, `reason` |
| `draft`      | `Draft` or `null`         | From the run result                                                                    |
| `brief`      | `ResearchBrief` or `null` | The checked brief the draft relied on                                                  |
| `created_at` | ISO 8601 date-time        | When the item was queued                                                               |

Example:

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

## `POST /gtm/review-items/{item_id}/approve`

Approves a pending review item for a named reviewer. Nothing is sent.

**Request body** (`ApproveBody`):

| Field      | Type                        | Required | Notes                                                                                                     |
| ---------- | --------------------------- | -------- | --------------------------------------------------------------------------------------------------------- |
| `reviewer` | string, 1 to 200 characters | Yes      | Stored as `decided_by`, with surrounding whitespace removed. Whitespace-only names are a validation error |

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

| Status               | When                                                   |
| -------------------- | ------------------------------------------------------ |
| 200                  | Approved                                               |
| 200 with `code: 100` | `reviewer` missing, empty, only whitespace or too long |
| 404                  | `review item not found`                                |
| 409                  | Already decided, or any check failed                   |

Example 409 when a check failed:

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

Example 409 for a second decision: `"message": "review item '3f9c2a1b7d4e:review' is already approved"`.

## `POST /gtm/review-items/{item_id}/reject`

Rejects a pending review item. A reason is required. Items with failing checks
can be rejected.

**Request body** (`RejectBody`):

| Field      | Type                          | Required | Notes                                                   |
| ---------- | ----------------------------- | -------- | ------------------------------------------------------- |
| `reviewer` | string, 1 to 200 characters   | Yes      | Trimmed; whitespace-only names are a validation error   |
| `reason`   | string, 1 to 2,000 characters | Yes      | Trimmed; whitespace-only reasons are a validation error |

```json
{ "reviewer": "Ana Reviewer", "reason": "Claim c1 has no source." }
```

**Response 200:** the updated `ReviewItem` with `status` `rejected`,
`decided_by`, `decided_at` and `reason` set.

| Status               | When                                                               |
| -------------------- | ------------------------------------------------------------------ |
| 200                  | Rejected                                                           |
| 200 with `code: 100` | `reviewer` or `reason` missing, empty, only whitespace or too long |
| 404                  | `review item not found`                                            |
| 409                  | Already decided                                                    |

## Example session with curl

```bash
BRAIN=http://127.0.0.1:5001
AUTH="X-NorthGTM-Local-Capability: $CAPABILITY"

# Start a run
RUN=$(curl -s -H "$AUTH" -H 'Content-Type: application/json' \
  -d @start-run.json "$BRAIN/gtm/playbook-runs" | jq -r .id)

# Poll until it finishes
curl -s -H "$AUTH" "$BRAIN/gtm/playbook-runs/$RUN" | jq .state

# Read the pending queue and approve
curl -s -H "$AUTH" "$BRAIN/gtm/review-items?status=pending" | jq '.[0].item.id'
curl -s -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"reviewer":"Ana Reviewer"}' \
  "$BRAIN/gtm/review-items/$RUN:review/approve"
```

## Tests

| Area                                                                            | Test                                            |
| ------------------------------------------------------------------------------- | ----------------------------------------------- |
| Full API through a real Brain with a scripted model                             | `backend/tests/e2e_scripted/test_gtm_review.py` |
| Service: runs, unopened sources, API key not stored, bad requests store nothing | `backend/tests/app/gtm/test_service.py`         |
| HTTP layer: invalid playbook files, start-run errors, review body validation    | `backend/tests/app/gtm/test_controller.py`      |
| Store: queueing, final decisions, restart, persistence                          | `backend/tests/app/gtm/test_store.py`           |
| Brain starts without the GTM libraries                                          | `backend/tests/app/gtm/test_router_optional.py` |
| Contract schemas are up to date                                                 | `libs/contracts/tests/test_export.py`           |
