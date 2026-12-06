# NorthGTM — GTM Agent Platform Architecture & Roadmap

NorthGTM evolves the open-source, local-first multi-agent Cowork foundation into a dedicated **Go-To-Market (GTM) Agent Platform** for revenue, marketing, sales, and RevOps teams.

## How Core Primitives Map to GTM Workflows

| Platform Layer                        | Current Codebase Module                                                         | GTM Platform Role                                                                                                                                                                   |
| :------------------------------------ | :------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Spaces (`Space → Session → Task`)** | `src/store/spaceStore.ts`, `server/app/domains/space`                           | **Campaigns / Accounts / Territories** — isolated work directories holding ICP docs, brand voice, pricing sheets, and encrypted CRM credentials (`electron/main/workspaceSecrets`). |
| **Multi-Agent Workforce**             | `backend/app/agent/`                                                            | **Specialized GTM Squad** — parallel execution across Account Researcher, Outbound Writer, Collateral Studio, RevOps Analyst, and Social Growth agents.                             |
| **Single-Agent Harness**              | `backend/app/agent/`                                                            | **GTM Copilot / Navigator** — focused, rapid single-agent execution for ad-hoc research, drafting, or analysis.                                                                     |
| **MCP & Connectors**                  | `backend/app/controller/mcp_controller.py`, `src/lib/connectorIcons.ts`         | **GTM Stack Integrations** — HubSpot, Salesforce, Apollo, Clay, LinkedIn, Stripe, Gong, Gmail/Outlook, Slack, Notion, PostHog/GA4.                                                  |
| **Skills & Workspace Bundles**        | `resources/example-skills/`, `src/components/WorkspaceBundle`                   | **GTM Playbooks & Blueprints** — packaged, repeatable workflows (ICP Enrichment, Competitive Battlecard, Account-Based Outreach, Launch Kit, Weekly Pipeline Digest).               |
| **Triggers & Automation**             | `src/components/Trigger`, `server/app/domains/trigger`                          | **Signal Triggers & Autopilot** — event-driven webhooks (new signup → enrich → draft outreach → notify Slack) and recurring cron digests.                                           |
| **Memory (Qdrant)**                   | `backend/app/memory/`, `backend/app/lightweight_memory/`                        | **ICP Vault / GTM Context** — persistent positioning, objection-handling library, tone guidelines, and win/loss notes.                                                              |
| **Embedded Browser & Terminal**       | `src/components/BrowserAgentWorkspace`, `src/components/TerminalAgentWorkspace` | Live prospect/competitor web research and Python/SQL RevOps analytics & CSV/CRM hygiene.                                                                                            |

## Phased Transformation Roadmap

### Phase 1 — GTM Positioning, Copy & Starter Templates

- Align README, onboarding slides (`src/components/InstallStep/Carousel.tsx`), empty states, and suggested starter prompts with GTM use cases:
  - _"Research 20 target accounts and build an ICP enrichment sheet"_
  - _"Draft a competitive battlecard with objection handling"_
  - _"Create a 4-touch outbound sequence tailored to VP Engineering personas"_

### Phase 2 — GTM Agent Personas & Default Workforce

- Define GTM-native worker prompts and factories in `backend/app/agent/prompt.py` and `backend/app/agent/factory/`:
  - **Account Researcher (`Scout`)**
  - **Outbound Writer (`Outreach`)**
  - **Collateral Studio (`Briefing`)**
  - **RevOps Analyst (`Telemetry`)**
  - **Social Growth (`Amplify`)**

### Phase 3 — GTM Skills & Pre-Configured MCP Connectors

- Ship built-in GTM Playbook skills in `resources/example-skills/`:
  - `icp-research`
  - `competitive-battlecard`
  - `outbound-sequence`
  - `launch-readiness-kit`
  - `pipeline-digest`
- Add one-click MCP connector presets for CRM, enrichment, email, and analytics tools.

### Phase 4 — GTM-Native UI Surfaces

- Add a **GTM Playbooks Hub** on `Home`.
- Add structured GTM artifact views (lead table + CSV/CRM export, email sequence preview, battlecard viewer).
- Add pre-built **Signal Trigger** templates (signup enrichment, competitor change alerts, weekly pipeline report).

## Related Documentation

- [Product Requirements Document (PRD)](./PRD.md)
- [Product features and user interface](./product-features-and-ui.md)
- [Feature Catalog & Naming Matrix](./features.md)
- [Product Terminology Contract](../product-terminology.md)
- [Design System Guideline](../design-system/design.md)
- [Model Capabilities](../model-capabilities.md)
