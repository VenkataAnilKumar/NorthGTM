# ADR 0014: MCP server

- **Status:** Accepted (2026-12-22)
- **Date:** 2026-12-22
- **Deciders:** project owner
- **Scope:** an MCP server in the Brain for outside agents on the same
  computer, its settings and call log, the app's part (settings page,
  marking, the runtime it hands the Brain). Plan:
  [Phase 12](../07-implementation/phases/phase-12.md).

## Context

- The Brain is one uvicorn process (`main:api`) that the desktop app starts
  on the first free port from 5001 to 5050 (`electron/main/init.ts`
  `startBackend`) and stops when the last window closes. Its `/gtm` API
  needs the app's per-start capability (`app/auth/local_control.py`).
- A run start carries `ModelSettings`; the Brain never stores the model
  key. Campaign runs keep it in memory while they run; scheduled firings
  get it from the open app (`GtmScheduleRunner`, `resolveModelSettings`,
  which reads the signed-in account's providers from the local server).
- Stored mailbox and HubSpot secrets are scoped by an account digest the
  app computes: SHA-256 of `northgtm-account:` and the signed-in user id
  or email (`workspaceBundleAccountScopeDigest`).
- Spaces live on the local server; the Brain knows only Space ids.
- `mcp` 1.27.0 (MIT) is installed through `camel-ai`. Its `FastMCP` builds
  a Streamable HTTP ASGI app with `TransportSecuritySettings` for `Host`
  and `Origin`. A spike in the scratchpad ran a second `uvicorn.Server`
  (0.46.0) in a running event loop with its `capture_signals` replaced by
  a no-op, served a `FastMCP` app on `127.0.0.1`, and the `mcp` client
  listed and called a tool; a foreign `Origin` got 403, a foreign `Host`
  421, and the server stopped cleanly. A `FastMCP` session manager runs
  once, so each start needs a new app.

## Decision

### Where it runs

The Brain serves MCP itself, on a second `uvicorn.Server` in its own event
loop, bound to `127.0.0.1` on the port from the settings (default 5100,
outside the Brain's 5001 to 5050 and the app's other ports). A subclass
makes `capture_signals` a no-op so the Brain keeps its own signal handling.
`app/gtm/mcp_server.py` holds one `McpServer` that starts, stops and
restarts on a port change; each start builds a new `FastMCP` app with
`stateless_http=True` and `json_response=True`, path `/mcp`. It binds the
socket itself and hands it to uvicorn, so a port in use (`OSError` on
bind) sets its status to `port_in_use`; `starting` and `running` are the
other states. The next runtime tries the port again, also when the server
ended by itself. The socket has `SO_REUSEADDR` except on Windows, so a
restart isn't refused for connections still closing.

### Who may call

An ASGI middleware in front of the MCP app checks, in order, and answers
without reaching a tool:

1. The client address is loopback, else 403.
2. A fresh runtime (below) exists and its account's settings are on. Before
   the first runtime since the Brain started: 503 "NorthGTM is still
   starting. Try again in a minute." When it lapsed, or names an account
   whose settings are off: 403 "Sign in to NorthGTM on this computer."
3. `Authorization: Bearer <token>`: SHA-256 of the token equals the stored
   hash (`hmac.compare_digest`), else 401.

Then `TransportSecuritySettings` refuses a `Host` other than
`127.0.0.1:<port>` or `localhost:<port>` (421) and an `Origin` other than
`http://127.0.0.1:<port>` or `http://localhost:<port>` (403); requests
without `Origin`, as agents send, pass.

The token is 32 random bytes from `secrets.token_urlsafe(32)`. Only its
SHA-256 and last 4 characters are stored. The Brain returns it once, in the
reply that creates it.

### The runtime the app hands over

The Brain can't ask the app for anything, so the app tells it. A new
desktop-only component, `GtmMcpRuntime`, mounted beside
`GtmScheduleRunner`, sends `PUT /gtm/mcp/runtime` with:

- `account_scope_digest` of the signed-in account;
- the active Spaces, `{id, name}`, from the Space store (archived and
  legacy left out);
- `model` from `resolveModelSettings()` and `search` from the search
  settings, or null; only while that account's MCP server is on.

It sends at sign-in, when the model, search or Spaces change, and every 30
seconds. The Brain holds it in memory only; a runtime older than 90 seconds
counts as none. On each runtime the Brain unticks Spaces missing from its
list, so an archived Space comes back unticked. Signing out sends
`DELETE /gtm/mcp/runtime`. At Brain
start, before any runtime, the server starts on the port of the most
recently updated settings row that is on, so an agent's URL keeps working
and gets the 503 above rather than a refused connection. After that it
follows the runtime's account: it runs while that account's settings are on
and stops when they're off. Without a runtime (signed out, or lapsed) it
keeps running, so agents get the 403 above.

### Store

New tables in `gtm.sqlite3`, read and written by `app/gtm/mcp_store.py`:

| Table              | Columns                                                                                                                                                                            |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gtm_mcp_settings` | `account_scope_digest` (key), `enabled`, `port`, `daily_limit`, `token_sha256`, `token_last4`, `token_created_at`, `updated_at`                                                    |
| `gtm_mcp_spaces`   | `account_scope_digest`, `space_id`; key on both                                                                                                                                    |
| `gtm_mcp_calls`    | `id`, `account_scope_digest`, `at`, `tool`, `space_id` (null when the call names none), `result` (`ok`, `refused`, `failed`), `reason`, `run_id`, `campaign_run_id`, `campaign_id` |
| `gtm_mcp_usage`    | `account_scope_digest`, `day` (`YYYY-MM-DD` in this computer's time zone), `runs`; key on both                                                                                     |

`playbook_runs` and `gtm_campaign_runs` gain `started_by_agent INTEGER NOT
NULL DEFAULT 0`, added as Phase 9 added `schedule_name`. A campaign run's
runs inherit it. `RunRecord`, review views, account rows and campaign runs
return `started_by_agent`.

`gtm_mcp_spaces` and `gtm_mcp_calls` have `space_id`, so Phase 11's Space
delete, which deletes from every table with that column, removes a deleted
Space's tick and log lines with no change. Each call-log insert deletes the
account's lines past the newest 500 in the same transaction.

### Tools

`app/controller/gtm_mcp_tools.py` registers the 14 tools of the design on
each new `FastMCP` app. Each calls the `/gtm` handler the app uses and
returns its models (`AccountRow`, `RunRecord`, `ReviewItemView`,
`SearchResults`, campaign and deal export models), so an agent sees what
the app shows (X-4) and gets the Brain's own refusals word for word. A
wrapper on every tool:

- resolves `space_id` against the ticked Spaces that are in the runtime's
  active list; a run, campaign or export is resolved through its own
  `space_id`; anything else is "Space not found.";
- writes one call-log line with the result and, for a start, the run id,
  or the campaign run and campaign ids; inputs other than ids aren't kept;
- turns the handlers' `HTTPException`s into tool errors with their
  messages: refused below 500, failed otherwise. An unexpected error is
  logged in the Brain and the agent reads "The tool failed. Try again, or
  check NorthGTM."

`FastMCP` puts "Error executing tool …" before a tool's error; a subclass
of it returns the error text as written, as the design requires. Arguments
that don't match a tool's schema, which `FastMCP` refuses before the tool
runs, come back as "Invalid input: {field}: {message}." and get a refused
call-log line with no Space.

Start tools build a `StartRunRequest` with the runtime's `model` and
`search`, map `website`, `offer`, `competitor_website` and `export_id` to
the playbook inputs, and call `start_run_async` or `campaigns.start` with a
new `started_by_agent=True` argument. The error mapping of
`POST /gtm/playbook-runs` and of a campaign run start moved into
`run_start_error` and `campaign_start_error`, shared by the endpoints and
the tools. `start_campaign_run` also takes `persona` (required), `offer`
and `seniority` (director by default), as **Run campaign** does; its
accounts to start are the campaign preview's matches. Any reserved beyond
the run's total are given back, and if more match by the time the run is
stored, nothing starts and the agent reads "More accounts match now than a
moment ago. Start the run again." With no runtime model they refuse
before anything else. The daily limit is checked and reserved in one
`BEGIN IMMEDIATE` on `gtm_mcp_usage` (one run, or the campaign run's
accounts to start), and given back to the same account and day if the start
is refused. After any other error it stays counted, because the run may
already be stored. A call-log line that can't be written is only logged in
the Brain; the agent still gets the tool's answer.

### Endpoints for the app

In `app/controller/gtm_mcp_controller.py`, under the existing
local-control capability, each taking the signed-in account's digest:

| Endpoint               | Does                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------ |
| `GET /gtm/mcp`         | Settings, ticked Spaces, token's last 4 and created time, today's use, server status |
| `PUT /gtm/mcp`         | `enabled`, `port` (1024 to 65535), `daily_limit` (1 to 500); applies to the server   |
| `POST /gtm/mcp/token`  | Creates or replaces the token; the reply holds it, once                              |
| `PUT /gtm/mcp/spaces`  | The ticked Space ids                                                                 |
| `PUT /gtm/mcp/runtime` | The runtime above; `DELETE` clears it                                                |
| `GET /gtm/mcp/calls`   | The call log, newest first, `after` and `limit` (1 to 100)                           |

### The app

- **`src/features/gtm/mcp.ts`:** the API calls, the call-log hook and a
  settings-changed event.
- **`GtmMcpSettings.tsx`:** the page of the design, a new
  `SettingsGtmSections.mcp` and Settings section id `gtm-mcp` after
  **Usage**.
- **`GtmMcpRuntime.tsx`:** the runtime sender above, desktop only. It sends
  nothing until the Space store has loaded the account's Spaces
  (`hydratedOwnerId`), since the Brain unticks Spaces missing from the
  list. Search settings fire a changed event so it sends again.
- **Marking:** the account page, Activity, run page, campaign page, Review
  and run notices read `started_by_agent`.

### Build order

1. Brain store, tables and columns; `McpServer`; middleware; endpoints.
2. Tools and the call log; Brain tests with the `mcp` client.
3. App: API, runtime sender, settings page, marking, i18n.

## Options rejected

- **MCP on the Brain's own port:** the port moves between starts, which
  breaks a copied URL; and the `/gtm` capability check would need an
  exception.
- **An MCP server in Electron's main process** with the Node SDK: a new
  dependency, and every tool would call the Brain over HTTP anyway.
- **The stdio transport:** needs a command on the agent's `PATH` (owner
  answer).
- **Queueing starts until the app supplies a model:** an agent would wait
  on a poll loop; the runtime push gives the same model with no wait.
- **Storing the model key encrypted for MCP runs:** the Brain never stores
  the model key.
- **`FastMCP`'s `token_verifier`:** it expects OAuth authorization-server
  metadata; a bearer check in middleware is enough on loopback.
- **MCP sessions (`stateless_http=False`):** no tool needs server-pushed
  messages, and stateless calls end with each request, so turning the
  server off leaves nothing open.

## Risks

- **The model key stays in Brain memory** for as long as the app is open
  with the MCP server on, refreshed every 30 seconds, not only while a run
  goes. It never reaches disk, a log or a reply.
- **The `capture_signals` override** depends on uvicorn's `Server` shape;
  a test starts and stops the server so an upgrade that breaks it fails
  CI.
- **Programs running as the same user** can read the token from an agent's
  config file, as with any local token. The guide says so.
- **A run deleted later** leaves its id in the call log; **Open run** then
  shows the run page's not-found state.
- **Contacts with emails go to the agent** (owner decision), and from there
  to its model provider. The guide says so.
