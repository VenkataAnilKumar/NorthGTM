# NorthGTM product requirements

Status: Draft · Updated: 2026-12-23

Each screen is in [Screens and interactions](../05-design/product-features-and-ui.md),
UI wording in the [terminology contract](../product-terminology.md), and
order of work in the [roadmap](../07-implementation/roadmap.md). Status
values: **Built** (on the development branch with tests, not released),
**Partial**, **Planned**.

## Problem

Researching an account and writing a personal first email takes hours, so
teams either skip the research or send generic messages. AI writing tools cut
the time but state facts nobody can check, and AI SDRs send on their own. One
invented claim in a cold email costs credibility with the account. Teams also
hesitate to put customer lists and credentials into a vendor's cloud.

## Target user

The first segment is the one in the
[positioning statement](../02-product/product-overview.md): founders and small
B2B sales teams who research and write their own outreach
([open decision 11](../07-implementation/open-decisions.md#11-first-target-segment)).
Larger SDR teams need CRM, sending and team review first (Phases 5 to 7).

## Goals and non-goals

**Goals**

- An account researched and an approvable draft in Review in under
  15 minutes from first launch.
- Every claim in a draft cites a web page the agent opened during the run.
- No draft is approved while a check fails, enforced in the Brain.
- Account data, drafts, decisions and keys stay on the user's machine.
- Any of 23 cloud providers with the user's own key, or a local model
  (Ollama, vLLM, SGLang, LM Studio, llama.cpp).

**Non-goals**

- Autonomous sending. GTM runs never send; when sending ships (Phase 5) it
  still needs an approved draft.
- A contact database or resold data. Enrichment comes from providers the user
  connects with their own key (Phase 6).
- Models through a NorthGTM account, or a hosted NorthGTM service.
- Team review queues and hosted sync.

## Success metrics

Metrics are computed from the local GTM store on the user's machine. How they
are collected and shared is
[open decision 12](../07-implementation/open-decisions.md#12-how-to-measure-success-in-a-local-first-product).

| Metric                                                        | Definition                                               | Target                    | Status  |
| ------------------------------------------------------------- | -------------------------------------------------------- | ------------------------- | ------- |
| **North star:** approved drafts per active Space per week     | Review items approved in a week, per Space with activity | Baseline needed           | Planned |
| Time to first draft in Review                                 | First launch to first review item                        | Under 15 min, local model | Planned |
| Run success rate                                              | Runs that reach Review ÷ runs started                    | Baseline needed, by model | Planned |
| Checks pass rate                                              | Drafts with every check passing ÷ drafts                 | Baseline needed, by model | Planned |
| Approval rate                                                 | Approved ÷ decided review items                          | Baseline needed           | Planned |
| Claim errors reported by reviewers (needs a feedback control) | Claims marked wrong per 100 approved drafts              | Trends down               | Planned |

## Personas

| Persona            | Job to be done                                                          | Served today                        |
| ------------------ | ----------------------------------------------------------------------- | ----------------------------------- |
| Founder            | Pick target accounts, get a cited brief and a draft, approve in minutes | Yes: research, Review               |
| SDR / BDR          | Start each account with research done and a checked draft               | Yes: research, Review               |
| AE                 | Prepare for a call with account context to question                     | Yes: account page, account Sessions |
| Reviewer / manager | See evidence and checks, then decide with their name on it              | Yes: Review (typed name)            |
| RevOps / admin     | Set ICP, voice and send policy once per Space                           | Yes: Space **GTM** tab              |
| Product marketer   | Keep battlecards and launch assets cited and current                    | No: Phase 4                         |

## Requirements

GTM runs in the desktop app only. The web build has no **GTM** tab, sends
`/gtm` visitors to Home, and its `/gtm` API returns 503.

| ID    | Requirement                                                                                                                                                                                                                                                | Acceptance criteria                                                                                                                                                                                                                                                                                                                                                                       | Phase                     | Status  |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------- |
| FR-1  | Versioned YAML playbooks in `content/playbooks/`, run by `libs/gtm`. The runner supports one shape: a research step, then a draft step. Other shapes need a general step runner.                                                                           | Met: playbooks found without a hard-coded list and validated; only `human_approval` send policy; one playbook ships (`account-outreach`, requires `web_fetch`); brief and draft record `produced_by` (agent, playbook id and version). Open: general step runner; UI reads `GET /gtm/playbooks` instead of a hard-coded id; provenance records model identity and Space settings version. | 1; runner and picker 4    | Partial |
| FR-2  | Evidence rule and draft checks. A claim is **Supported** when it cites a web page the agent opened in the run and its quote is on that page; this doesn't prove the page means it. `crm`, `file` and `human` sources are dropped and recorded as unknowns. | Met: checks **Claims cited**, **No banned phrases**, **Merge fields filled**, **Recipient not human-owned**, **Recipient not suppressed**, **Length**; a failing check disables **Approve** and the Brain answers 409. Open: excerpt check or claim-accuracy audit.                                                                                                                       | 1                         | Partial |
| FR-3  | Review queue with final decisions. The reviewer is a typed name, not an authenticated user.                                                                                                                                                                | Met: Pending, Approved, Rejected filters; approve with a name; reject with a reason; decisions final. Open: edit before approving, with checks re-run; reviewer from the signed-in user.                                                                                                                                                                                                  | 1; rest unscheduled       | Partial |
| FR-4  | App opens on Home; GTM views first in navigation; Sessions one click away.                                                                                                                                                                                 | Met: a fresh start opens on Home (`/gtm?view=home`); **Home**, **Accounts** and **Review** lead the GTM sidebar with **Sessions** below; Session routes keep working. Open: the app rail's Home button opens the Session surface.                                                                                                                                                         | 2                         | Built   |
| FR-5  | Space as a GTM workspace: ICP, offer, brand voice and send policy per Space; runs, accounts and review items scoped to a Space.                                                                                                                            | A banned phrase set in a Space blocks approval of a draft that uses it; two Spaces show different accounts and review items.                                                                                                                                                                                                                                                              | 2                         | Built   |
| FR-6  | Account Sessions with Researcher and Writer presets; campaign Sessions; Analyst preset. Session identifiers (`Project`, `project_id`) are not renamed.                                                                                                     | Met: a Session started from an account page reopens from that page; presets create ordinary custom workers (Researcher with Search, Writer with File Write). Open: campaign Sessions; Analyst preset; browser or fetch tools for the Researcher preset.                                                                                                                                   | 2; campaigns 7; Analyst 8 | Partial |
| FR-7  | GTM onboarding and empty states.                                                                                                                                                                                                                           | Met: setup on Home takes a new user through a model, a GTM Space and a first researched account; every GTM view has an empty state in all 11 locales. Open: verify that a new user with Ollama running reaches a draft in Review in under 15 minutes.                                                                                                                                     | 2                         | Partial |
| FR-8  | Research tools. Built: GET-only page fetch that blocks private and loopback addresses on every redirect hop and refuses URLs carrying the persona or offer, records the requested and final URL; fetched pages aren't saved.                               | Open: search and browser for GTM runs, with unopened results not citable; buying signals recorded apart from claims; robots.txt rules and per-site rate limits.                                                                                                                                                                                                                           | Fetch 1; rest 3           | Partial |
| FR-9  | Account import and connectors.                                                                                                                                                                                                                             | CSV import into the active Space with skipped rows explained (Phase 3); first CRM import and enrichment presets with secrets never logged (Phase 6).                                                                                                                                                                                                                                      | 3, 6                      | Planned |
| FR-10 | Send approved drafts through a connected mailbox.                                                                                                                                                                                                          | Only approved drafts with every check passing can be sent, enforced in the Brain; each send records approver, sender and time.                                                                                                                                                                                                                                                            | 5                         | Planned |
| FR-11 | Scheduled and signal-driven playbook runs.                                                                                                                                                                                                                 | Drafts from automations go to Review and can't send on their own.                                                                                                                                                                                                                                                                                                                         | 5                         | Planned |
| FR-12 | Remove `camel-ai` from `server/`.                                                                                                                                                                                                                          | Met: the server checks Slack webhook signatures with `slack-sdk`; `server/pyproject.toml` and `server/uv.lock` have no `camel-ai`.                                                                                                                                                                                                                                                        | Unscheduled               | Built   |
| FR-13 | Engine boundary. CAMEL-AI is the only agent framework; GTM library code reaches it only through `libs/engine` (`CamelRunner`).                                                                                                                             | Met: import contract keeps `camel` out of `libs/` except the adapter. Open: `backend/app/gtm/service.py` imports CAMEL to build the model; move model construction behind `libs/engine`.                                                                                                                                                                                                  | 1                         | Partial |
| FR-14 | Compliance and sending safety, in place before any direct send.                                                                                                                                                                                            | Suppression list checked before send; unsubscribe line and handling; sequence stops on reply; address verification; bounces recorded and suppressed; per-mailbox daily caps.                                                                                                                                                                                                              | 5                         | Planned |
| FR-15 | Data retention and deletion for runs, briefs, drafts and decisions in the local GTM store.                                                                                                                                                                 | Met: **Delete account**, **Delete** on **Accounts** and **Delete run** remove runs, briefs, drafts and decisions; **Delete old records** removes runs past 30 to 3,650 days; **Deleted records** lists each deletion (Phase 11).                                                                                                                                                          | 11                        | Built   |
| FR-16 | GTM run cancel, timeout and concurrency. Stop, replay and resume of Sessions don't apply to GTM runs.                                                                                                                                                      | Met: **Cancel** on **Accounts** and **Cancel research** on the account page end a run as cancelled with no review item; a run ends failed after 600 seconds (`NORTHGTM_GTM_RUN_TIMEOUT_SECONDS`); at most 2 runs in progress (`NORTHGTM_GTM_MAX_CONCURRENT_RUNS`), else 429 with nothing stored; runs cut off by a restart are marked failed. Open: deleting runs (FR-15).                | Unscheduled, before 7     | Built   |
| FR-17 | Server-side query for Accounts and Review instead of the newest 200 items.                                                                                                                                                                                 | Met in Phase 10: Accounts, Review, the account page, **Playbooks** and global search read pages of 100 from the Brain, newest first; Accounts searches by website or company name; counts come from the Brain.                                                                                                                                                                            | 10                        | Built   |
| FR-18 | GTM in the web build.                                                                                                                                                                                                                                      | `/gtm` authenticates in the web build instead of returning 503.                                                                                                                                                                                                                                                                                                                           | Unscheduled               | Planned |
| FR-19 | MCP server for outside agents on the same computer, GTM only.                                                                                                                                                                                              | Met: an agent with the token reads the ticked Spaces and starts runs through 14 tools, up to a daily limit; no tool decides, deletes or sends ([reference](../06-technical/mcp-server-reference.md)).                                                                                                                                                                                     | 12                        | Built   |
| FR-20 | Installers for Windows, macOS and Linux.                                                                                                                                                                                                                   | Met: one download per system with the local server and database inside, tested by the release workflow on Windows, macOS and Ubuntu (Phase 13). Open: signing; a try on a person's own Windows computer and Mac.                                                                                                                                                                          | 13                        | Built   |
| FR-21 | App design that matches the landing page, on every page and in every theme.                                                                                                                                                                                | Built, waiting for acceptance ([phase 14 plan](../07-implementation/phases/phase-14.md)).                                                                                                                                                                                                                                                                                                 | 14                        | Planned |

## Non-functional requirements

| Area          | Requirement                                                                                                                     | Target                                 | Status  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------- |
| Performance   | Run duration, start to Review, by model                                                                                         | Baseline needed; report p50 and p95    | Planned |
| Performance   | Accounts and Review first render                                                                                                | Under 1 s with 200 items               | Planned |
| Cost per run  | Input and output tokens per run stored with the run (the engine returns usage; the store drops it)                              | Shown per run; baseline by model       | Planned |
| Reliability   | No run left in `running` after a Brain restart                                                                                  | 0                                      | Built   |
| Reliability   | Runs that fail record the step and reason, and create no review item                                                            | 100%                                   | Built   |
| Retention     | Local GTM records deletable by the user (FR-15)                                                                                 | Delete by account and by age           | Built   |
| Accessibility | GTM screens meet WCAG 2.2 AA: keyboard order, focus, contrast, 200% zoom, screen-reader names                                   | 0 failures on Home, Accounts, Review   | Partial |
| Right-to-left | Arabic is one of the 11 locales; layouts mirror under `dir="rtl"`                                                               | GTM screens pass in Arabic             | Planned |
| Localisation  | Every visible string is a `react-i18next` key with parity across 11 locales                                                     | `npm run check:i18n` passes            | Built   |
| Privacy       | No telemetry by default; GTM data in a local SQLite file; Brain, Postgres and Redis bound to 127.0.0.1; fetched pages not saved | No network call except model and fetch | Built   |
| Security      | Model API keys stored in the local Postgres and never written to run records                                                    | Keys absent from `gtm.sqlite3`         | Built   |
| Design system | UI follows [the design guideline](../design-system/design.md); `npm run check:design-tokens` passes                             | 0 violations                           | Built   |

## Agent-quality eval set

Status: to define. Today one opt-in test runs the draft step against a real
local model (Ollama, `qwen2.5:3b` by default) with a scripted research brief.

| Part               | Definition                                                                                                    | Status    |
| ------------------ | ------------------------------------------------------------------------------------------------------------- | --------- |
| Fixtures           | A fixed set of account websites with known facts, and saved page snapshots so runs don't depend on live pages | To define |
| Reference model    | One local model and size every release is measured against                                                    | To define |
| Pass thresholds    | Run success rate, checks pass rate and claim accuracy per fixture, with a release gate                        | To define |
| Unsupported claims | Drafts that cite an unopened source and pass **Claims cited**                                                 | 0         |

## Milestones

Phases, scope and exit criteria are in the
[roadmap](../07-implementation/roadmap.md).
