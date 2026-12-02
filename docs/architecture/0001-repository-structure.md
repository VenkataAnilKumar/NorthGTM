# ADR 0001: Repository structure for scaling the repo and the product

- **Status:** Proposed
- **Date:** 2026-12-02
- **Scope:** folder layout, package boundaries, tooling, and the migration order

## Context

NorthGTM is a fork of an open-source local-first agent platform, rebranded
and being turned into a GTM agent platform. The code works and every test
suite passes, but the layout was built for a single general-purpose app.

What the repository looks like today:

| Area                          | Location                   | Notes                                                |
| ----------------------------- | -------------------------- | ---------------------------------------------------- |
| Desktop shell                 | `electron/`                | Imports shared code from `src/shared` and `src/lib`  |
| Renderer (desktop + web)      | `src/` (1,026 files)       | Features, design system, stores and i18n in one tree |
| Local agent runtime ("Brain") | `backend/`                 | Python 3.11, top-level package `app`, built on CAMEL |
| Platform server               | `server/`                  | Python 3.12, top-level package `app`                 |
| Vendored auth library         | `package/@stackframe`      | Used as `file:` dependency                           |
| Product content               | `resources/example-skills` | Bundled into the desktop app by path                 |

Problems that block scaling:

1. **No package boundaries.** One root `package.json`; desktop, web, design
   system and every feature share `src/`, so nothing builds, tests or is
   owned independently.
2. **The two Python services cannot share code.** Both name their package
   `app`, and nothing is shared, so API and event models are duplicated by
   hand on each side and in TypeScript.
3. **The main contract is hand-written.** The streamed run events (SSE) the UI
   depends on have no schema. Hand-written types drifted and caused 41 stale
   tests.
4. **No home for the GTM product.** GTM code would land beside generic agent
   code and import CAMEL directly, which makes a later engine change a rewrite.
5. **Very large files.** `backend/app/run_journal/store.py` (23,218 lines),
   `src/store/chatStore.ts` (9,355) and `electron/main/index.ts` (4,486).
6. **Duplicated release pipelines.** Four release workflows of about 450
   near-identical lines each.

Phase 1 progress (2026-12-02): `libs/` (gtm, engine, contracts) and
`content/playbooks` exist with tests and a CI job, and `src/features/gtm/`
is reserved. Still to do: the CAMEL adapter behind `northgtm_engine`, and
wiring the libraries into the local runtime and the desktop bundle.

Already addressed (2026-12-02): `package-lock.json` is committed and CI
installs with `npm ci`; CI runs the full Vitest suite, ESLint, i18n checks,
the backend tests and the platform server tests.

## Decision

Adopt this target layout, reached in phases (see Migration):

```text
northgtm/
├── apps/
│   ├── desktop/            # Electron main + preload, electron-builder, icons, signing
│   └── web/                # web entry: index.html + Vite config (thin shell)
├── packages/               # TypeScript (npm workspaces)
│   ├── client/             # React app shared by desktop and web
│   │   └── src/
│   │       ├── app/        # routing, layout, providers, host
│   │       ├── features/   # session/, space/, automation/, gtm/ ...
│   │       └── shared/     # cross-feature hooks, lib, stores
│   ├── shared/             # code used by BOTH Electron and the renderer
│   ├── ui/                 # design system: primitives, tokens, generated output
│   ├── api-client/         # GENERATED REST clients and run-event types
│   ├── i18n/               # locales and parity checks
│   └── config/             # shared eslint / tsconfig / tailwind presets
├── services/               # Python processes (uv workspace)
│   ├── brain/              # local agent runtime (from backend/), package stays `app`
│   └── platform/           # API + Celery (from server/), package stays `app`
├── libs/                   # Python libraries shared by services
│   ├── contracts/          # northgtm_contracts: REST models + run-event JSON Schema
│   ├── engine/             # northgtm_engine: agent engine interfaces + CAMEL adapter
│   └── gtm/                # northgtm_gtm: accounts, signals, plays, evidence, approvals
├── content/                # versioned product content
│   ├── skills/
│   ├── playbooks/          # GTM playbooks, validated by a schema
│   └── connector-presets/
├── tests/e2e/              # cross-app tests (unit tests live beside code)
├── docs/                   # product/, architecture/ (ADRs), design-system/, runbooks/
├── infra/                  # docker-compose (local), hosted deployment later
└── tooling/                # repository scripts and checks
```

