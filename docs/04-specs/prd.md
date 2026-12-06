# NorthGTM: product requirements document (PRD)

Status: Draft · Updated: 2026-12-06

| Field                    | Value                                                        |
| :----------------------- | :----------------------------------------------------------- |
| **Product**              | NorthGTM: local-first GTM agent platform                     |
| **Status**               | Draft v1.1 (GTM-first)                                       |
| **Target platforms**     | Desktop (Electron: Windows, macOS, Linux) and web            |
| **License**              | Apache License 2.0 today; final licence is open decision 9   |
| **Design contract**      | [`docs/design-system/design.md`](../design-system/design.md) |
| **Terminology contract** | [`docs/product-terminology.md`](../product-terminology.md)   |

Each requirement carries a status: **Built** (in the code on the development
branch, with tests, not yet released), **Partial**, or **Planned**. Screens
are in [product features and user interface](../05-design/product-features-and-ui.md);
build order for the GTM-first UI is in the [UI build plan](../05-design/ui-build-plan.md).

---

## 1. Vision and positioning

NorthGTM is a local-first, model-agnostic GTM agent platform. Agents research
accounts and draft outreach; every claim cites a source the agent actually
opened; a named person approves every draft; and customer data, drafts and
keys stay on the user's machine.

The product is **GTM-first**: it opens on GTM work, a Space is a GTM
workspace, and a Session is work on an account or a campaign. The underlying
agent platform (open-ended Sessions, workforce, browser, terminal, connectors)
stays available as a secondary tool.

### Why NorthGTM

- **Evidence first:** claims without an opened source are flagged, and drafts
  that rely on them cannot be approved.
- **A person approves:** nothing is sent without a named reviewer; decisions
  are final and recorded.
- **Local first:** data and credentials stay local. GTM runs use your own
  API key for a cloud model or a local model through Ollama.
- **Open source:** built only on free and open-source frameworks.
- **Real execution:** Session agents use a real browser, terminal, files and
  MCP connectors. GTM runs today use a read-only page-fetch tool; search and
  browser research are planned.

Market position: data platforms (Clay, Apollo, ZoomInfo) now add AI research
and writing on top of their contact data; autonomous AI SDRs (11x, Artisan)
send on their own; sales engagement suites (Outreach, Salesloft, HubSpot,
Salesforce) add AI to sequencing. NorthGTM automates research and drafting
with a source for every claim, runs locally, and keeps sending a human
decision. See the [competitive landscape](../03-market/competitive-landscape.md).

---

## 2. Personas and jobs to be done

| Persona                   | Pain                                                   | Job with NorthGTM                                                         |
| :------------------------ | :----------------------------------------------------- | :------------------------------------------------------------------------ |
| **Founder / head of GTM** | Covers sales, marketing and ops with little headcount. | Research target accounts and approve drafts from one place.               |
| **SDR / AE**              | Hours of account research and personalisation.         | Get a cited brief and a checked draft per account, then decide.           |
| **Product marketer**      | Stale battlecards and scattered launch assets.         | Keep competitive research cited and current (planned playbooks).          |
| **RevOps analyst**        | Manual exports and ad-hoc reporting.                   | Run pipeline digests and CRM clean-up in Sessions (planned Analyst role). |

---

## 3. Information architecture

The hierarchy from the [terminology contract](../product-terminology.md) is
unchanged: `Space → Session → Task`. GTM-first changes what each layer is
about, not its name or its backend contract.

- **Home** — the start page: drafts waiting for review, research in
  progress, recent accounts, and the next action. **Planned.**
- **Space** — a GTM workspace with its ICP, offer, brand voice, send policy,
  and CRM and mailbox connections, plus the existing files, memory, secrets
  and automations. **Partial:** Spaces exist; GTM settings do not.
- **Session** (backend `Project`) — work on one account or one campaign, or an
  open-ended Session. Keeps the conversation timeline, Dev mode and
  Information density. **Partial:** account and campaign framing is planned.
- **Task** — one step an agent carries out. **Built.**
- **Accounts, Review, Playbooks** — GTM views scoped to the active Space.
  **Partial:** Accounts and Review are built but not yet scoped to a Space;
  the Playbooks library is planned.
- **Run** — one playbook execution; it ends with a draft in Review and never
  sends. **Built.**

---

## 4. Functional requirements

### P0: GTM core

#### FR-1: Playbooks — Partial

Playbooks are versioned YAML files in `content/playbooks/` run by the
playbook runner (`libs/gtm`). The only allowed send policy is
`human_approval`.

| Playbook                            | Output                                          | Status  |
| :---------------------------------- | :---------------------------------------------- | :------ |
| Account research and outreach draft | Cited research brief, email draft in Review     | Built   |
| Competitive battlecard              | Cited battlecard with objection handling        | Planned |
| Outbound sequence                   | Multi-touch email and LinkedIn sequence         | Planned |
| Launch kit                          | Positioning brief, announcement, enablement     | Planned |
| Weekly pipeline digest              | Pipeline health report from a CSV or CRM export | Planned |

**Acceptance criteria:**

- Every run records the agent and prompt version for each output. **Built.**
- A failed step stops the run with the step and reason and creates no review
  item. **Built.**
- Playbooks are discovered from `content/playbooks/` without a hard-coded
  list. **Built.**

#### FR-2: Evidence and draft checks — Built

- Every claim cites at least one source the research tool opened during the
  run; cited sources that were never opened are dropped and recorded as
  unknowns.
