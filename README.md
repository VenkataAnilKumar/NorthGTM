<div align="center">

![NorthGTM Header](./docs/assets/readme-header.png)

![Separator](./docs/assets/readme-separator.svg)

### NorthGTM — The Local-First GTM Agent Platform

Build, orchestrate, and automate Go-To-Market workflows with a custom multi-agent workforce running privately on your machine.

[GTM Platform Roadmap](./docs/02-product/product-overview.md) · [Feature Catalog](./docs/02-product/product-catalogue.md) · [Local Deployment](./server/README_EN.md) · [Design System](./docs/design-system/design.md) · [License](./LICENSE)

</div>

---

## Overview

**NorthGTM** is a local-first desktop and web **Go-To-Market (GTM) Agent Platform** for revenue, marketing, sales, and RevOps teams. It combines a single-agent harness and a parallel multi-agent workforce with built-in browser, terminal, document, MCP, and automation capabilities — keeping your ICP context, credentials, and workspace files under your control.

### Key Capabilities

- **Cited account research and outreach drafts** — A playbook researches an account from web pages it actually opens, writes a brief where every claim cites a source or is marked unknown, and drafts an email that must pass checks.
- **Human approval** — Every draft waits in Review for a named person to approve or reject it. Sending is not built yet; nothing leaves the app.
- **Single-Agent & Multi-Agent Sessions** — Run open-ended tasks with one agent or a workforce of parallel workers.
- **Structured Hierarchy (`Space → Session → Task`)** — Organize campaigns, accounts, and territories with isolated secrets, Git integration, and exportable Workspace Bundles.
- **Built-in Browser, Terminal & File Workspaces** — Live interactive webview browser, local PTY terminal, Monaco code viewer, and document previews.
- **MCP and Skills** — Connect custom Model Context Protocol (MCP) servers and reusable skills in Sessions. CRM and mailbox connectors for GTM are planned.
- **Signal Triggers & Automation** — Schedule recurring cron jobs or event-driven webhook automations backed by Celery + Redis.
- **Model Agnostic & Local-First** — Use 20+ cloud LLM providers or run fully locally via Ollama, vLLM, LM Studio, llama.cpp, and SGLang.

---

## Architecture

| Layer                             | Directory                                   | Tech Stack                                                                                                | Responsibility                                                                                             |
| :-------------------------------- | :------------------------------------------ | :-------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| **Desktop & Web UI**              | [`src/`](./src) & [`electron/`](./electron) | Electron 33, React 18, TypeScript, Vite, Tailwind CSS v4, Radix UI, Zustand, React Flow, Monaco, xterm.js | Desktop shell, multi-window sessions, embedded browser/terminal, workflow graph, and web build.            |
| **Local Agent Runtime ("Brain")** | [`backend/`](./backend)                     | Python 3.11 (`uv`), FastAPI, Uvicorn, Qdrant, OpenTelemetry                                               | Local single-agent & multi-agent execution, toolkits, MCP, skills, memory, permissions, and workspace Git. |
| **Platform API Server**           | [`server/`](./server)                       | Python 3.12 (`uv`), FastAPI, SQLModel, Alembic, PostgreSQL, Celery, Redis                                 | Auth, spaces, chat persistence, model providers, triggers/automations, and remote session control.         |

---

## Getting Started (Local Standalone Mode)

### Prerequisites

- **Node.js** 18–22 and `npm`
- **Python** 3.11 (`backend/`) and 3.12 (`server/`) with [`uv`](https://docs.astral.sh/uv/)
- **Docker Desktop** (for local PostgreSQL + Redis + API server)

### 1. Start the Local Platform Server

```bash
cd server
cp .env.example .env
docker compose up --build -d
```

See [server/README_EN.md](./server/README_EN.md) for full local deployment details and Swagger docs (`http://localhost:3001/docs`).

### 2. Configure Local Frontend Mode

Create `.env.development` in the project root:

```env
VITE_BASE_URL=/api
SERVER_URL=http://localhost:3001
VITE_PROXY_URL=http://localhost:3001
VITE_SITE_URL=http://localhost:5173
VITE_USE_LOCAL_PROXY=true
```

### 3. Install & Run

```bash
npm install
npm run dev
```

To run the web-only frontend:

```bash
npm run dev:web
```

---

## Common Scripts

| Command                           | Purpose                                                           |
| :-------------------------------- | :---------------------------------------------------------------- |
| `npm run dev` / `npm run dev:web` | Launch Electron desktop app or web dev server                     |
| `npm run build:web`               | Build standalone web bundle (`dist-web/`)                         |
| `npm run type-check`              | Run TypeScript checks (`tsc --noEmit`)                            |
| `npm run check:design-tokens`     | Verify theme contrast, token usage, icon rules, and CSS standards |
| `npm run check:i18n`              | Verify locale parity and source i18n coverage                     |
| `npm run generate:brand-assets`   | Regenerate NorthGTM PNG/ICO/ICNS icons and wordmarks              |
| `npm test`                        | Run Vitest suite                                                  |

---

## Documentation

- [Documentation index](./docs/README.md): every product, market, technical and user document with its status
- [Getting started](./docs/guides/getting-started.md)
- [Product Requirements Document (PRD)](./docs/04-specs/prd.md)
- [GTM Platform Architecture & Roadmap](./docs/02-product/product-overview.md)
- [Feature Catalog & Naming Matrix](./docs/02-product/product-catalogue.md)
- [Product Terminology Contract](./docs/product-terminology.md)
- [Design System Guideline](./docs/design-system/design.md)
- [Model Capabilities](./docs/model-capabilities.md)
- [ADR 0001: Repository Structure](./docs/architecture/0001-repository-structure.md)

<br/>

![NorthGTM Banner](./docs/assets/readme-banner.png)

---

## License

Licensed under the [Apache License 2.0](./LICENSE).
