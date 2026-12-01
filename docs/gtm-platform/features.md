# NorthGTM — Feature Catalog & Naming Matrix

This document lists NorthGTM's platform capabilities alongside recommended **Clean Operational** names (best for in-app UI navigation and clarity) and **Signature NorthGTM** names (using the North Star / navigation brand motif for flagship marketing and product pillars).

> **Note on technical contracts**: Preserve all frozen backend/API/database identifiers (`Space`, `Project`, `Task`, `project_id`, etc.) per [docs/product-terminology.md](../product-terminology.md).

---

## 1. Core Workspace & Execution

| Capability | Clean Operational Name | Signature NorthGTM Name |
| :--- | :--- | :--- |
| Multi-Agent Workforce | **GTM Squad** / **Agent Workforce** | **NorthGTM Crew** / **Mission Control** |
| Single-Agent Mode | **GTM Copilot** / **Focus Agent** | **Navigator** |
| Spaces (`Space`) | **Campaigns** / **GTM Spaces** | **Territories** / **Workspaces** |
| Sessions (`Session`) | **Runs** / **Sessions** | **Missions** / **Threads** |
| Workspace Bundles | **GTM Blueprints** | **Playbook Kits** |

## 2. Specialized GTM Agent Roles

| Role | Backing Toolkit | Clean Operational Name | Signature NorthGTM Name |
| :--- | :--- | :--- | :--- |
| Web & Account Research | Browser + Search / Exa | **Account Researcher** / **Prospecting Agent** | **Scout** |
| Outbound & Messaging | Document + Email / CRM MCP | **Outbound Writer** / **Sequence Agent** | **Outreach** / **Envoy** |
| Sales & Marketing Collateral | Document + Multimodal | **Collateral Studio** / **Enablement Agent** | **Briefing** / **Decksmith** |
| Funnel & CRM Analytics | Terminal + Python / SQL | **RevOps Analyst** / **Pipeline Analyst** | **Telemetry** / **Quant** |
| Social & Community Distribution | Browser + Social Connectors | **Social Growth Agent** | **Amplify** |

## 3. Playbooks, Skills & Knowledge

| Capability | Clean Operational Name | Signature NorthGTM Name |
| :--- | :--- | :--- |
| Pre-built GTM Workflows | **GTM Playbooks** | **Flight Plans** / **Routes** |
| Skills Library | **GTM Skills** | **Modules** / **Capabilities** |
| Qdrant Memory / Knowledge | **GTM Context** / **Brand Memory** | **North Star Context** / **ICP Vault** |
| Competitive Intelligence | **Battlecard Builder** | **Intel Radar** |

## 4. Automation, Signals & Integrations

| Capability | Clean Operational Name | Signature NorthGTM Name |
| :--- | :--- | :--- |
| Triggers / Cron / Webhooks | **GTM Automations** / **Signal Triggers** | **Autopilot** / **Signals** |
| CRM & App MCP Connectors | **GTM Stack** / **Integrations** | **Connectors** / **Bridge** |
| Remote Control | **Remote Ops** / **Live Steer** | **Command Link** |
| Local-First / Privacy Mode | **Private Local Mode** | **Local Vault** |

---

## Recommended Hybrid Naming Strategy

Use **Signature names for flagship pillars** and **Clean Operational names for everyday UI chrome**:

- **Hero Pillars**: `GTM Playbooks`, `Signal Triggers`, `ICP Vault`, and named GTM agents (`Scout`, `Outreach`, `Briefing`, `Telemetry`, `Amplify`).
- **UI Navigation**: `Spaces`, `Sessions`, `Tasks`, `Connectors`, `Automations`, `Settings` — keeping the interface calm, compact, and immediately legible for B2B teams.

---

## Current Built-in Platform Capabilities

1. **Agent Execution**: Single-agent harness, CAMEL-AI multi-agent workforce with React Flow graph, custom workers, and remote sub-agents.
2. **Workspaces**: `Space → Session → Task` hierarchy, multi-window sessions, split view, Dev mode vs. narrative timeline, Git integration, and exportable Workspace Bundles.
3. **Interactive Panes**: Embedded live webview browser, real local PTY terminal (`node-pty` + `xterm.js`), Monaco code editor, document/PDF/CSV/Markdown preview, and IDE open actions.
4. **Extensibility**: Local & remote MCP servers, pluggable skills, and built-in connectors (GitHub, Gmail, Google Calendar, Notion, Slack, LinkedIn, Reddit, X, Telegram, WhatsApp, Lark, RAG).
5. **Automation & Remote Control**: Scheduled cron & webhook triggers (Celery + Redis) and WebSocket remote session control.
6. **Model Agnostic & Local-First**: 20+ cloud and local model providers (Ollama, vLLM, LM Studio, llama.cpp, SGLang), Qdrant memory, encrypted local workspace secrets, and fine-grained tool/file permission policies.
7. **Desktop & Global Ready**: Electron desktop (Windows, macOS, Linux) + web build, light/dark multi-theme design system, and 11+ UI locales.
