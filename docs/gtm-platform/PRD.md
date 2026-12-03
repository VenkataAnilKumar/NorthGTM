# NorthGTM — Product Requirements Document (PRD)

| Field                    | Value                                                        |
| :----------------------- | :----------------------------------------------------------- |
| **Product**              | NorthGTM — Local-First GTM Agent Platform                    |
| **Status**               | Draft v1.0                                                   |
| **Target Platforms**     | Desktop (Electron: Windows, macOS, Linux) + Web              |
| **License**              | Apache License 2.0                                           |
| **Design Contract**      | [`docs/design-system/design.md`](../design-system/design.md) |
| **Terminology Contract** | [`docs/product-terminology.md`](../product-terminology.md)   |

---

## 1. Product Vision & Positioning

**NorthGTM** is a **local-first, model-agnostic Go-To-Market (GTM) Agent Platform** that lets revenue, marketing, sales, and RevOps teams orchestrate specialized AI agents across web research, outbound messaging, competitive enablement, and pipeline analytics — while keeping proprietary ICP data, credentials, and customer files on their own machine.

### Why NorthGTM Wins

- **Local-First Trust**: Customer lists, CRM API keys, and pricing strategies stay in encrypted local Spaces rather than third-party SaaS clouds.
- **Model Agnostic**: Works with 20+ cloud LLMs (OpenAI, Anthropic, Gemini, Bedrock, Azure, DeepSeek, etc.) and 100% private local inference (Ollama, vLLM, LM Studio, llama.cpp).
- **Real Execution, Not Just Chat**: Agents operate a live embedded browser, real local terminal/Python environment, file workspace, and MCP connectors to deliver finished artifacts (CSVs, battlecards, sequences, decks, charts).

---

## 2. Target Personas & Jobs-to-be-Done (JTBD)

| Persona                     | Primary Pain Point                                               | Core JTBD with NorthGTM                                                                                       |
| :-------------------------- | :--------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| **Founder / Head of GTM**   | Wearing sales, marketing, and ops hats with limited headcount.   | Run end-to-end GTM playbooks (account lists → positioning → outreach → launch collateral) from one workspace. |
| **SDR / Account Executive** | Hours spent researching accounts and personalizing outreach.     | Enrich 20–50 target accounts with live buying signals and generate tailored multi-touch sequences in minutes. |
| **Product Marketer (PMM)**  | Stale competitive battlecards and scattered launch assets.       | Continuously monitor competitor sites/changelogs and auto-update battlecards, one-pagers, and launch kits.    |
| **RevOps / Growth Analyst** | Manual CSV exports, messy CRM data, and ad-hoc weekly reporting. | Run automated Python/SQL pipeline digests, funnel diagnostics, and webhook-driven lead enrichment loops.      |

---

## 3. Information Architecture

NorthGTM preserves the product hierarchy defined in [`docs/product-terminology.md`](../product-terminology.md):

- **Space** _(Campaign / Territory / Account Workspace)_ — Isolated work directory with its own ICP context, brand voice, Git repo, MCP servers, and encrypted secrets (`workspaceSecrets`).
- **Session** _(Backend: `Project`)_ — A focused GTM mission (e.g., _"Q1 Enterprise Outbound — FinTech"_), supporting multi-window pop-outs, Narrative view (Minimum/Moderate/Full density), and Dev mode (full tool trajectory).
- **Task** — Atomic deliverable executed by either a Focus Agent (single-agent harness) or the parallel GTM Squad (multi-agent workforce).

---

## 4. Functional Requirements

### P0 — Core GTM Experience (Release v1.1 · Phase 1 & 2)

#### FR-1: Built-In GTM Playbook Skills

Ship 5 Apache-2.0 skills inside `resources/example-skills/` (alongside `skill-creator` and `skill-security-auditor`):

| Skill ID                 | Deliverable Output                                                                                        | Primary Agent Tools           |
| :----------------------- | :-------------------------------------------------------------------------------------------------------- | :---------------------------- |
| `icp-account-research`   | Structured account table (Markdown + CSV) with firmographics, tech stack, triggers, and buyer contacts.   | Browser, Search, File Write   |
| `competitive-battlecard` | Competitor battlecard (overview, strengths/gaps, pricing signals, trap questions, objection handling).    | Browser, Search, Document     |
| `outbound-sequence`      | Personalized 4-touch email + LinkedIn sequence grounded in ICP & account research.                        | Memory, Document, File Write  |
| `gtm-launch-kit`         | Positioning brief, announcement blog draft, social posts, customer FAQ, and sales enablement email.       | Document, File Write          |
| `weekly-pipeline-digest` | Executive pipeline health report (stage conversion, velocity, at-risk deals, charts) from CSV/CRM export. | Terminal (Python), File Write |

**Acceptance Criteria**:

- All 5 skills are auto-discovered by `skillsStore.ts` and `skill_service.py` with zero hardcoded lists.
- Users can trigger any playbook in one click from the `Home` quick-start composer or `#skill-name` mention.

#### FR-2: GTM Agent Squad Personas

Configure specialized GTM workers in `backend/app/agent/` while preserving internal compatibility:

- **Scout** (`browser`) — Account discovery, web enrichment, competitor monitoring.
- **Outreach** (`social_media` / messaging) — Cold email sequences, LinkedIn outreach, social distribution.
- **Briefing** (`document`) — Battlecards, one-pagers, sales decks, launch briefs.
- **Telemetry** (`developer`) — RevOps Python/SQL analytics, CSV cleaning, chart generation.
- **Amplify** (custom/social worker) — Content repurposing across LinkedIn, X, and community channels.

