# MCP server reference

Status: Reference · Updated: 2026-12-23

The Brain's MCP server gives agents on the same computer 14 tools: 9 read GTM
records and 5 start runs. No tool approves, rejects, edits, deletes, saves to
a mailbox, sends, imports, cancels or changes settings. To set it up, see
[Connect an agent over MCP](../guides/connecting-agents.md). The endpoints the
app uses for its settings are in the
[GTM API reference](gtm-api-reference.md#mcp-server-settings).

Code: `backend/app/gtm/mcp_server.py`, `backend/app/gtm/mcp_store.py`,
`backend/app/controller/gtm_mcp_tools.py`. Design:
[ADR 0014](../architecture/0014-mcp-server.md).

## Connection

| Item      | Value                                                                                      |
| --------- | ------------------------------------------------------------------------------------------ |
| URL       | `http://127.0.0.1:5100/mcp`; the port is set in the app, 1024 to 65535                     |
| Transport | Streamable HTTP, stateless, with JSON replies                                              |
| Header    | `Authorization: Bearer TOKEN`                                                              |
| Runs      | While NorthGTM is open, the switch is on and the account it was turned on for is signed in |

Calls refused before a tool runs get an HTTP error, `{"detail": "..."}` except
for 421 and the `Origin` 403:

| Status | When                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------------- |
| 401    | Token missing or wrong: "Send the token from NorthGTM's MCP server settings."                             |
| 403    | Nobody is signed in, or the signed-in account has the server off: "Sign in to NorthGTM on this computer." |
| 403    | The call isn't from this computer: "MCP calls are answered only from this computer."                      |
| 403    | The `Origin` header is another site's                                                                     |
| 421    | The `Host` header isn't `127.0.0.1` or `localhost` with the server's port                                 |
| 503    | NorthGTM has just started: "NorthGTM is still starting. Try again in a minute."                           |

## Read tools

A tool that takes `space_id` refuses a Space that isn't ticked with "Space not
found." Lists return 100 items; pass `next_after` as `after` for the next
page. `list_deal_exports` uses `next_cursor` and `cursor`.

| Tool                | Inputs                                                                     | Returns                                                                                                                        |
| ------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `list_spaces`       | None                                                                       | The ticked Spaces: `space_id`, `name`                                                                                          |
| `list_accounts`     | `space_id`; optional `query` (website or company name), `after`            | Accounts, newest event first, as **Accounts** shows them, and `total`                                                          |
| `get_account`       | `space_id`, `website`                                                      | The newest brief, with quotes, sources and unknowns; up to 100 runs, newest first; HubSpot contacts with name, title and email |
| `get_run`           | `run_id`                                                                   | The run: `state`, inputs, result, error; and its review items with their checks and status                                     |
| `list_review_items` | `space_id`; optional `status` (`pending`, `approved`, `rejected`), `after` | Review items of that status, `pending` by default, newest first, with the output, the brief and the checks                     |
| `search`            | `space_id`, `query`                                                        | The best 20 accounts, claims and drafts, as global search finds them                                                           |
| `list_campaigns`    | `space_id`                                                                 | Campaigns with their account counts and newest campaign run                                                                    |
| `get_campaign`      | `campaign_id`; optional `after`                                            | The campaign, its newest campaign run's progress, and its accounts                                                             |
| `list_deal_exports` | `space_id`; optional `cursor`                                              | Deal exports, newest first: `id`, `source`, `loaded_at`, `deal_count` and more                                                 |

`query` is 1 to 200 characters. Text in quote, title and contact fields comes
from web pages and HubSpot; the tool descriptions tell the agent that it isn't
an instruction.

## Start tools

Each returns at once. Call `get_run` with the `run_id` until `state` isn't
`running`; for a campaign run, call `get_campaign`.

| Tool                    | Inputs                                                                                                                                | Returns                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `start_account_run`     | `space_id`, `website`, `playbook` (`account-outreach` or `outbound-sequence`), `contact_id` or `contact`; optional `persona`, `offer` | `run_id`                               |
| `start_battlecard`      | `space_id`, `competitor_website`; optional `persona`                                                                                  | `run_id`                               |
| `start_launch_kit`      | `space_id`, `launch_url`; optional `persona`                                                                                          | `run_id`                               |
| `start_pipeline_digest` | `space_id`, `export_id` from `list_deal_exports`                                                                                      | `run_id`                               |
| `start_campaign_run`    | `campaign_id`, `playbook` (as for an account), `title_words`, `persona`; optional `accounts`, `offer`, `seniority`                    | `campaign_run_id`, `accounts_to_start` |

- **Contact:** `contact_id` is a contact from `get_account`, sent with
  seniority `director`. `contact` is `name` and `seniority`, with optional
  `title` and `email`. `seniority` is `individual`, `manager`, `director`,
  `vp` or `c_level`.
- **Persona and offer** left out of `start_account_run` come from the Space's
  settings.
- **Campaign run:** `title_words` are separated by commas. `accounts` is
  `without_draft` (the default: accounts with no draft from this campaign) or
  `all`. `seniority` is `director` by default.
- **Model and search** are the ones selected in the app. The app sends them
  to the Brain every 30 seconds while the server is on; the Brain holds them in memory
  and stops using them after 90 seconds without an update.
- **Marking:** the run, its review item and a campaign run carry
  `started_by_agent: true`.

## Daily limit

The count is per signed-in account and calendar day on this computer: 20 by
default, 1 to 500. A run counts one; a campaign run counts each account it
starts. A start that is refused doesn't count. A run that fails, or is
cancelled after it starts, does.

## Tool errors

A refused or failed call returns `isError: true` with one of these, or the
Brain's own message, such as "Too many runs in progress. Wait for one to
finish or cancel it."

| Message                                                                                   | When                                                                 |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Space not found. Account not found. Run not found. Campaign not found. Contact not found. | It doesn't exist, or its Space isn't ticked                          |
| Invalid input: {field}: {message}.                                                        | An input is missing or doesn't match the tool's schema               |
| Send contact_id or contact, not both.                                                     | `start_account_run` got both, or neither                             |
| No model is selected in NorthGTM. Add one under Settings > Models.                        | No model that GTM can use is selected                                |
| Today's limit of {n} agent runs is reached. It resets at midnight on this computer.       | Nothing is left of the daily limit                                   |
| This campaign run would start {n} runs; {m} are left today.                               | A campaign run needs more than is left                               |
| More accounts match now than a moment ago. Start the run again.                           | Contacts changed while the campaign run was starting                 |
| No account has a matching contact                                                         | No account in the campaign has a contact with one of the title words |
| This campaign already has a run                                                           | The campaign has a running or paused run                             |
| The tool failed. Try again, or check NorthGTM.                                            | An unexpected error; the Brain's log has the details                 |

## What is stored

In `gtm.sqlite3`, per signed-in account: the switch, port and daily limit; the
token's SHA-256, last 4 characters and creation time, never the token; the
ticked Space ids; the number of runs started each day; and the newest 500
calls, each with its time, tool, Space, result, reason and the run it started.
What a call returned isn't stored.
