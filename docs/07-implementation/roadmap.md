# NorthGTM roadmap

Status: Plan · Updated: 2026-12-23

The order of work. Each phase is built in six stages, from requirements to
review: see [how a phase is built](./phase-process.md). Requirements are in the
[PRD](../04-specs/prd.md);
decisions that block a phase are in [open decisions](./open-decisions.md).
No dates are set. The first release, 1.0.0, was published 2026-12-23 and runs
from source. The first with installers, 1.1.0, was published 2026-12-28.

| Phase | Name                          | Status                         |
| ----- | ----------------------------- | ------------------------------ |
| 0     | Base platform                 | Partial                        |
| 1     | GTM core                      | Released in 1.0.0              |
| 2     | GTM-first UI (first release)  | Built, exit criteria to verify |
| 3     | Research depth                | Accepted; search check open    |
| 3.5   | Quoted claims                 | Accepted 2026-12-11            |
| 3.6   | Large pages                   | Accepted 2026-12-11            |
| 4     | More playbooks                | Accepted 2026-12-15            |
| 4.5   | Edit before approving         | Accepted 2026-12-15            |
| 5     | Sending and automations       | Save to drafts: accepted       |
| 6     | CRM and enrichment connectors | HubSpot import: accepted       |
| 7     | Campaigns                     | Accepted 2026-12-17            |
| 8     | Analyst role                  | Accepted 2026-12-17            |
| 9     | Scheduled runs                | Accepted 2026-12-20            |
| 10    | Long lists                    | Accepted 2026-12-21            |
| 11    | Deleting GTM data             | Accepted 2026-12-22            |
| 12    | MCP server                    | Accepted 2026-12-22            |
| 13    | Installers                    | Accepted 2026-12-25            |
| 14    | The cinematic look            | In progress                    |

## Phase 0: Base platform

**Goal:** a desktop and web baseline that builds, tests and packages on every
OS. **Status:** Partial.

- Desktop app (Windows, macOS, Linux) and web build; Spaces, Sessions, Tasks;
  connectors; automations; 11 UI languages.
- Boundary checks; CI runs every suite.
- Desktop packaging of the GTM libraries.

**Exit criteria**