**Acceptance Criteria**:

- Each GTM worker displays its role, description, and unified NorthGTM geometric avatar in Workforce Menu and Add Worker dialogs.
- Multi-agent runs clearly show parallel execution in the workflow graph (`@xyflow/react`) and session timeline.

#### FR-3: ICP Vault (Per-Space GTM Context)

Allow each Space to store canonical GTM context files (e.g., `icp-profile.md`, `brand-voice.md`, `product-positioning.md`) indexed into Space-scoped Qdrant memory.

**Acceptance Criteria**:

- Agents automatically read Space GTM context before generating research, outreach, or collateral.
- Context remains strictly isolated per Space (`space_id`).

#### FR-4: GTM Onboarding & Home Starter Experience

- Update onboarding illustrations (`src/assets/onboarding/*.svg`) to depict GTM workflows.
- Surface 1-click GTM Playbook starter prompts on `Home` (`HomeGreeting` / `SpaceQuickComposer`), fully localized via `react-i18next` and passing `npm run check:i18n` and `npm run check:design-tokens`.

---

### P1 — GTM Stack & Automation (Release v1.2 · Phase 3)

#### FR-5: GTM Stack Connector Presets (MCP)

Provide one-click MCP server configuration templates for:

- **CRM**: HubSpot, Salesforce
- **Enrichment**: Apollo, Clay, Exa
- **Communication**: Gmail, Outlook, Slack, LinkedIn
- **Docs & Analytics**: Notion, PostHog, Google Calendar

**Acceptance Criteria**:

- Secrets are stored via encrypted `electron/main/workspaceSecrets` (never logged or written to plain text).
- Failed auth or missing credentials surface clear recovery prompts.

#### FR-6: Signal Triggers (Event-Driven & Scheduled GTM Loops)

Ship pre-built trigger templates in `src/components/Trigger/`:

1. **Inbound Signup Enrichment (Webhook)**: New signup → Scout enriches company → Outreach drafts tailored welcome/outbound email → Slack alert.
2. **Competitor Watch (Weekly Cron)**: Check competitor pricing & changelog pages → diff changes → update battlecard.
3. **Monday Pipeline Digest (Weekly Cron)**: Analyze latest pipeline export → summarize risks & wins → notify Slack/email.

---

### P2 — Custom Open-Source AI Engine (Release v2.0 · Phase 4 & 5)

#### FR-7: Remove `camel-ai` from `server/`

- Replace the single `SlackAuth` import in `server/app/domains/trigger/service/app_handler_service.py` with native `httpx` / `slack-sdk`.
- Remove `camel-ai` from `server/pyproject.toml`.

#### FR-8: `NorthGTM Agent Engine` boundary

CAMEL stays the agent framework for the local runtime. New GTM code depends only on the `northgtm_engine` library (`AgentRunner`, `AgentSpec`, typed results), with a CAMEL-backed adapter, so another framework can be added later without rewriting GTM code.

**Acceptance Criteria**:

- `src/` and `electron/` require zero changes when an adapter is added (existing SSE/WebSocket streaming event schemas are preserved).
- GTM playbooks run end to end through `AgentRunner` with a scripted runner in tests and the CAMEL adapter in the app.

---

## 5. Non-Functional Requirements

| Category                 | Requirement                                                                                                                                                                                                            |
| :----------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Privacy & Security**   | Local-first execution by default; encrypted per-Space secrets; explicit tool/file permission policies (`backend/app/permission_policy/`); zero telemetry without opt-in.                                               |
| **Design System**        | 100% adherence to [`docs/design-system/design.md`](../design-system/design.md): reuse `src/components/ui` primitives, semantic `ds-*` tokens, `DsIcon`, light/dark themes, keyboard navigation, and 200% zoom support. |
| **Terminology**          | Follow [`docs/product-terminology.md`](../product-terminology.md): visible copy uses `Space / Session / Task`, while backend/API/DB contracts preserve `Project / project_id`.                                         |
| **Quality Gates**        | Every PR must pass `npm run type-check`, `npm run check:design-tokens`, `npm run check:i18n`, `npm run build:web`, and targeted unit/backend tests.                                                                    |
| **Internationalization** | All visible UI strings must use `react-i18next` keys across supported locales (`en-us` baseline + locale parity).                                                                                                      |

---

## 6. Release Milestones & Success Metrics

| Release                  | Scope                                                                                 | Key Success Criteria                                                                                                                           |
| :----------------------- | :------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| **v1.0 (Current)**       | Rebranded NorthGTM desktop & web baseline, local mode, clean license & brand assets   | Clean build (`type-check`, `check:design-tokens`, `check:i18n`, `build:web`), pushed to GitHub.                                                |
| **v1.1 (GTM MVP)**       | Phase 1 & 2 — 5 GTM Playbook skills, GTM Squad personas, ICP Vault, GTM Home starters | User can run all 5 GTM playbooks locally end-to-end and export ready-to-use Markdown/CSV deliverables in < 5 minutes.                          |
| **v1.2 (GTM Connected)** | Phase 3 — GTM Stack MCP presets & 3 Signal Trigger templates                          | At least 1 webhook-driven lead loop and 1 scheduled weekly digest running end-to-end with local/cloud models.                                  |
| **v2.0 (Native Engine)** | Phase 4 & 5 — `NorthGTM Agent Engine` boundary + CAMEL adapter                        | Zero `camel-ai` dependency in `server/`; GTM code reaches agents only through `northgtm_engine`; full feature parity across all GTM playbooks. |
