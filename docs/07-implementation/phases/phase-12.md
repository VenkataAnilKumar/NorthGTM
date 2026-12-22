# Phase 12 plan: MCP server

Status: Requirements written and reviewed 2026-12-22, waiting for owner approval · Updated: 2026-12-22

Phase 12 lets an outside agent, such as Claude Desktop, Claude Code or
Cursor on the same computer, read a Space's GTM records and start runs in
NorthGTM over the Model Context Protocol (MCP). Drafts it causes go to
**Review** for a person, as now; it can't approve, send or delete. It follows
the [six stages](../phase-process.md).

## 1. Requirements

Today the Brain's `/gtm` API answers only the desktop app: each call needs
the capability the app generates at start-up and gives only to its own
renderer, from a loopback address
([Authentication](../../06-technical/gtm-api-reference.md#authentication)).
Runs carry the model settings the app sends with each start; the Brain never
stores the model key. Scheduled runs (Phase 9) get the model selected in the
app at the moment they fire. The Brain runs only while NorthGTM is open.

The `mcp` Python package (1.27.0, MIT licence) is already installed with the
Brain, through `camel-ai`, `mcp-server-fetch` and `mcp-simple-arxiv`, so the phase adds no
dependency. Sessions already use MCP as a client (**Settings** >
**Connectors**); this phase adds the server side, for GTM only.

What an agent can reach, per allowed Space:

| Records                | Today in the app                                |
| ---------------------- | ----------------------------------------------- |
| Accounts               | **Accounts**, with search (Phase 10)            |
| Briefs and claims      | Account page: claims, quotes, sources, unknowns |
| Drafts and checks      | **Review** and the account page                 |
| Contacts               | Account page **Contacts**: name, title, email   |
| Campaigns              | **Campaigns** and a campaign's page             |
| Deal exports, digests  | **Deals** and digest runs                       |
| Runs of every playbook | **Playbooks** and run pages                     |

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Source                                           |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| X-1  | **Settings** has an **MCP server** section, desktop app only, off by default. Turning it on serves MCP over Streamable HTTP at a URL on `127.0.0.1`, shown with a **Copy** button, while NorthGTM is open. The URL keeps the same port across restarts; if that port is in use when NorthGTM starts, the section says so, names the port, and lets the person choose another from 1024 to 65535. Turning it off stops answering at once, ending open connections. The setting is kept across restarts.                                                                                                                                                          | Owner 2026-12-22                                 |
| X-2  | Each call needs a token NorthGTM generates, of at least 32 random bytes, sent as `Authorization: Bearer`. The token is shown in full only when it's created, with **Copy**; after that only its last 4 characters show. **New token** replaces it and the old one stops working at once. Calls without the token, with a wrong one, from a non-loopback address, with a `Host` other than the URL's, or with an `Origin` header that isn't the URL's own (a web page's request) are refused and change nothing. The token is never written to a log, an error message, the call log (X-11) or an export.                                                        | Owner 2026-12-22; MCP spec (DNS rebinding)       |
| X-3  | The section lists the active Spaces with a tick each; none are ticked at first. An agent sees and acts only in ticked Spaces. A Space that is unticked, archived, legacy or deleted is refused as not found. No Space is never reachable.                                                                                                                                                                                                                                                                                                                                                                                                                       | Owner 2026-12-22                                 |
| X-4  | **Read tools**, each for one allowed Space: list the allowed Spaces; list accounts 100 at a time, newest first, with search by website or company name, as **Accounts** does (Phase 10); an account's newest brief (claims with quotes, source URLs and when each page was opened, unknowns), its runs and its contacts (name, title, email); a run of any playbook with its state, output, draft and checks; review items by status, 100 at a time; search, as global search does; campaigns and a campaign's accounts and run progress; deal exports and a digest's figures. Each returns what the matching app view shows, and nothing the app doesn't show. | Owner 2026-12-22                                 |
| X-5  | **Start tools**: start **Account research and outreach draft** or **Outbound sequence** for one account (website, persona, offer and a contact: one of the account's HubSpot contacts or a typed name, title, email and seniority); **Competitive battlecard**; **Launch kit**; **Pipeline digest** of a deal export; and a campaign run (playbook, title words, new or all accounts, as Phase 7 and Phase 9). Each validates as **Research account** or **Run playbook** does, returns the run or campaign run id, and the agent polls a read tool for the result. Drafts and digests go to **Review** as **Pending**.                                         | Owner 2026-12-22                                 |
| X-6  | A run an agent starts uses the model and the search selected in NorthGTM when it starts, as a scheduled run does. The open app supplies the model key; the Brain doesn't store it. With no model selected, a model that can't be used, or NorthGTM still starting, the tool says so and starts nothing.                                                                                                                                                                                                                                                                                                                                                         | Owner 2026-12-22                                 |
| X-7  | **Daily limit**: the section sets how many runs agents may start per calendar day on this computer, default 20, from 1 to 500. A campaign run counts each account it will start, and is refused if they exceed what's left today, so a campaign run of more accounts than the limit can't be started by an agent. Past the limit, start tools say so and start nothing. The existing limits still apply: 2 runs researching at once, and a campaign run leaves one free (Phase 7).                                                                                                                                                                              | Owner 2026-12-22                                 |
| X-8  | Runs, drafts and campaign runs an agent started show **Started by an MCP agent** on the account page, the run page, the campaign page and in **Review**. The draft checks, Approve and everything else stay the same.                                                                                                                                                                                                                                                                                                                                                                                                                                           | Owner 2026-12-22                                 |
| X-9  | No tool approves, rejects, edits, deletes, saves to drafts, sends, changes settings, imports, connects a mailbox or HubSpot, or cancels a run. No tool returns the mailbox password, the HubSpot key, the model key or the MCP token.                                                                                                                                                                                                                                                                                                                                                                                                                           | CLAUDE.md "Never send"; owner 2026-12-22         |
| X-10 | Text that came from web pages (claims' quotes, page titles) and from HubSpot is returned in named data fields, with its source, never inside the tool's own instructions or descriptions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Prompt injection                                 |
| X-11 | **Call log**: the section lists the newest 500 tool calls, newest first: time, tool, Space, result (**OK**, **Refused** with the reason, **Failed**) and, for a start tool, the run or campaign run id. It holds no data the tool returned and no input text but ids. Deleting a Space (Phase 11, D-5) deletes its lines.                                                                                                                                                                                                                                                                                                                                       | Owner 2026-12-22                                 |
| X-12 | A connected agent reads the same records the app shows at the same time: a run it started appears on **Accounts**, **Home** and in **Review** within their refresh time, and run notifications fire as for any run.                                                                                                                                                                                                                                                                                                                                                                                                                                             | Phases 2.5, 10                                   |
| X-13 | The section's settings (switch, token, ticked Spaces, port, daily limit) belong to the account signed in to NorthGTM. While nobody is signed in, or another account is, every call is refused and the other account's settings don't apply.                                                                                                                                                                                                                                                                                                                                                                                                                     | Phase 11 review (one computer, several accounts) |

### Not in Phase 12

- Agents on another computer, or any address but `127.0.0.1`.
- Signing in with OAuth, or more than one token.
- MCP resources, prompts or notifications pushed to the agent; agents poll.
- The stdio transport.
- Tools for Sessions, schedules, the suppression list or settings.
- The web build.

### Exit criteria

- Brain tests: X-2's refusals (no token, wrong token, replaced token,
  non-loopback, wrong `Host`, a web page's `Origin`); X-13 signed out and
  another account; X-3 for unticked, archived and deleted Spaces and No
  Space; each X-4 tool against seeded records; X-5's starts and
  validation; X-6 with no model; X-7 at the limit and a campaign over it;
  X-9 that no tool changes a decision or returns a secret; X-11's lines.
- App tests: the **MCP server** section's switch, token, Spaces, daily limit
  and call log, and **Started by an MCP agent**, with the Brain mocked.
- In the app: the MCP Python client from the `mcp` package connects to the
  running app, lists tools, reads an account's brief and starts research
  that reaches **Review**; in light and dark themes, at 200% zoom, by
  keyboard and in German.
- Owner check: Claude Desktop or Claude Code on a real machine connects with
  the copied URL and token.
- Earlier phases' tests pass unchanged.

### Owner decisions (2026-12-22)

- An agent can read and start runs. It can't approve, reject, edit, delete
  or save to drafts.
- It connects with a local URL and a token, from a **Settings** section
  that is off by default.
- It sees only the Spaces ticked in that section.
- It sees contacts in full, emails included.
- Its runs use the model selected in the app when they start.
- Agents have a daily run limit.
- Runs and drafts it started are marked.
- A call log lists what agents did, without the data returned.

### Review of the requirements (2026-12-22)

Checked against the code:

- **The Brain's port moves (now X-1).** The app starts the Brain on the
  first free port from 5001 to 5050 (`electron/main/init.ts`
  `startBackend`), so a URL copied into an agent's config could stop
  working after a restart. X-1 now keeps one port and says when it's taken.
- **Web pages can reach `127.0.0.1` (now X-2).** The MCP spec requires
  servers to check `Origin` against DNS rebinding. The installed `mcp`
  package has `TransportSecuritySettings` (`allowed_hosts`,
  `allowed_origins`) for it.
- **Model and search (now X-6).** Scheduled runs take the model and the
  search selected now from the open app (`GtmScheduleRunner`,
  `resolveModelSettings`, which reads the signed-in account's providers
  from the local server). An MCP call reaches the Brain, which has no way
  to ask the app today; the architecture stage has to add one. Closing
  NorthGTM's last window quits it (`window-all-closed`), so the app is
  open whenever the Brain is.
- **Several accounts on one computer (new X-13).** Stored mailbox and
  HubSpot secrets are already scoped to the signed-in account
  (`account_scope_digest`); MCP settings and ticked Spaces need the same,
  and the model comes from the signed-in account.
- **Archived Spaces and Space names (X-3, X-4).** Spaces live on the local
  server; the Brain knows only Space ids. The app has to give the Brain
  the ticked Spaces with their names and drop archived ones.
- **Campaign runs (X-5, X-7).** The Brain's campaign run takes `all` or
  `without_draft` accounts and leaves one slot (`campaigns.py`). A campaign
  holds up to 1,000 accounts and the daily limit is at most 500, so X-7
  says a larger campaign run can't be started by an agent.
- **Notifications (X-12)** need no change: `GtmRunNotifications` polls the
  newest runs of every Space, so runs an agent started notify too.
