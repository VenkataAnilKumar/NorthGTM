# Review log

Status: Current · Updated: 2026-12-29

Dated record of work done, what was checked, and every known mismatch between
the docs and the code. Newest entries last. Product docs link here instead of
carrying review notes themselves.

## Open issues

Code that doesn't match the product intent yet.

| #   | Issue                                                                                                                                                                                                                                                                                                                                                                                                   | Where                                                                                  | Needs                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 1   | GTM works only in the desktop app. In the web build `/gtm` returns 503 because local-control auth isn't configured.                                                                                                                                                                                                                                                                                     | `backend/app/controller/gtm_controller.py`                                             | Web auth for `/gtm`                                       |
| 8   | Validation errors return HTTP 200 with `{code: 100}` instead of 422.                                                                                                                                                                                                                                                                                                                                    | App-wide `RequestValidationError` handler                                              | App-wide change                                           |
| 18  | `backend/app/gtm/service.py` imports CAMEL to build the model; the import contract covers `libs/` only.                                                                                                                                                                                                                                                                                                 | `backend/app/gtm/service.py`                                                           | Model construction behind `libs/engine`                   |
| 19  | "Supported" means the claim cites a page the agent opened, not that the page says it.                                                                                                                                                                                                                                                                                                                   | `libs/gtm` evidence                                                                    | Excerpt check or rename; accuracy audit                   |
| 20  | Provenance has no model identity; fetched pages aren't saved.                                                                                                                                                                                                                                                                                                                                           | `libs/gtm`, `backend/app/gtm/fetch_tool.py`                                            | Provenance and snapshot fields                            |
| 21  | Search toolkit needs Google or Querit keys or a cloud proxy; Exa is listed in server settings but disabled in code.                                                                                                                                                                                                                                                                                     | `backend/app` toolkits                                                                 | Config cleanup                                            |
| 22  | GitHub toolkit reads `GITHUB_ACCESS_TOKEN`; server settings name `GITHUB_TOKEN`.                                                                                                                                                                                                                                                                                                                        | `backend/app` toolkits, `server/`                                                      | One name                                                  |
| 23  | Sign-up (`/api/v1/register`) and `/api/v1/login-by_stack` call endpoints `server/` doesn't have. `/v1/tasks` returns 501.                                                                                                                                                                                                                                                                               | `src/api`, `server/`                                                                   | Remove or implement                                       |
| 24  | `GET /gtm/playbooks` exists but the UI hard-codes the playbook id.                                                                                                                                                                                                                                                                                                                                      | `src/features/gtm`                                                                     | Playbook picker (Phase 4)                                 |
| 25  | `SECURITY.md` has no agent or GTM scope.                                                                                                                                                                                                                                                                                                                                                                | `SECURITY.md`                                                                          | Add scope and links                                       |
| 29  | Provenance records the agent id, not the step; `created_at` is the run start.                                                                                                                                                                                                                                                                                                                           | `libs/gtm` runner                                                                      | Per-output timestamps                                     |
| 30  | Token use per run is returned by `libs/engine` but not stored, so cost per run can't be measured.                                                                                                                                                                                                                                                                                                       | `libs/engine`, `backend/app/gtm`                                                       | Store usage                                               |
| 36  | Arabic ships as a locale but there is no document-level right-to-left handling.                                                                                                                                                                                                                                                                                                                         | `src/`                                                                                 | RTL support                                               |
| 38  | `POSTGRES_PASSWORD` defaults to `123456` (PostgreSQL is on loopback only).                                                                                                                                                                                                                                                                                                                              | `server/docker-compose.yml`                                                            | Require it, or generate one                               |
| 41  | The pending Review count shows on the GTM sidebar's **Review** tab only, not on the Session sidebar's **GTM** tab.                                                                                                                                                                                                                                                                                      | `src/components/Home/HomeSidebar.tsx`                                                  | Count on the GTM tab                                      |
| 43  | The app loads `GET /gtm/session-links` once without filters, so it sees only the newest 500 links.                                                                                                                                                                                                                                                                                                      | `src/store/sessionLinkStore.ts`                                                        | Per-account or paged query                                |
| 44  | Once **Search** is removed from a Researcher agent, it can't be added back by hand in **Add agent**.                                                                                                                                                                                                                                                                                                    | `src/components/AddWorker`, `src/lib/agentRolePresets.ts`                              | List local toolkits in the picker                         |
| 46  | No Space runs without a company domain aren't listed in the No Space group, so they can't be moved.                                                                                                                                                                                                                                                                                                     | `src/features/gtm/components/NoSpaceGroup.tsx`                                         | List or move them by run                                  |
| 47  | An archived Space's GTM settings are read-only in the UI only; `PUT /gtm/spaces/{space_id}/settings` and the move endpoint accept any Space id.                                                                                                                                                                                                                                                         | `backend/app/controller/gtm_controller.py`                                             | Space status check in the Brain                           |
| 48  | The Researcher Session preset has only the Search toolkit: custom workers have no browser or fetch toolkit to pick.                                                                                                                                                                                                                                                                                     | `src/lib/agentRolePresets.ts`, `backend/app/agent`                                     | Browser or fetch toolkit for custom workers               |
| 49  | `docs/design-system/design.md` doesn't document `HomeHubEmptyState`'s new props: `description`, `actionVariant`, the second action, the focusable heading (`headingLevel`, `headingRef`) and the `announce` switch for `role="status"`.                                                                                                                                                                 | `docs/design-system/design.md`, `src/components/Home/components/HomeHubEmptyState.tsx` | Design contract owner to add them                         |
| 63  | With a small local model (qwen2.5 3B), a brief can restate the Space's target companies or the persona as facts about the account, and invent signals from the run's inputs, each citing the homepage; a draft can present the prospect's integrations as part of the offer. All checks still pass, so only the reviewer catches it. In 5 Phase 3 runs the 3B model never called search or the browser. | `libs/gtm/src/northgtm_gtm/runner.py`, agent prompts                                   | Local-model evals; check claims against the page          |
| 66  | The shared Input primitive shows keyboard focus with a 1px ring and no offset; `docs/design-system/design.md` section 9 asks for a 2px ring with a 2px offset. It applies to every text field, such as **Reviewing as**.                                                                                                                                                                                | `src/components/ui/input.tsx`                                                          | Design contract owner to decide                           |
| 67  | At 200% zoom, **Settings** > **General** squeezes each row's description beside its control, so "Language for the app interface." wraps one word per line.                                                                                                                                                                                                                                              | `src/components/Settings/General/index.tsx`                                            | Stack the control under the text when narrow              |
| 68  | Phase 3 exit criterion open: no run here opened a page found by search, because qwen2.5 3B never called the tool and 7B timed out on CPU. To be checked on a real machine with a 7B-or-larger local model (owner decision 2026-12-11).                                                                                                                                                                  | Phase 3 plan, test section                                                             | Run on a real machine                                     |
| 69  | The UI and the Brain normalize domains differently for a few Unicode names (ß, ς, zero-width joiners): the UI uses UTS 46, Python IDNA 2003. An imported `straße.de` and a run on it show as two rows.                                                                                                                                                                                                  | `src/features/gtm/accounts.ts`, `libs/gtm/src/northgtm_gtm/account_import.py`          | One rule on both sides, with shared cases                 |
| 70  | A cancelled or timed-out run's tool thread can still sleep for its request slot (up to 30 s) and then open the page.                                                                                                                                                                                                                                                                                    | `backend/app/gtm/site_rules.py`                                                        | Check a per-run cancel flag before sleeping               |
| 71  | **Search** settings show "Google Search is enabled by default. No API key required." in the local app, where Google needs a key.                                                                                                                                                                                                                                                                        | `SearchSettingsPanel.tsx`                                                              | Show it only where the hosted default exists              |
| 72  | With no Space selected, every Accounts refresh also loads every Space's imported accounts.                                                                                                                                                                                                                                                                                                              | `src/features/gtm/hooks.ts`                                                            | Load them only on Accounts                                |
| 73  | The shared **Save Changes** button is title case; the design system uses sentence case.                                                                                                                                                                                                                                                                                                                 | Settings locale key                                                                    | Change the shared key and check every screen that uses it |
| 77  | A launch kit records the model and prompt version of its slides call only; its email and one-pager come from two earlier calls.                                                                                                                                                                                                                                                                         | `libs/gtm/src/northgtm_gtm/runner.py`                                                  | Record each piece's call                                  |
| 78  | A finished sequence, battlecard or launch-kit run shows the notice "Draft ready for review".                                                                                                                                                                                                                                                                                                            | `src/features/gtm/runNotifications.ts`                                                 | Wording per kind                                          |