- Drafts are checked for: claims cited, banned phrases, merge fields filled,
  recipient below the human-owned seniority, and word limit.
- A draft that fails a check cannot be approved.

#### FR-3: Review — Built

- Pending, approved and rejected filters; approve with a reviewer name;
  reject with a reason; decisions are final.
- **Planned:** edit before approving; reviewer identity from the signed-in
  user.

#### FR-4: GTM-first Home and navigation — Planned

- The app opens on Home; GTM views come first in navigation; Sessions remain
  available. See [UI build plan, Part 1](../05-design/ui-build-plan.md#part-1-home).

#### FR-5: Space as a GTM workspace — Planned

- Per-Space ICP, offer, brand voice and send policy, applied to every run in
  the Space.
- Runs, accounts and review items are scoped to a Space.
- See [UI build plan, Part 2](../05-design/ui-build-plan.md#part-2-space-as-a-gtm-workspace).

**Acceptance criteria:** a banned phrase set in a Space blocks approval of a
draft that uses it; two Spaces show different accounts and review items.

#### FR-6: Account and campaign Sessions with agent roles — Planned

- Start or continue a Session from an account or campaign; the Session shows
  what it is about and which roles worked in it.
- Researcher, Writer and Analyst as worker presets in the existing **Add
  worker** dialog.
- Session identifiers (`Project`, `project_id`) are not renamed or aliased.
- See [UI build plan, Part 3](../05-design/ui-build-plan.md#part-3-sessions-with-gtm-framing-and-agent-roles).

#### FR-7: GTM onboarding and empty states — Planned

- First run ends with a model, a GTM Space and a first account researched.
- Every GTM view has an empty state with one next action, localised in all
  UI languages.
- See [UI build plan, Part 4](../05-design/ui-build-plan.md#part-4-onboarding-and-empty-states).

### P1: Research depth and GTM stack

#### FR-8: Research tools — Partial

- Read-only web page fetch with source recording. **Built.**
- Search and browser tools for GTM runs. **Planned.**
- Buying signals (hiring, funding, launches). **Planned.**

#### FR-9: Connectors for CRM, mailbox and enrichment — Planned

- Set up through the existing connectors (MCP); secrets stay in encrypted
  per-Space storage and are never logged.
- Import accounts from CSV or a CRM.
- Failed authentication shows a clear recovery step.

#### FR-10: Sending — Planned

- Send approved drafts through a connected mailbox. Never without an
  approval, and never for a draft whose checks failed.

#### FR-11: Signal-driven and scheduled runs — Planned

- Automations start playbook runs (for example a new signup, or a weekly
  digest). Their drafts go to Review like any other run.

### P2: Platform

#### FR-12: Remove `camel-ai` from `server/` — Planned

- Replace the single `SlackAuth` import in
  `server/app/domains/trigger/service/app_handler_service.py` with a direct
  Slack client, and remove `camel-ai` from `server/pyproject.toml`.

#### FR-13: Engine boundary — Built

CAMEL stays the agent framework for the local runtime. GTM code depends only
on `northgtm_engine` (`AgentRunner`, `AgentSpec`, typed results) with a
CAMEL-backed adapter, so another framework can be added later without
rewriting GTM code. An import contract keeps `camel` out of every library
module except the adapter.

---

## 5. Non-functional requirements

| Category                 | Requirement                                                                                                                                                                       |
| :----------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Privacy and security** | Local-first by default; encrypted per-Space secrets; tool and file permission policies; the research fetch tool is read-only and refuses private and internal addresses.          |
| **Human control**        | No code path sends without an approved review item; approval is blocked while any check fails.                                                                                    |
| **Design system**        | Follow [`docs/design-system/design.md`](../design-system/design.md): reuse `src/components/ui`, semantic `ds-*` tokens, `DsIcon`, light and dark themes, keyboard use, 200% zoom. |
| **Terminology**          | Follow [`docs/product-terminology.md`](../product-terminology.md): visible copy uses Space, Session, Task; backend contracts keep `Project` and `project_id`.                     |
| **Quality gates**        | `npm run type-check`, `npm run check:design-tokens`, `npm run check:i18n`, `npm run check:boundaries`, `npm run build:web`, and the backend and library test suites.              |
| **Internationalisation** | All visible strings use `react-i18next` keys with parity across the 11 locales.                                                                                                   |

---

## 6. Milestones

| Milestone          | Scope                                                                          | Done when                                                                            | Status  |
| :----------------- | :----------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- | :------ |
| **Base platform**  | Rebranded desktop and web baseline, boundary checks, scripted end-to-end tests | All checks and suites pass in CI                                                     | Partial |
| **GTM core**       | FR-1 (one playbook), FR-2, FR-3, FR-8 (fetch), FR-13                           | A local model researches an account and the draft reaches Review with checks         | Built   |
| **GTM-first UI**   | FR-4 to FR-7                                                                   | A new user reaches a reviewed draft from first launch; Spaces carry GTM settings     | Planned |
| **Research depth** | FR-8 (search, browser, signals), FR-9 (import)                                 | Research uses search and browser and shows signals                                   | Planned |
| **More playbooks** | FR-1 remaining playbooks                                                       | Each playbook runs end to end with a local model                                     | Planned |
| **Sending**        | FR-10, FR-11                                                                   | An approved draft is sent through a connected mailbox; an unapproved draft cannot be | Planned |

The base platform milestone is Partial because desktop packaging of the GTM
libraries and a CI run on the branch are not yet verified.