- Every check and suite passes in CI on the development branch.
- A packaged desktop build on each of the 3 OSes starts the Brain and runs
  `account-outreach` end to end
  ([decision 10](./open-decisions.md#10-desktop-packaging-approach)).

## Phase 1: GTM core

**Goal:** research one account and get an approvable, cited draft. **Status:**
Released in 1.0.0.

- `account-outreach` playbook on a fixed research → draft runner.
- Cited brief with unknowns; five draft checks; Review with approve and reject.
- Accounts and the account page; GET-only page fetch.
- Run cancel, a 600-second run timeout and at most 2 runs at once.
- Engine boundary through `libs/engine`.

**Exit criteria (met)**

- A local model researches an account and the draft reaches Review with
  checks.
- A draft with a failing check can't be approved, in the UI or the Brain.
- `libs/` code reaches CAMEL only through `libs/engine`.

## Phase 2: GTM-first UI (first release)

**Goal:** a new user reaches a reviewed draft from first launch, in a Space
with GTM settings. **Status:** Built, exit criteria to verify: Parts 1 to 4
are built; the criteria below that need a real machine haven't been checked.
Built in four parts from the
[UI build plan](../05-design/ui-build-plan.md); each part ships on its own.

- Part 1: Home; app opens on Home; pending Review count in the sidebar.
  **Built.**
- Part 2: Space GTM settings (ICP, offer, brand voice, send policy); runs,
  accounts and review items scoped to a Space. **Built.**
- Part 3: account Sessions; Researcher and Writer presets. **Built.**
- Part 4: GTM setup on Home (model, GTM Space, first account) and empty
  states for every GTM view. **Built.**

**Exit criteria**

- A fresh start opens on Home.
- A banned phrase set in a Space blocks approval of a draft that uses it; two
  Spaces show different accounts and review items.
- A Session started from an account page reopens from the same page.
- A new user with Ollama running reaches a draft in Review in under 15 minutes
  without leaving onboarding and Home. Not yet verified on a real machine.
- Every part passes the UI build plan's checks in light and dark themes, at
  200% zoom and by keyboard. Not yet verified in a browser.
- Phase 0 exit criteria met.

## Phase 2.5: GTM shell

**Goal:** every agent-platform surface reads and works as a GTM feature; none
is removed. **Status:** Built, exit criteria to verify: all four parts are
built; themes, zoom and keyboard haven't been checked by hand. Mapping:
[platform to GTM map](../05-design/platform-to-gtm-map.md).

- Part A, navigation: the app rail **Home** opens GTM Home; the Session
  sidebar becomes **Agents** with account Sessions first; notifications for a
  draft ready, a run failed and a run cancelled.
- Part B, Sessions: GTM starters on the Session home; Researcher and Writer
  as the default team; **Ask me first** for account Sessions; toolkits that
  can send a message need a person's approval in account Sessions.
- Part C, Settings and Spaces: a **GTM** group in Settings (Space GTM
  settings, **Usage**); Sub Agents shown as **Agent roles**; GTM defaults in
  General; Space folder options under **Advanced**; accounts and pending
  drafts per Space on **All Spaces**.
- Part D, GTM search and activity: global search finds accounts, claims and
  drafts; the account page shows its runs, Sessions and review decisions in
  one list; Review prefills the approver name from the local profile, still
  typed by the person.

**Exit criteria**

- No feature is removed; every surface in the map's Phase 2.5 rows shows its
  GTM version.
- A fresh start and the app rail **Home** both open GTM Home.
- In an account Session, a toolkit action that can send a message waits for
  a person's approval; enforced in the Brain with tests.
- Light and dark themes, 200% zoom and keyboard checks pass for every changed
  surface.

## Phase 3: Research depth

**Goal:** briefs built from search and browsing, not one fetched URL.
**Status:** Planned. Decided by
[decisions 6](./open-decisions.md#6-research-tools-search-api-or-browser) and
[7](./open-decisions.md#7-data-providers-and-enrichment) (2026-12-09). Plan:
[phase 3 plan](./phases/phase-3.md); requirements approved 2026-12-11.

- Search and browser tools for GTM runs.
- Buying signals recorded apart from claims.
- Robots.txt rules and per-site rate limits for every fetch.
- CSV import of accounts.

**Exit criteria**

- A playbook that requires `search` or `browser` runs; every page opened is a
  source and unopened results can't be cited.
- Every fetch obeys robots.txt and a per-site rate limit, with tests.
- A CSV of domains imports into the active Space with every skipped row
  explained.

## Phase 3.5: Quoted claims

**Goal:** a claim counts as supported only when its quote appears on the page
it cites. **Status:** Accepted 2026-12-11. Plan:
[phase-3-5.md](./phases/phase-3-5.md). Closes the open part of FR-2 and
issue 63.

## Phase 3.6: Large pages

**Goal:** research reads the text of pages whose HTML is over 400,000 bytes.
**Status:** Accepted 2026-12-11. Plan: [phase-3-6.md](./phases/phase-3-6.md).
Fixes issue 74.

## Phase 4: More playbooks

**Goal:** playbooks beyond account outreach. **Status:** Built,
tested and reviewed 2026-12-14; accepted by the owner 2026-12-15. Plan: [phase-4.md](./phases/phase-4.md).

- A general step runner for playbook shapes other than research → draft.
- A playbook picker that reads `GET /gtm/playbooks` and a Playbooks library
  view.
- Competitive battlecard, outbound sequence, launch kit.

**Exit criteria**

- Each new playbook runs end to end with the reference local model and sends
  its output to Review with every claim cited.
- The Playbooks view lists only runnable playbooks and starts a run from a
  form built from its inputs.

## Phase 4.5: Edit before approving

**Goal:** a person edits a pending item in **Review** before approving it
(US-14), before Phase 5 lets an approved email leave NorthGTM. **Status:**
Built, tested and reviewed 2026-12-15; accepted by the owner 2026-12-15. Plan:
[phase-4-5.md](./phases/phase-4-5.md).

## Phase 5: Sending and automations

**Goal:** send approved drafts safely, and start runs on a schedule or a
signal. **Status:** Planned. Follows
[decision 5](./open-decisions.md#5-first-sending-channel-and-provider): the
mailbox drafts folder first, then Gmail and Microsoft over OAuth. The
drafts-folder step was built, tested and reviewed 2026-12-15 and accepted by
the owner 2026-12-15: [phase 5 plan](./phases/phase-5.md). Direct sending,
stop-on-reply, bounces, address verification, caps and automations are not
built.

- Send approved drafts through a connected mailbox, or save them to its
  drafts folder first.
- Suppression, unsubscribe, stop-on-reply, address verification, bounce
  handling and send caps.
- Scheduled and signal-driven playbook runs.

**Exit criteria**

- An unapproved draft, or one with a failing check, can't be sent; enforced
  in the Brain with tests.
- Every send records approver, sender and time.
- Every send is checked against a suppression list; a suppressed address is
  never sent to.
- Every email carries an unsubscribe line; an unsubscribe adds the address to
  the suppression list.
- A reply stops any further message to that contact.
- Addresses are verified before the first send; unverifiable ones are blocked.
- Hard bounces are recorded and the address suppressed.
- A per-mailbox daily cap is enforced before any direct send.
- Automated runs put drafts in Review and can't send.

## Phase 6: CRM and enrichment connectors

**Goal:** accounts from the CRM, and optional enrichment. **Status:**
HubSpot import accepted by the owner 2026-12-16; a run with a real HubSpot
account is open. Follows
[decision 8](./open-decisions.md#8-first-crm-integration-target) (HubSpot,
read-only) and [decision 7](./open-decisions.md#7-data-providers-and-enrichment)
(providers as user-keyed connectors). Requirements for the HubSpot import
written 2026-12-15: [phase 6 plan](./phases/phase-6.md); providers moved to a
later phase.

- First CRM connector, read-only import.
- Enrichment providers as connector presets, user-keyed.
- CRM and mailbox state on the Space GTM tab.

**Exit criteria**

- Accounts import from the first CRM into a Space.
- Secrets stay in encrypted per-Space storage and never appear in logs.
- Failed authentication shows a recovery step.
- Provider data appears as cited sources with retrieval time.

## Phase 7: Campaigns

**Goal:** run a playbook over a list of accounts and review it together.
**Status:** Built, tested and reviewed 2026-12-17; accepted by the owner
2026-12-17: [phase 7 plan](./phases/phase-7.md). Linking a Session to a
campaign moved to a later phase (owner, 2026-12-16). Defined by
[decision 4](./open-decisions.md#4-what-a-campaign-is).

- Create a campaign; run a playbook over it; track progress.
- Filter Review by campaign; campaign Sessions.

**Exit criteria**

- A playbook runs for every account in a campaign; one failure doesn't stop
  the others.
- The campaign shows researching, in Review, decided and failed counts.
- Review filters by campaign; a Session links to a campaign.

## Phase 8: Analyst role

**Goal:** pipeline analysis with the same evidence rules. **Status:**
Built, tested and reviewed 2026-12-17; accepted by the owner 2026-12-17:
[phase 8 plan](./phases/phase-8.md). Open until the owner runs them: the digest with
a local model on a real machine, and a HubSpot load with a real account.

- Weekly pipeline digest playbook from a CSV or CRM export.
- Analyst preset in Sessions with terminal and file tools.

**Exit criteria**

- The digest runs end to end with a local model; every figure traces to rows
  in the export.
- The digest goes to Review before it's shared.
- The UI shows "Analyst"; no new worker type.

## Phase 9: Scheduled runs

**Goal:** a HubSpot pipeline digest or a campaign run starts on a schedule
while NorthGTM is open; results go to Review and nothing is sent.
**Status:** Built, tested and reviewed 2026-12-18 to 2026-12-20; accepted by
the owner 2026-12-20: [phase 9 plan](./phases/phase-9.md). Open until the
owner runs them: a scheduled firing on a real machine, and a scheduled digest
with a real HubSpot account.

**Exit criteria**

- Both kinds of schedule start their run with the model selected in the app.
- A time missed while NorthGTM was closed is recorded, not run late.
- Three failures in a row turn a schedule off and say why.

## Phase 10: Long lists

**Goal:** every GTM list, count and search covers every record in a Space,
not the newest 200. **Status:** Accepted by the owner 2026-12-21:
[phase 10 plan](./phases/phase-10.md).

**Exit criteria**

- **Accounts**, the account page, **Review**, **Playbooks** and global
  search show records older than the newest 200.
- **Accounts** has a search box; counts past 200 are exact.

## Phase 11: Deleting GTM data

**Goal:** delete an account, selected accounts, a run, a Space's GTM data,
and records past an age, from the app, with a deletion log. **Status:**
Accepted by the owner 2026-12-22: [phase 11 plan](./phases/phase-11.md).

**Exit criteria**

- Deleted records leave no row and no readable text in the GTM database.
- Each deletion is in the Space's deletion log, without content.

## Phase 12: MCP server

**Goal:** an outside agent on the same computer reads a Space's GTM records
and starts runs over MCP; it can't approve, send or delete. **Status:**
Accepted by the owner 2026-12-22:
[phase 12 plan](./phases/phase-12.md).

**Exit criteria**

- An MCP client connects to the running app with the URL and token from
  **Settings**, reads an account's brief and starts research that reaches
  **Review**.
- Only ticked Spaces are reachable; no tool decides, deletes or sends.

## Phase 13: installers

**Goal:** a person downloads one file, installs NorthGTM and uses it on
Windows, macOS or Ubuntu, with no Docker, terminal or source code.
**Status:** Accepted by the owner 2026-12-25; the second exit criterion is
open:
[phase 13 plan](./phases/phase-13.md).

**Exit criteria**

- Each installer installs, opens and runs `account-outreach` to **Review** on
  its own system in the release workflow.
- A person does the same on a real Windows computer and a real Mac.

## Phase 14: the cinematic look

**Goal:** the app looks like the landing page: a dusk scene around the window,
the work on a plain sheet in front of it, and Review usable without scrolling
to **Approve**.
**Status:** Requirements, design and architecture approved 2026-12-29;
built, tested and reviewed 2026-12-29, all 4 findings fixed; docs step
done, waiting for acceptance: [phase 14 plan](./phases/phase-14.md).

**Exit criteria**

- Every page, action and setting of 1.1.0 is still there.
- Text is readable on the scene and the sheet in every theme (WCAG 2.2 AA).
- All five playbooks' output is reviewed in the app at 1,440 × 810 and
  1,100 × 700.
- The installers workflow passes on Windows, both Macs and Ubuntu.

## Not yet in a phase

| Item                                                  | Constraint     | Status                                                         |
| ----------------------------------------------------- | -------------- | -------------------------------------------------------------- |
| Edit a draft before approving                         | Before Phase 5 | Phase 4.5: accepted 2026-12-15 ([plan](./phases/phase-4-5.md)) |
| Reviewer from the signed-in user                      | —              | Planned                                                        |
| GTM run cancel, timeout and concurrency cap           | Before Phase 7 | Built                                                          |
| Data retention and deletion for GTM records           | —              | Phase 11: accepted 2026-12-22 ([plan](./phases/phase-11.md))   |
| Server-side query for Accounts and Review (200 items) | —              | Phase 10: accepted 2026-12-21 ([plan](./phases/phase-10.md))   |
| GTM in the web build (`/gtm` hidden; API returns 503) | —              | Planned                                                        |
| Remove `camel-ai` from `server/`                      | —              | Built 2026-12-23                                               |
| MCP server                                            | After Phase 6  | Phase 12: accepted 2026-12-22 ([plan](./phases/phase-12.md))   |

## Structure track (ADR 0001)

Repository changes that run alongside product work. Details in
[ADR 0001](../architecture/0001-repository-structure.md).

| ADR phase | Scope                                                                          | Status  |
| --------- | ------------------------------------------------------------------------------ | ------- |
| 0, 1      | Lockfile and CI; new code in `libs/`, `content/`, `src/features/gtm`           | Done    |
| A         | Boundary checks with shrinking baselines; misplaced files moved                | Done    |
| B         | npm and uv workspaces; extract `shared`, `ui`, `i18n`; generated API types     | Next    |
| C         | Break remaining cycles; extract `libs/toolkits`                                | Planned |
| D         | Move `electron/`, `backend/`, `server/` into `apps/` and `services/` in one PR | Planned |

Phase D is high risk: merge it when few branches are open. It doesn't block
the first release.