Docs still to write: threat model, data inventory, audit trail spec, secrets
management, responsible web research policy (before Phase 3), playbook
authoring guide (before Phase 4), sending and deliverability spec (before
Phase 5), launch plan, pricing and packaging, metrics and event spec. The risk
register lives in the [market assessment](../03-market/market-assessment.md).

## 2026-12-06: product documentation set

**Done.** Moved the product docs into numbered areas (01 to 07 plus guides),
added the [docs index](../README.md), and wrote the brand, product, market,
spec, technical and planning docs and five user guides.

**Checked.** Written from the GTM code and the English locale strings.
Prettier, markdownlint, `git diff --check` and relative links pass.

**Not checked.** No doc was tested against a running desktop app. Competitor
facts come from vendor pages and press, not hands-on trials.

Found 16 mismatches between docs and code; 12 were fixed in the next entry.
The rest are in [Open issues](#open-issues).

## 2026-12-06: feature map

**Done.** Mapped 24 GTM capability areas from vendor research against the
code. Found the toolkit, sign-up and playbook issues now listed as open issues
21 to 24, and platform features missing from the catalogue (Slack triggers,
permission presets, Git checkpoints, run fork, memory pin, Codex sign-in),
since added.

## 2026-12-06: GTM fixes

**Done.**

- `NORTHGTM_GTM_MAX_ITERATIONS` sets the GTM agent turn cap (default 20).
- GTM uses the model marked default in **Settings** > **Models**, else the
  first valid one.
- Accounts refresh every 15 seconds when idle, on window focus, and every 3
  seconds while a run is researching.
- Brain errors show as short readable messages, never raw JSON.
- `crm`, `file` and `human` sources are dropped and recorded as unknowns until
  a tool can verify them.
- The fetch tool records the requested and final URL after a redirect; every
  hop passes the address guard.
- Drafts record `produced_by` provenance, like the brief.
- Playbooks declare capabilities (`web_fetch`); a run that needs a missing
  capability gets 422 before anything is stored.
- An invalid playbook file is skipped with a warning.
- The Accounts column is "Sources" in all 11 languages.
- A reviewer name or reason of only spaces is a validation error.
- Postgres and Redis publish on `127.0.0.1` only; the password comes from
  `POSTGRES_PASSWORD`.
- Draft checks have translated labels; the playbook input `angle` reads
  "Offer".

**Checked.** Libs 82 passed, 1 skipped; backend GTM and end-to-end 65 passed;
frontend GTM 80 passed; full backend suite 4,634 passed. Type check, ESLint,
import boundaries, i18n parity, ruff and Prettier pass.

**Not checked.** No run in the desktop app; light, dark and right-to-left
layouts not reviewed.

## 2026-12-06: product docs review

**Done.** Reviewed the docs as a GTM agent platform's documentation (strategy,
requirements, trust). Main findings: contradictions on target user, model
support, Analyst phase and phase order; overstated "Built" claims; no
compliance, retention or sending-safety requirements; "Supported" weaker than
its name; missing trust docs; one security issue in code. Findings were folded
into the docs rewrite and [Open issues](#open-issues).

## 2026-12-06: local server hardening

**Done.** The platform server API publishes on `127.0.0.1:3001` by default,
from Docker Compose and from `start_server.sh` (`NORTHGTM_API_BIND` to change
it), because `POST /api/v1/user/auto-login`
returns a token without credentials and provider responses include the stored
model API key for the local app. `start_server.sh` replaces a `secret_key` in
`server/.env` that is shorter than 32 characters or an example value with a
generated 64-character one; the server logs an error at startup if it's weak. `.env.example` now
sets `secret_key=change-me`.

**Checked.** 8 unit tests for the secret check pass.

**Not checked.** Docker Compose and `start_server.sh` were not run end to end.

**Kept on purpose.** `ProviderOut` still returns `api_key`; the desktop app
reads it for GTM model settings and chat.

## 2026-12-06: docs rewrite

**Done.** Rewrote every product and planning doc to read like a shipping GTM
product's docs, after studying the help centres of HubSpot, Unify, Common
Room, Outreach, Attio, Clay, Ollama and LM Studio. Product docs now describe
only what works, with limits as numbers. Merged the product definition into
the PRD, the capability taxonomy into the feature map, and the docs review into
this log. Added an [outreach compliance guide](../guides/outreach-compliance.md)
and [release notes](../guides/release-notes.md). The docs went from about
62,000 to about 37,000 words.

**Checked.** Facts were checked against the code by each rewrite. Compliance
rules were checked against FTC, ICO, EUR-Lex, the Justice Laws site and the
EU AI Act Service Desk. Competitor facts were re-searched; unconfirmed ones are
listed at the end of the competitive landscape. Prettier, markdownlint,
`git diff --check` and every relative link and anchor pass.

**Not checked.** No guide was followed step by step in a running app.

**Fixed in code.** `start_server.sh` served the API on `0.0.0.0`; it now uses
`127.0.0.1` unless `NORTHGTM_API_BIND` is set. Issues 26 to 39 were found
during the rewrite.

## 2026-12-06: GTM core fixes

**Done.** Closed issues 26 to 28 and 32 to 35, and the cancel, timeout and
concurrency part of issue 31:

- Every playbook step sees all run inputs; the draft step connects the
  **Offer** to cited claims. The playbook is version 2.
- The fetch tool refuses a URL or redirect hop that carries the persona or
  offer (case, punctuation and double URL-encoding ignored). It doesn't catch
  a value the model re-encodes, and a one-word persona such as "CFO" can block
  a legitimate page. The company domain is not withheld.
- Fetched pages keep link targets as "text (URL)", up to 150 per page.
- Runs can be cancelled, stop after 600 seconds
  (`NORTHGTM_GTM_RUN_TIMEOUT_SECONDS`), and are capped at 2 at once
  (`NORTHGTM_GTM_MAX_CONCURRENT_RUNS`; a third start gets 429). A run cancelled
  as it finished could still create a review item; it no longer does.
- The GTM tab and page show only in the desktop app. The no-model and
  nothing-sent messages are reworded in 11 languages.
- Pending and No source tags use the `information` tone; the GTM header uses
  `titleAsChild`; the arbitrary dialog and field sizes are gone.
- Focus moves to the next card after approve or reject; Accounts and the
  account page announce run-state changes in a polite live region; the blocked
  reason follows **Approve** and is linked with `aria-describedby`.

**Checked.** Libs 85 passed, 1 skipped. Backend GTM and all scripted
end-to-end tests 104 passed, 2 skipped. Frontend GTM, pages and Home 217
passed. Type check, ESLint, import boundaries, i18n parity, design-token and
icon checks, ruff and Prettier pass.

**Not checked.** No run with a real model: installing Ollama in the build
container was not permitted. Light, dark and 200% zoom were not looked at in a
browser.

## 2026-12-07: Space GTM settings

**Done.** Phase 2 Part 2 ([ADR 0002](../architecture/0002-space-gtm-settings.md)).
Closed issues 3 and 4; issue 20 now records the Space settings version.

- Each Space has GTM settings (ICP, offer, brand voice, send policy) on a
  **GTM** tab of the Space page, desktop app only.
- Runs and review items carry a Space. Existing rows have none and appear in
  a **No Space** group with **Move to** the current Space.
- A run started in a Space uses its send policy; the UI no longer sends one.
  Pending drafts are checked again when the policy is saved or the run is
  moved.
- A Space switcher sits at the top of the GTM sidebar.

**Differences from the build plan.**

- The plan says the switcher reuses `SpaceSwitchDropdown`. That component
  lists no Spaces, so the GTM sidebar has its own switcher built on
  `DropdownMenu` radio items.
- The plan asks for `h3` group headings. The Space name is the page's only
  heading above the tab, so the groups use `h2` to keep heading levels in
  order.
- Static notes on the settings screen use `Alert` with `role="note"`, as
  Review and the account page do, because `Alert` defaults to `role="alert"`.

**Checked.** Libs 97 passed, 1 skipped; contracts up to date. Backend GTM and
all scripted end-to-end tests 128 passed, 2 skipped. Frontend GTM, Space page,
Home, Workspace and pages tests 512 passed. Type check, ESLint, import
boundaries, i18n parity, design-token check, ruff, import contracts and
Prettier pass.

**Not checked.** No run with a real model. Light, dark and 200% zoom were not
looked at in a browser. Translations other than English were not reviewed by
a native speaker. No Space runs without a company domain are not listed in
the No Space group, so they can't be moved.

## 2026-12-07: Phase 2 Parts 1–3

**Done.** Phase 2 Parts 1 (Home), 2 (Space GTM settings) and 3 (account
Sessions) are merged. The merge scopes Home, the sidebar pending count and
Review to the current Space's own items; No Space items show only in the No
Space group on Accounts and Review until moved.

- Docs: product overview, features, getting started, research, review and
  troubleshooting guides, a new [Space GTM settings guide](../guides/space-gtm-settings.md),
  release notes, API reference (session links), draft checks and approval,
  glossary, screens and interactions (Home, sidebar, routes, Space tab, No
  Space group, account Sessions), UI build plan "As built" notes, roadmap,
  PRD, feature map, user stories, user journeys and open decisions.
- Issues 3 and 4 (send policy) stay closed by Part 2. New open issues 40 to 48.

**Found while writing.**

- **Write by hand from** set to **C-level** lets VP drafts be approved; C-level
  contacts always fail **Recipient not human-owned**, since the check fails at
  or above the setting and there is no level above C-level.
- The features page named **Add worker**; the app's label is **Add agent**.
- `approval-and-send-policy.md` said check results are never re-run; pending
  drafts are re-checked on a Space policy save, on a move and at run finish.

**Checked.** Every statement against the merged code (commits 2ea2adb,
454e175, bccf6c4, 7aabd42) and the en-us `layout.json` labels. Prettier,
markdownlint, `git diff --check` and every relative link pass.

**Not checked.** No run in the desktop app and no run with a real model. Light,
dark and 200% zoom were not looked at in a browser. Translations other than
English were not reviewed by a native speaker. The fresh-start redirect in
`ProtectedRoute` and the switcher fallback to the first Space have no direct
test.

## 2026-12-07: Phase 2 Part 4

**Done.** GTM setup on Home and empty states (commit 303ea35). Phase 2 Parts
1 to 4 are built.

- **Set up GTM** on Home: **Choose a model**, **Create your GTM Space** and
  **Research your first account**, ending at **Open Review** or **Open
  brief**. **Skip for now** leads to an empty Home with **Set up this Space**.
  The status is kept in `localStorage` on the device; step progress is read
  from the model, the Space's settings and the runs.
- Empty states for Home, Accounts, Review, the account page, the Space GTM
  tab and the account Sessions menu. The three install carousel strings
  describe GTM.
- Docs: getting started, troubleshooting, Space GTM settings and release
  notes guides; features; screens and interactions (GTM setup, empty states);
  UI build plan 4.10 "As built"; roadmap; PRD FR-7; user stories US-30 and
  US-31; user journey 1; the GTM feature README. New open issues 49 and 50.

**Differences from the build plan.** Recorded in
[UI build plan 4.10](../05-design/ui-build-plan.md#410-as-built): setup on
Home instead of `OnboardingSteps` and `Carousel`, the Space created in place
instead of `NewSpaceDialog`, the account page empty state, the Sessions empty
state in the **New session** menu, extra i18n keys, and the status in
`localStorage` instead of the frontend settings store.

**Checked.** Frontend Vitest 6,143 passed. Type check, ESLint, import
boundaries, i18n parity and the design-token check pass. Docs checked against
the code of commit 303ea35 and the en-us `layout.json` labels; Prettier,
markdownlint, `git diff --check` and every relative link pass.

**Not checked.** No run with a real model, so the exit criterion "a new user
with Ollama running reaches a draft in Review in under 15 minutes" is
unverified. Light and dark themes, 200% zoom and reduced motion were not
looked at in a browser. Translations other than English were not reviewed by
a native speaker.

## 2026-12-07: setup name field fix

**Done.** Closed issue 50: in GTM setup step 2 an empty **Space name** no
longer shows the placeholder-name error; **Create Space** stays disabled until
a name is typed.

**Checked.** New test for the empty field; GTM onboarding tests, type check
and ESLint pass.

## 2026-12-08: Phase 2.5, GTM shell

**Done.** Built in four parts by agents in separate worktrees and merged:
navigation (app rail **Home** opens GTM Home; Session sidebar **Agents** with
account Sessions first; run notifications), Sessions (GTM starters; Researcher
and Writer team by default; account Sessions in **Ask me first** with sends
held for a person in the Brain), Settings and Spaces (**GTM** group with
**Space GTM settings** and **Usage**; **Agent roles**; GTM defaults; Space
folder and Git options under **Advanced**; per-Space counts on **All
Spaces**), and GTM search and account activity. Closed issue 40. New open
issues 51 to 58. Mapping:
[platform to GTM map](../05-design/platform-to-gtm-map.md).

**Fixed at merge.** Five `SettingsPage` tests still looked for the Session
sidebar by its old name, **Home**.

**Checked.** Frontend Vitest 6,268 passed (481 files). Backend
`tests/app/permission_policy`, `tests/app/gtm`, `tests/e2e_scripted` and
`tests/app/agent`: 916 passed, 3 skipped. Type check, import boundaries
(frontend and backend), i18n parity and the design-token check pass. In the
desktop app with the local Brain and platform server: app rail **Home** from
Settings opens GTM Home; **Agents** opens the Session home with the four
starters and **Ask me first**; **Space GTM settings**, **Usage** and **Agent
roles** render; Ctrl+K shows the **Accounts**, **Claims** and **Drafts**
types.

**Not checked.** No model was configured, so no run, draft, notification,
search result or account activity was seen with live data, and no
send-capable tool was called for real. Light and dark themes, 200% zoom and
keyboard use of the changed screens. The full 13-minute backend suite;
`ruff check` reports 5 UP042 findings in files Phase 2.5 didn't touch.
Non-English strings were not reviewed by a native speaker.

## 2026-12-08: Phase 2.5 follow-ups

**Done.** Closed issues 51 to 58:

- 51: **Remote agents** says the task runs on the provider's servers and the
  task text leaves the device.
- 52: Review remembers the name a decision was recorded with on this device
  and prefills it; still editable and required.
- 53: switching Space with unsaved GTM settings asks first.
- 54: the new-Session home heading reads "Who are we selling to today?".
- 55: the GTM page and run notifications share one poll.
- 56: the unused `SpacesHub` component is deleted.
- 57: send-tool names checked against the Gmail MCP server 1.1.11 source and
  camel-ai 0.2.91a7; all were correct, with a test that each name exists.
- 58: **Usage** shows a **No Space** section from `GET /gtm/usage/no-space`.

New open issue 59.

**Checked.** Frontend Vitest 6,281 passed (483 files). Backend
`tests/app/permission_policy`, `tests/app/gtm` and `tests/e2e_scripted`: 397
passed, 2 skipped. Type check, import boundaries, i18n parity and the
design-token check pass.

**Not checked.** None of these were looked at in the running app; themes,
200% zoom and keyboard use are unchecked. The Gmail server was read, not run
against a live account. Non-English strings were not reviewed by a native
speaker.

## 2026-12-08: Gmail MCP server pinned

**Done.** Closed issue 59. The Gmail toolkit launches
`@gongrzhe/server-gmail-autoauth-mcp@1.1.11`, the version the account-Session
send gate's tool names were checked against. A new test fails if the launch
arguments lose the exact version, or if the pin and the gate's comment name
different versions.

**Checked.** 1.1.11 is still the npm `latest`. Its published package
registers `send_email` and `create_filter` among 19 tools, matching the gate.
`bun x` resolves the pinned package and starts the server, which stops at the
missing OAuth keys file. Backend `tests/app/permission_policy` and
`tests/app/agent` pass; `ruff check` on the changed files and `lint-imports`
pass.

**Not checked.** The server was not run against a live Gmail account.

## 2026-12-08: account Session Space switch

**Done.** Closed issue 45. When the account Session dialog switches to the
chosen Space and the Session never opens, it switches back to the Space and
Session that were active before, unless something else has moved the app
since. Switching only after the Session is created wasn't used: the new
Session opens before the server confirms it, and a Session the server refuses
leaves its message in that Space's **New session**, so both need the Space
active. The researching-accounts guide and the release notes say so.

**Checked.** Three new `AccountSessionDialog` tests: the Space stays switched
once the Session opens, switches back when it never opens, and stays put when
something else moved it. The switch-back test fails without the fix. Frontend
`src/features/gtm`: 283 passed (31 files). Type check, ESLint on the changed
files, import boundaries and Prettier pass.

**Not checked.** Not tried in the running app. A Session that the server
creates but that never opens (its chat has no first task) is still left in the
chosen Space, unlinked, while the app switches back.

## 2026-12-08: Ollama test

Ran the desktop app from GTM setup to a draft in Review with Ollama 0.40.21
on a 4-core CPU with no GPU (qwen2.5 3B and 7B).

**Fixed.** With Ollama, research never opened a page. The engine sent the
output schema as `response_format` with the tools, and Ollama constrains the
whole reply to that schema, so the model couldn't call the fetch tool and
wrote the brief from memory. `libs/engine` now runs the tool turn without
`response_format` and asks for JSON in the prompt; if the answer isn't valid,
one more call formats it. Checked against Ollama: the agent called the tool
and cited the URL it opened.

**Worked.**

- Setup: the model dialog found the Ollama models and saved one; the Space
  step saved who to write to and the offer, and the research form prefilled
  them.
- Runs: a 3B run finished in 1 min 46 s and a 7B run in 3 min 27 s, each
  with a "Draft ready for review" notification. A failed run showed its
  reason on Home with **Research again**.
- Evidence: every brief without opened sources marked its claim **No
  source**, listed the cited page as not opened, failed **Claims cited**,
  and Review kept **Approve** disabled.

New open issues 60 to 64.

**Checked.** `libs`: 100 passed, 1 skipped; ruff, import contracts and the
contract schemas pass. Backend `tests/app/gtm` and `tests/e2e_scripted`: 160
passed, 2 skipped; import contracts pass. Backend ruff reports 5 UP042
warnings in files this change doesn't touch.

**Not checked.** No run opened a live page: this container reaches the web
only through a proxy, which the fetch tool doesn't use (issue 62), and the
local fixture site was refused because the model tried HTTPS only. So a draft
built on cited claims, and Approve, were not reached with a local model.
Themes, 200% zoom and keyboard use are unchecked. These timings come from a
CPU-only container, not a typical laptop.

## 2026-12-08: local model check and Research again

**Done.** Closed issues 60 and 64.

- 60: checking a local model (Ollama, vLLM, SGLang, LM Studio) allows one
  attempt of up to 5 minutes, without retries; cloud providers keep 60
  seconds. While a local model is checked, the dialog says the first load can
  take a few minutes.
- 64: **Research again** in GTM setup fills the form with the company,
  contact, who to write to and offer of the run it follows.

The release notes now also list the Ollama tool-use fix.

**Checked.** With qwen2.5 7B unloaded and one CPU core kept busy, the model
check passed in 198 s; before, it failed after 4 minutes. Backend
`tests/app/component/test_model_validation.py`, `tests/app/controller/test_model_controller.py`
and `tests/app/model`: 465 passed; `tests/app/gtm` and `tests/e2e_scripted`:
160 passed, 2 skipped. Frontend `src/features/gtm`, `src/components/Settings`
and `test/unit/components/Settings`: 426 passed, with new tests for both
fixes. Type check, i18n parity, the design-token check, import boundaries,
ESLint and Prettier pass.

**Not checked.** Neither change was tried in the running app. The ten
non-English strings were not reviewed by a native speaker.

## 2026-12-08: local model runs and research prompts

**Done.** Closed issue 61. Issue 63 is narrower.

- 61: with a local model (Ollama, LM Studio, vLLM, SGLang), a run may take 30
  minutes, a model call 10 minutes, and an answer 2,048 tokens. A fetched page
  gives the model 3,000 characters instead of 12,000. `MODEL_TIMEOUT` and
  `NORTHGTM_GTM_RUN_TIMEOUT_SECONDS` still override the limits.
- Research opens the company's homepage before the model starts and gives
  it to the model as a source it can cite. If the address fails, the fetch
  tool tries the `www.` form and then `http`.
- The research step no longer sees the offer, and each claim must come from a
  page the agent opened. The draft step is told the offer is the sender's and
  which claim ids it may use. Prompt version 3.
- A tool agent no longer gets the JSON schema twice, which kept a prompt over
  Ollama's default 4,096-token context.

**Checked.** Live in the desktop app with qwen2.5 3B on a 4-core CPU-only
container, against a local copy of a company homepage: the run completed in
about 3 minutes, before 24 minutes 42 seconds. 4 of 5 claims were facts from
the page and all 5 cited it; all draft checks passed. Before this change, the
draft cited a claim id that didn't exist and the brief described the offer as
the company's product. `libs`: 105 passed, 1 skipped; ruff, import contracts
and the contract schemas pass. Backend `tests/app/gtm`, `tests/e2e_scripted`
(175 passed, 2 skipped) and
`tests/app/component/test_model_validation.py` pass;
import contracts pass. Backend ruff reports the same 5 UP042 warnings in
files this change doesn't touch.

**Not checked.** qwen2.5 7B wasn't rerun after these changes. No run opened a
page on the internet (issue 62). One run per change is not an evaluation.

## 2026-12-08: research through a proxy

**Done.** Closed issue 62 with the owner's choice B: an opt-in proxy. New
open issue 65.

- When **Settings** > **General** > **Network Proxy** is set, the desktop
  app passes it to the Brain as `NORTHGTM_GTM_FETCH_PROXY`, and the research
  fetch tool opens pages through it. Only `http` and `https` proxies are
  accepted.
- Without the setting the tool connects directly and ignores inherited proxy
  variables such as `HTTPS_PROXY`. Before, an inherited proxy could get a
  request addressed to the vetted IP address.
- Through a proxy every hop is still checked for private addresses and
  private inputs, but the address can't be pinned: the proxy resolves the
  name again. The security guide says so.

**Checked.** Live in the desktop app, without the private-address test
switch: the proxy saved in **Network Proxy**, the app restarted, and the Brain
received it. A qwen2.5 3B run on `sentry.io` opened
`https://sentry.io/welcome/` through the container's proxy; all 11 claims
cited it and matched the page. The draft step then failed at the 2,048-token
cap (issue 65). Backend `tests/app/gtm/test_fetch_tool.py`: 42 passed, with
tests for the chosen proxy, private addresses and private inputs through a
proxy, an ignored system proxy and a refused SOCKS proxy.

**Not checked.** An `https` proxy URL, and a proxy that needs a password. A
machine whose own DNS can't resolve public names can't research through a
proxy, because each name is still checked locally first.

## 2026-12-08: draft retry after a length stop

**Done.** Closed issue 65.

- When an agent without tools, such as the draft step, stops at its token
  cap while constrained to the JSON schema, `libs/engine` asks once more with
  the JSON requested in the prompt only. A second failure fails the step as
  before.
- A brief over the 8 claims the prompt asks for is kept whole. The limit is
  there to make research faster; once the claims are written, trimming them
  would only lose findings.

**Checked.** Live with qwen2.5 3B on `sentry.io` through the proxy: the draft
step stopped at 2,048 tokens, the retry returned a draft and the run
completed. That run's brief cited sources the agent never opened, so they were
removed and **Claims cited** blocked Approve (issue 63). The run before it
failed at research because the model wrote the schema's placeholder `string`
as the account. `libs/engine`: 18 passed, with tests for one retry and for a
second length stop.

**Not checked.** How often the retry also runs long.

## 2026-12-09: themes, 200% zoom and keyboard

**Done.** Checked the Phase 2.5 screens in the running desktop app in light
and dark, at 100% and at 200% zoom (a 720 by 450 window), and with the
keyboard. Fixed three problems; new open issues 66 and 67.

- At 200% the **Accounts** table squeezed **Last run** so the date wrapped
  onto five lines and each row was five lines tall. The date now stays on
  one line and the table scrolls sideways inside its frame.
- At 200% the **Agents** Session home cut off its heading and the starters:
  the centred column was taller than the window and couldn't scroll. It now
  scrolls, and is still centred when it fits.
- Closing **Research account**, or "Discard unsaved GTM settings?" in
  **Space GTM settings**, left keyboard focus on the page body. Focus now goes back to the
  control that opened the dialog (`src/features/gtm/useReturnFocus.ts`).

**Checked.** Home, Accounts, an account page, Review, Space GTM settings,
Usage, Agent roles, General and the Agents Session home in both themes and
both zoom levels: no page errors, no sideways page scroll. Tab order on Home,
Accounts, an account page and Review reaches every control with a visible
ring, except text fields (issue 66). The Research account dialog keeps focus
inside, Esc closes it, and Ctrl+K opens search and Enter opens the result.
Frontend `src/features/gtm`: 289 passed; `test/unit/components/Workspace.test.tsx`:
43 passed; new tests for returning focus. Type check, ESLint, import
boundaries and the design-token check pass.

**Not checked.** A screen reader, Windows high contrast (forced colors),
reduced motion, other color themes than the defaults, and a real 200% zoom
setting rather than a half-size window. The "Discard unsaved GTM settings?" fix was tested
through its shared hook, not by switching Space in the app.

## 2026-12-09: free build and licence headers

**Done.** Closed issues 37 and 39, following decisions 9 and 13.

- 37: in a local-only build, `refreshUsage` returns without calling
  `/api/v1/subscription`, `/api/v1/user/current_credits` or
  `/api/v1/user/key`. Its callers already skipped local builds; now none can
  reach them. The hosted-mode code stays, unused by local builds.
- 39: 2,154 source files swap the 13-line "@ NorthGTM.ai" header for
  `SPDX-License-Identifier: Apache-2.0` and "Copyright 2025-2026 NorthGTM
  contributors". `LICENSE` and the example skill's licence name NorthGTM
  contributors too. The licence itself is unchanged.
- The design-token generator called `licenses/update_license.js`, which
  isn't in the repository, so `generate:design-tokens` and the clean-tree
  check failed. The generator now writes the header itself.

**Checked.** The header change only touched files whose header matched the
expected lines; shebangs and following comments are kept, and no file still
names NorthGTM.ai. `test/unit/store/usageNoticeStore.test.ts` and the credit
notice tests: 149 passed, with a test that a local build makes no call. The
design-token clean-tree check passes. ESLint on the
1,395 changed TypeScript and JavaScript files: no errors. Type check passes.
Ruff results for `backend/`, `server/` and `libs/` are the same as before the
change.

**Not checked.** The full frontend and backend test suites after the header
change; `npm run lint` over the whole repository runs out of memory here.

## 2026-12-11: Phase 3, research depth

**Done.** Built and tested Phase 3 as planned in
[the Phase 3 plan](phases/phase-3.md): SearXNG or Google search, a headless
browser in the desktop app, robots.txt rules and per-site request spacing on
every fetch, buying signals, and CSV import with undo and removal. Fixes from
testing and review:

- The Search settings panel couldn't save: the platform server didn't accept
  `QUERIT_API_KEY`, `QUERIT_ENABLED` or the new `SEARXNG_URL`.
- Hidden research windows could be taken for the app's main window.
- The note after the homepage now names the search and browser tools a run
  has.
- Research's formatting call retries once after a length stop, like the
  draft step.
- The browser reuses a finished page's cleared session instead of keeping
  one per page until quit.
- The research dialog's hint and the "requires search" error named
  **Connectors** > **Search**; the screen is **Web search**. Fixed in all 11
  languages.

**Checked.** The results are in the plan's test section, with each criterion
and state marked passed, failed or not checked. Code review at medium found 5
issues: 1 fixed, 4 logged as 69 to 71 and one judged not a bug (Sessions
can't search through SearXNG, so their Search status is right). Libraries:
168 passed, 1 skipped. Brain GTM and scripted end-to-end: 266 passed, 2
skipped. Electron browser host: 61 passed. Type check passes.

**Not checked.** One exit criterion is open (68). A packaged build, a screen
reader, and SearXNG with JSON results turned off.

## 2026-12-11: Phase 3.5, quoted claims

**Done.** Built and tested Phase 3.5 as planned in
[the Phase 3.5 plan](phases/phase-3-5.md): each claim and signal carries a
quote, NorthGTM checks it against the text the research tools returned, and
the brief shows it under the source it matched. Code review at medium found 6
issues, all fixed:

- A quote of a sentence with a link never matched, because page text writes
  links as `text (URL)` and only the address was removed. The whole group is
  now removed.
- Page text puts a space after each text node (`$49 .`), so quotes ending in
  punctuation failed. Spacing next to punctuation is now ignored.
- The prompt didn't give the 20 to 300 character limit, and a quote of the
  wrong length was reported as not on the page. The prompt now states it, and
  the note says the quote isn't 20 to 300 characters.
- An overlong quote went into its unknown's note in full; it is now cut at 300
  characters.
- A claim with no sources kept a `quote_source_id` the model filled in; it is
  now cleared.
- The prompt said a claim without a matching quote is dropped; it becomes
  unsupported.

**Checked.** The results are in the plan's test section. Libraries: 187
passed, 1 skipped. Brain GTM and scripted end-to-end: 268 passed, 2 skipped
before the review fixes; the 56 tests in the affected Brain files after them.
Frontend: 341 GTM tests, type check, i18n parity and design tokens.

**Not checked.** A screen reader. A 3B run after the review fixes. Issue 74
(large pages read as empty) is logged, not fixed.

## 2026-12-11: Phase 3.6, large pages

**Done.** Fixed issue 74 as planned in [the Phase 3.6 plan](phases/phase-3-6.md):
the page reader makes text while it downloads, reads up to 5,000,000 bytes
for about 20 seconds, ends a `<head>` left open at `<body>`, and doesn't
record a page with no text as opened. Code review at medium found 4 issues,
all fixed (listed in the plan).

**Checked.** Brain GTM and scripted end-to-end: 274 passed, 2 skipped. Live,
posthog.com's homepage text came through in 2.6 s.

**Not checked.** A full research run with a local model on posthog.com.

## 2026-12-14: expired platform-server token

**Done.** Fixed issue 75. When the platform server refuses the token the
local app sent (codes 12, 13 and 14: expired, invalid, revoked), the app
clears that token, so the route guard's auto-login signs in again. A token
replaced while the request was in flight is kept. Outside the local app
nothing changes, except that codes 12 and 14 now throw as 13 already did; no
caller read them.

**Checked.** Three new tests in `test/unit/api/http.test.ts`; the 116 API
tests, type check and ESLint pass. Live: with an invalid token saved, a
reload got one refused call, then auto-login and a new token, and the GTM
page loaded.

**Not checked.** A token that expires while the app is open; it takes the
same path on the next server call.

## 2026-12-14: Phase 4, more playbooks

**Done.** Outbound sequence, competitive battlecard and launch kit run after
research, go to **Review**, and once approved can be copied or downloaded
(`.md` battlecard, `.pptx` slides). New **Playbooks** view. Nothing is sent.
Code review found 8 issues, fixed in 5f247cb; the launch-kit provenance gap
is issue 77. Details in the [Phase 4 plan](phases/phase-4.md#6-review).

**Checked.** Libraries 213 passed, 1 skipped; Brain GTM and scripted
end-to-end 286 passed, 2 skipped; app GTM and API 490 passed. Live with
qwen2.5 3B: a battlecard completed in 5 min 16 s; a launch kit and a sequence
failed in research with a stated reason. Approve, Copy and Download checked
live on fixtures.

**Not checked.** A 3B or 7B sequence or launch kit that completes; a screen
reader; the screens changed by the review fixes in the running app; the full
app test suite.

## 2026-12-15: research errors named

**Done.** Fixed issue 76. When a model's answer doesn't match the required
format, the run's reason now names the first 3 wrong fields and what is wrong
with each, for example `company: Input should be a valid string`. It never
includes the value the model returned, which can hold run inputs or page text.

**Checked.** The adapter test checks the field is named and the value isn't;
it fails without the fix. Libraries 213 passed, 1 skipped; Brain GTM and
scripted end-to-end 286 passed, 2 skipped.

**Not checked.** A live run that fails this way; the failed sequence and
launch-kit runs weren't rerun.

## 2026-12-15: Phase 4.5, edit before approving

**Done.** A pending item in **Review** can be edited before a decision: a
draft, a sequence's emails, a battlecard's points and objections, or a launch
kit's email, one-pager and slides. The edit is kept beside the model's
original with who edited it and when; checks, approval, copy and download use
it; **Discard edit** goes back. Saves, discards and decisions carry the
item's revision and are refused if it changed. Testing found that claims with
no source couldn't be unticked (fixed in 22c74f9); code review found 2 issues,
fixed in 46e6579. Details in the [Phase 4.5 plan](phases/phase-4-5.md#5-test).

**Checked.** Libraries 224 passed, 1 skipped; app GTM and API 504 passed;
Brain GTM and scripted end-to-end 290 passed, 2 skipped. Live in the app: each kind's form, a draft saved,
viewed as original and discarded, a conflict with **Reload**, a battlecard
fixed by edits and approved, and its export showing the edit; light and dark
themes, 200% zoom, keyboard and German.

**Not checked.** A screen reader; reduced motion; the native save dialog for
**Download**; a sequence or launch kit from a live run (fixtures were used).

## 2026-12-15: Phase 5, save to drafts

**Done.** An approved email draft or sequence can be saved to the drafts
folder of the Space's mailbox over IMAP; a person sends it. Each Space has a
mailbox (password in the desktop secret store), an unsubscribe line and a
suppression list; **Recipient not suppressed** is the sixth draft check. The
Brain has no sending code, enforced by a test. Testing found long subjects
folded with a leading space (fixed in 61790e6); code review found 6 issues,
fixed in 5901853. Details in the [Phase 5 plan](phases/phase-5.md#5-test).

**Checked.** Libraries 256 passed, 1 skipped; Brain GTM and scripted
end-to-end 318 passed, 2 skipped; app GTM 414 passed. Live: saves to a local
Dovecot server read back with the right headers and body; mailbox setup,
suppression list, **Save to drafts** and **Suppress recipient** in the app, in
light and dark themes, at a simulated 200% zoom, by keyboard and in German.

**Not checked.** A screen reader; real 200% zoom; a real provider mailbox; a
partly saved sequence in the live app; a live run after the review fixes; the
web build hiding the new parts outside unit tests.

## 2026-12-15: Phase 6, HubSpot import

**Done.** A Space connects to HubSpot with a read-only service key (in the
desktop secret store) and imports companies as accounts and up to 100
contacts per company, up to 10,000 companies and 50,000 contacts. Contacts
show on the account page, fill the **Contact** picker and can be deleted.
Testing found 3 issues: **Accounts** crashed the window with 10,128 accounts
(fixed in 60958ac), a stopped import reported contacts it never stored
(a3aa3dc), and the settings line didn't follow a running import (b0259c8).
Code review found 4 more, fixed in 513421f. Details in the
[Phase 6 plan](phases/phase-6.md#5-test).

**Checked.** Libraries 257 passed, 1 skipped; Brain GTM and scripted
end-to-end 346 passed, 2 skipped; app GTM and Home 449 passed. Live in the
app against a fake HubSpot: setup and its errors, imports that finished,
were cancelled, lost the key and hit the company limit, undo, re-import,
contacts, the picker, deleting and disconnecting during an import, an
unreadable key; light and dark themes, a simulated 200% zoom, keyboard and
German.

**Not checked.** A real HubSpot account (open until the owner runs it); a
screen reader; real 200% zoom; the web build hiding the new parts outside
unit tests; the full Brain and app suites.

**Open.** Counts in messages aren't number-formatted ("Added 10000
accounts." beside "the 10,000-company limit"); this applies to every count
in the app. Cancelling during a `429` wait takes up to 60 seconds. The
research guide said drafts can't be edited, which stopped being true in
Phase 4.5; corrected here.

## 2026-12-17: Phase 7, campaigns

**Done.** A campaign is a named list of up to 1,000 accounts in a Space, added
from **Accounts** by ticking rows or **Select all**. **Account outreach** or
**Outbound sequence** runs over it: each account's contact is its first
HubSpot contact whose title has one of the given words, accounts without one
are listed as **No matching contact**, and the Brain starts one account at a
time with the default cap of 2, leaving a slot for research by hand. Runs
pause, resume and cancel; a restart pauses them; **Review** filters by
campaign. Testing found 5 app issues (focus lost after Pause, Resume, Start,
Cancel run, Rename and Delete; a missing announcement; a table squeezed at
200% zoom), fixed in 924898b, 3d84b20 and 9396a92. Code review found 3 Brain
issues, fixed in fa6b073: two campaigns together took every slot, a pump could
pause a run being started, and a request refused by validation echoed the
model API key in its errors and the log. Details in the [Phase 7
plan](phases/phase-7.md#5-test).

**Checked.** Libraries 281 passed, 1 skipped; Brain GTM, scripted end-to-end
and exception-handler tests 371 passed, 2 skipped; app GTM 472 passed. Live in
the app with qwen2.5 3B: create, add, run, pause, resume, cancel, a restart
during a run, failed accounts, the finished and paused notices, 1,334
accounts and the 1,000 limit, rename, delete, the **Review** filter and a
deleted campaign's drafts; light and dark themes, a simulated 200% zoom,
keyboard and German.

**Not checked.** A campaign of 10 or more accounts with a 7B-or-larger model
on a real machine (open until the owner runs it); a read-only Space, more
than 100 drafts of one campaign and two campaigns at once outside unit and
Brain tests; a screen reader; real 200% zoom; the full Brain and app suites.

**Open.** Counts in messages aren't number-formatted ("at most 1000
accounts"), as in every count in the app.

## 2026-12-17: Phase 8, pipeline digest

Code review of 7816dba..03db5f7 found 3 issues, fixed in 1a1c46c with tests:
**Figures traced** accepted numbers found inside deal IDs; a deal closing on
the export's day was in no date figure; HubSpot close dates were taken as UTC
dates. Details in the [Phase 8 plan](phases/phase-8.md#6-review).

**Checked.** Libraries 328 passed, 1 skipped; Brain GTM and scripted
end-to-end tests 389 passed, 2 skipped; Ruff, import boundaries and contract
schemas.

**Not checked.** The fixes live in the app; a load from a real HubSpot
account (its account-info scope and how it stores a picked close date).

## 2026-12-21: Phase 10, long lists

Code review of 1e26724..d81bfa1 found 10 issues, all fixed with tests: a
stopped first start never ran the backfill again; **Select all** lost the
Space after one row was unticked; a refresh during **Show more** dropped the
new page; past 1,000 rows each new record hid one; **Accounts** with no
usable Space listed only **No Space**; **Move all** failed past SQLite's
parameter limit; global search listed an account once per Space and showed
nothing before typing; a link to an older run said it wasn't found; a failed
read of an account's import was never retried. Details in the
[Phase 10 plan](phases/phase-10.md#6-review). Accepted by the owner
2026-12-21; closed issue 17 (Accounts and Review read only the newest 200).

**Checked.** Brain GTM and scripted end-to-end tests 424 passed, 2 skipped;
Ruff, import contracts; app GTM, pages, GlobalSearch and Home tests 578
passed; type check, ESLint, Prettier, locale usage, import boundaries, design
tokens.

**Not checked.** The fixes in the running app; L-10 (a record made elsewhere
appears within 15 seconds).

## 2026-12-22: Phase 11, deleting GTM data

Code review of dbbda1e..74560e0 found 5 issues, all fixed with tests: Delete
Space could miss a run started while it stopped the Space's work; it
cancelled digest firings that then never ended after a 503; it didn't wait
for a save to a drafts folder; a running campaign could research an account
just deleted; a Space with no Sessions lost its GTM data before the server
refused the delete for a Workspace Bundle. Details in the
[Phase 11 plan](phases/phase-11.md#6-review). Accepted by the owner
2026-12-22; closed issue 31 (no delete path for runs, briefs or review
items).

**Checked.** Brain GTM and scripted end-to-end tests 450 passed, 2 skipped;
Ruff, Ruff format, import contracts; app GTM, Space deletion and Space
sidebar tests 640 passed; type check, ESLint, Prettier.

**Not checked.** The fixes in the running app.

## 2026-12-22: Phase 12, MCP server

Code review of 0d378eb..8f9363e found 9 issues. Eight are fixed with tests: a
long Space name blocked every agent; a campaign run could pass the daily
limit in two ways; a refused start after sign-out stayed counted;
`get_account` could miss an imported account; a server that ended during
startup wasn't started again; a quick off and on could report the port in
use; a failed call-log write hid a started run from the agent. The ninth, a
session without a user id, can't happen. Details in the
[Phase 12 plan](phases/phase-12.md#6-review). Accepted by the owner
2026-12-22.

**Checked.** Brain GTM and scripted end-to-end tests 478 passed, 2 skipped;
Ruff, Ruff format on the changed files, import contracts.

**Not checked.** The fixes in the running app; the port reuse on macOS and
Windows.

## 2026-12-23: camel-ai removed from the server

The server used CAMEL only to check Slack webhook signatures; `slack-sdk`,
already a dependency, does it now (FR-12). Two packages the server needs came
only through CAMEL and are now declared: `croniter`, and `websockets`, without
which uvicorn stops answering the remote-control and automation WebSockets
while every test still passes. A test now covers that.

**Checked.** 14 signature tests written against the CAMEL version, passing on
both; server tests 284 passed; WebSocket
upgrades on a running server, with and without `websockets`; every locked
package installs prebuilt on Linux x86_64 and arm64.

**Not checked.** Building the Docker image; a real Slack webhook.

## 2026-12-23: release 1.0.0 preparation

CI on `main` had been failing since at least 2026-12-20 while local checks
passed. Four causes, all fixed: the server tests needed settings that only a
local `server/.env` had; an import loop from the sign-in store through the
storage toast to the translations stopped two GTM page tests from loading;
two test mocks were incomplete; 17 Python files weren't formatted. Bandit also
flagged 47 GTM queries as possible SQL injection. Each was read: what is
interpolated is fixed text, `?` marks, or table and column names from the code
or schema, so they're marked one by one and the check stays on.

An installer can't work yet: a packaged app has no server address, the macOS
jobs need self-hosted runners, and the local server still needs the source and
Docker. 1.0.0 is a source release (owner, 2026-12-23), and pushing a `v*` tag
no longer starts the installer build.

**Checked in a new clone, without local settings.** Server tests 284 passed;
library tests 328; app tests 6,764; type check, lint, translations,
boundaries, design tokens, formatting, pre-commit hooks and Bandit. Brain
tests 5,147 passed in the working copy, with the updated packages. First
launch from an empty home folder and database: the app installed its runtime,
opened on **Set up GTM**, created a Space, and opened every GTM page.

**Not checked.** `docker compose` (PostgreSQL and Redis ran without it);
macOS and Windows; research with a model after the package updates (scripted
end-to-end tests only); the [owner checks](owner-checks.md).

**Published 2026-12-23** by the owner as `v1.0.0`, on `6cab179`. Cloning the tag
gives version 1.0.0, and the links in the release text open. Private
vulnerability reporting is on.

## 2026-12-25: Phase 13, installers

Built and tested 2026-12-24, reviewed 2026-12-24 with 11 findings, all fixed
2026-12-25. Results, fixes and what wasn't checked are in the
[phase 13 plan](phases/phase-13.md), sections 5 and 6. Accepted by the owner
2026-12-25. Still open: a person
installing it on a real Windows computer and a real Mac.

**Docs step 2026-12-25.** Getting started has the install, update and uninstall
steps, no longer mentions first-launch questions the app doesn't ask, and says
how to raise Ollama's context in its app and on Ubuntu (from Ollama's pages; not
tried here). Data folders, troubleshooting, release notes, README, PRD and user
stories follow. The [owner checks](owner-checks.md) gain a Windows and a Mac
install. The docs say that releases after 1.0.0 have installers; none is
published yet.

## 2026-12-25: failed checks on `main` after Phase 13

The first run of `test.yml` on Phase 13's code failed twice; it runs on `main`
only, and these two steps hadn't been run on the branch.

- **Browser preview test.** With two Sessions side by side, a click in one's
  browser didn't always make it active: Electron moves focus between two
  `<webview>`s without a focus event. Electron 33 missed clicks after the first
  switch back, 45 misses that one too. The main process now reports each press.
  The test clicks back and forth three times, and fails without the fix.
- **Formatting** of `test.yml`.

**Checked.** Browser preview test twice; stream relay test; app tests; type
check, lint, boundaries, translations and design tokens.

**Not checked.** Clicking between two Sessions in the installed app: the test
uses the app's own module and page, in a test window.

## 2026-12-28: release 1.1.0 preparation

The first release with installers. The version is 1.1.0 in the app and the
agent terminal; the docs and README install the latest release and clone
`v1.1.0`. The release text links to the release notes. PostgreSQL 18.7 and
Electron 45.8.2 are each the newest of their major version.

**Known vulnerabilities in packages.** `axios` is updated (1.21.1 to 1.23.0).
These stay:

- `pillow` 13.0.0 (CVE-2026-137940): the newest version, with no fix yet.
- `datasets` 3.6.0 (CVE-2026-66007) and `fsspec` 2025.3.0 (CVE-2026-104851):
  the fix needs `datasets` 5. NorthGTM's code imports neither; `camel-ai` uses
  `datasets` in its own data and benchmark modules.
- 12 npm findings, all moderate or low, in `electron-updater`, `archiver`,
  `cookie` and `@stackframe`: each fix is a major-version change.

**Found by the 1.1.0 build.** Quitting the installed app while the Brain was
starting asked whether to quit, because it "couldn't check whether anything is
still running". Nothing can run before the Brain answers, so it now quits at
once, as the app run from source did. The bug was never in a release. The
installer test covers it on all five systems.

**Checked.** [This run](https://github.com/VenkataAnilKumar/NorthGTM/actions/runs/52343764666)
builds the four 1.1.0 installers and passes on Windows, both Macs and Ubuntu
22.04 and 24.04. The Apple silicon jobs were cancelled three times because
GitHub had no free machine, and passed when rerun. The steps of `test.yml` pass
on Linux: 5,184 Brain, 6,736 app, 295 server and 328 library tests. The Brain
tests ran in parts, and one part showed that
`test_mutating_chat_routes_require_the_control_principal` fails when
`test_chat_controller.py` runs before it. It passes in the order GitHub uses.
That order dependence is open. The step that makes the draft release was run with stand-in files and a
stand-in for `gh`.

**Not checked.** The draft release step on GitHub, which runs only on a tag; the
installers on a person's own Windows computer or Mac (owner checks 11 and 12).

## 2026-12-28: product and root cleanup

The owner asked to remove files that aren't needed and to put the files at the
root into one folder. No feature is removed.

**Removed.** Nothing in the app, its scripts or its docs used these:

- 44 source files in `src/`, 11 images, 4 old test screenshots, and the tests of
  4 of those files.
- 15 npm packages, among them `three`, `lottie-web`, `react-markdown` and
  `lodash-es`.
- 39 texts, in each of the 11 languages, that only the removed files showed.
- Two one-off scripts, the empty command-line entry points in `backend/` and
  `server/`, and `config/browser-profiles.json`.
- `.npmrc`, `.markdownlintignore` and `components.json`.

**Moved.** Build, test, lint and Tailwind settings are in `config/`.
`CONTRIBUTING.md` and `SECURITY.md` are in `.github/`, where GitHub also finds
them. Prettier, lint-staged and PostCSS settings are in `package.json`, and
`.env.installer` is one line in `config/vite.config.ts`. A file is at the root
only if a tool or GitHub looks for it there.

**Kept.** The first event timeline (`ChatBox/EventTimeline/EventTimeline.tsx`
and seven files it uses): only tests use it, and those tests also cover code the
app runs. The Stack sign-in package and the hosted-mode code: the app imports
them.

**Checked.** After the moves, the built page was identical to the one built
before them. App tests (6,724 passed), rollback tests, type check, lint,
boundaries, translations, design tokens, Tailwind, Markdown lint, the web build
and its dev server, and Storybook's build; the preview browser and stream relay
tests; `npm run dev` opens the desktop window; 295 server, 328 library and all
Brain tests. The Brain's ran in parts, where the order-dependent test above
failed again; it passes in GitHub's order.
[This run](https://github.com/VenkataAnilKumar/NorthGTM/actions/runs/52380943245)
builds the four installers with the moved settings and passes on Windows, both
Macs and Ubuntu 22.04 and 24.04; the Apple silicon test needed a rerun because
GitHub had no free machine.

**Not checked.** `test:terminal-scrollback` doesn't finish within 100 seconds here, with or
without this change; GitHub doesn't run it.

## 2026-12-28: a release needs no tag first

The owner's attempts to create the `v1.1.0` tag never reached GitHub, so the
owner chose to release without that step. **Installers** now makes the draft
release when started on `main`, and publishing the draft creates the tag. It
stops at the start if the version already has a tag. Release 1.1.0 includes the
cleanup above.

**Checked.** The two changed steps, run here with stand-in files and a stand-in
for `gh`: the check stops for 1.0.0, which is released, and passes for 1.1.0.

**Not checked.** The draft release step on GitHub, which this release runs for
the first time.

## 2026-12-28: landing page

The owner asked for a landing page and chose Rox's page as the style. It is in
`site/`: one HTML page, its styles and a short script, with no build step and
no dependencies. The two typefaces are in `site/font/` with their licences.
The fjord pictures were rendered by a script for this page. The app screens are
the README's.

**Checked.** Facts against the product overview, the guides and the competitive
landscape. In Chromium at 390, 720, 1,280 and 1,720 pixels wide, and in dark
mode at 1,280: no sideways scroll and no console errors. The steps, screen
arrows, questions and page links work, no animation runs with reduced motion
on, and every linked file is on `main`.

**Not checked.** Safari, Firefox, a real phone and a screen reader.

**Hosting.** The owner chose GitHub Pages, at
<https://venkataanilkumar.github.io/NorthGTM/>, once 1.1.0 is published: until then
**Download** opens a release with no installers. The **Landing page** workflow
deploys `site/` when it changes on `main`. It needs **Settings > Pages >
Source** set to **GitHub Actions**, which only the owner can do.

## 2026-12-28: README in the landing page's style

The owner asked for the README to match the landing page. It has four animated
scenes, each with a phone version, and four app screens on the same backdrop.
The scenes are SVG files with the picture inside and the text drawn as shapes,
so they need no font or script. The earlier header, steps and claims pictures
are removed.

**Checked.** Rendered with GitHub's text sizes and colours at 830 and 390
pixels wide, in light and dark. The picture format shows in Chromium and
Firefox with the security headers GitHub sends. Every link and picture
in the README exists.

**Not checked.** The page on GitHub itself, and Safari.

## 2026-12-28: Publish release workflow

The **Installers** workflow made the 1.1.0 draft release, its first run of that
step: four installers, their update files and `SHA256SUMS.txt`. The owner's
two tries to publish the draft on GitHub's release page didn't reach GitHub,
so the owner approved a **Publish release** workflow. The owner starts it on
`main` and types the version. It publishes a draft that already exists, and
stops if the version is already published, the draft's commit isn't on `main`,
or an installer or update file is missing, or an installer doesn't match its
checksum.

**Checked.** The four installers' checksums on GitHub match `SHA256SUMS.txt`.
The workflow's check step, run here on the real draft, passes for 1.1.0 and
stops for a published version, an unknown version, a version typed wrongly, a
missing installer, a wrong checksum, a missing update file and a commit that
isn't on `main`.

**1.1.0 published 2026-12-28.** The owner's start of the workflow didn't reach
GitHub either, so they asked for it to be started for them. It published the
draft and created the `v1.1.0` tag at `69234e1`, the commit the installers were
built from. Afterwards: 1.1.0 is the latest release, all four installers can be
downloaded, the Ubuntu one matches its checksum in full, the update files name
1.1.0, cloning the tag gives version 1.1.0, and the links in the release text
open.

**Not checked.** The published installers on a person's own Windows computer or
Mac, and an update from 1.1.0 to a later version.

## 2026-12-29: Phase 14, the cinematic look

The app has the landing page's look: the scene around the window, new
typefaces and squarer controls everywhere, and new layouts for Home, account
pages, Review and **Set up GTM**. Results of each stage are in the
[phase 14 plan](./phases/phase-14.md).

**Checked.** The test stage's results are in the plan's section 5. The code
review read the whole change and found four faults in Review, listed in
section 6. All four are fixed, each with a test that fails without the fix,
and were tried in the running app. The app's test suite had ended with an error
since the scene was added, though every test passed; that's fixed too.

Open issue 42 is closed: Home now lists all five playbooks by the names
`GET /gtm/playbooks` gives.

The docs step replaced the pictures in the README and on the landing page, and
rewrote the guides for the new pages; see section 7. The owner accepted the phase
the same day.

**Not checked.** The new look on a person's own Windows computer or Mac.

## 2026-12-30: release 1.2.0 preparation

The release with Phase 14's look. The version is 1.2.0 in the app and the agent
terminal, and the README and guides clone `v1.2.0`. Electron goes from 45.8.2 to
45.8.3, a patch with fixes from Chromium. PostgreSQL 18.7 is still the newest of
its major version. The Brain, server and libraries haven't changed since 1.1.0,
except for the version number.

`SECURITY.md` still named 1.0.x as the supported version; it now names 1.2.x.
Owner checks 11 and 12 use the latest release instead of a test build.

**Known vulnerabilities in packages.** The same ones as in 1.1.0: `pillow`,
`datasets`, `fsspec` and 12 npm findings, all moderate or low.

**Checked.**

- **An update from the published 1.1.0**, on Ubuntu. 1.1.0 was installed from
  its release and passed the installer test, which left a Space, a draft and a
  scheduled campaign. After **Update** and **Restart to update**, 1.2.0 was
  running in 44 seconds. Home, Review, Campaigns and Accounts showed the same
  data, the draft from 1.1.0 could be approved, and no backup was left behind.
  The update came from a local server, not from GitHub, and a script stood in
  for Ubuntu's password window.
- **Tests:** 6,778 app, 5,184 Brain, 295 server and 328 library tests, and the
  two Electron tests.
- **Static checks:** type check, lint, boundaries, translations, design tokens,
  Tailwind and contracts. Ruff reports the same 5 UP042 findings in the Brain as
  before.

`test_only_the_app_closing_its_pipe_stops_the_program`, in the Brain and the
server, first failed because the tests ran as a background job, which ignores
the interrupt signal the test uses. It passes when run normally.

**Installers.** [This run](https://github.com/VenkataAnilKumar/NorthGTM/actions/runs/52653204925)
built the four 1.2.0 installers from `a28c88f` and passes on Windows, both Macs and
Ubuntu 22.04 and 24.04. Only docs changed after that commit.

**1.2.0 published 2026-12-30.** The owner approved moving `main` to `dd422e1`,
where the installers were built again and passed on all five systems, and then
approved publishing. The **Publish release** workflow created the `v1.2.0` tag at that
commit. Afterwards: 1.2.0 is the latest release, all four installers can be
downloaded, the Ubuntu one matches its checksum in full, cloning the tag gives
version 1.2.0, and the links in the release text open. On Ubuntu, 1.1.0 found
1.2.0 on GitHub by itself, downloaded it in 17 seconds and was running it 39
seconds after **Restart to update**. A script stood in for the password window.

The landing page's first publish failed because GitHub didn't find the files it had
just stored, and a rerun failed because it then found two copies. A new run
published it, and the live files match `site/`.

**Not checked.** An update on Windows, and the installers on a person's own Windows
computer or Mac.

## 2026-12-31: browser preview test fails on GitHub

`test:preview-browser` failed twice on `799b210`, a commit that changed only docs,
with "Unable to capture screenshot". The same code passed on `dd422e1`. GitHub's
machines have no graphics card, so Chromium's GPU process fails and restarts in
software, and the test's screenshot fell in that restart. The test's window now
starts in software mode. The app is unchanged.

**Checked.** Stopping the GPU process while a screenshot is taken gives the same
error. With the fix, the test passes three times out of three here.

**Not checked.** The fix on GitHub's machines: `test.yml` runs only on `main` and
pull requests.