### Principles

1. **Ship apps, share packages.** Desktop and web are thin shells over
   `packages/client`, so there is one product codebase.
2. **Feature folders, not file-type folders.** `features/gtm/` owns its
   screens, state and API calls end to end.
3. **One source for every contract.** Pydantic models in `libs/contracts`
   produce the OpenAPI spec for REST and JSON Schema for run events;
   `packages/api-client` is generated from both. Nothing is typed twice.
4. **Only the engine library touches the agent framework.** `libs/engine`
   wraps CAMEL behind NorthGTM interfaces (run an agent, register tools,
   orchestrate a play). Replacing CAMEL later changes one adapter.
5. **GTM is a domain library.** `libs/gtm` holds the core concepts (account,
   claim with source, play, draft, approval) as plain Python, used by the
   local runtime now and the hosted platform later.
6. **Content is data.** Playbooks, skills and connector presets are added
   without code changes and validated against a schema.

### Deliberately not doing

- **Renaming the Python `app` packages.** It touches 2,768 imports in about
  600 files for no functional gain once each service has its own folder.
  Only the new shared libraries get distinct names.
- **Unifying the Python version as part of this work.** Shared libraries
  declare `requires-python >= 3.11` and work in both services. Moving the
  runtime to 3.12 is a separate change, because the desktop app bundles a
  prebuilt 3.11 runtime and must be retested on every platform.
- **Turborepo and CODEOWNERS for now.** npm and uv workspaces plus CI path
  filters are enough at the current team size. Add them when builds get slow
  or there are several teams.

## Migration

Each phase is shippable on its own; feature work continues throughout.

| Phase    | Change                                                                                                                                                                                 | Risk   |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 0        | Committed lockfile; CI runs every suite (done)                                                                                                                                         | Low    |
| 1        | Add new code in new places: `libs/contracts`, `libs/engine` (CAMEL behind it), `libs/gtm`, `content/playbooks` with schema, `client` feature folder `features/gtm`. Nothing old moves. | Low    |
| 2        | Turn on npm and uv workspaces; extract `packages/shared` (Electron's imports), then `packages/ui`; generate `packages/api-client` and the run-event types                              | Medium |
| 3        | `git mv` `electron/`, `backend/`, `server/` into `apps/` and `services/` in one focused pull request; update packaging and CI; test desktop builds on macOS, Windows and Linux         | High   |
| Separate | Split `run_journal/store.py` and `chatStore.ts`; consolidate release workflows; optional Python 3.12 move                                                                              | Medium |

### What phase 3 must update

- `electron-builder.json`: bundles `backend/`, `resources/prebuilt` and
  `resources/example-skills` by path.
- Bundled Python scripts (`scripts/preinstall-deps.js`, `fix-venv-paths`,
  `fix-symlinks`) and the release workflows.
- `server/Dockerfile` and the root `.dockerignore` (build context is the repo root).
- Hard-coded `src/...` paths in `AGENTS.md`, `docs/design-system/design.md`,
  the design-token, icon and i18n check scripts, and Tailwind's `@config`.
- Use `git mv` and never move and edit a file in the same commit, so
  `git log --follow` and `git blame -C` keep history.

## Consequences

- GTM work starts immediately in a clean home (phase 1) without waiting for
  the big move.
- Contracts become generated, removing the class of drift that broke tests.
- The agent framework becomes replaceable.
- Phase 3 is a one-off cost concentrated in packaging; it should be merged
  when few other branches are open.
