# ADR 0001: Repository structure for scaling the repo and the product

- **Status:** Accepted (phases 0, 1 and A done; phase B next)
- **Date:** 2026-12-02
- **Deciders:** project owner
- **Scope:** folder layout, package boundaries, tooling, and the migration order

## Context

NorthGTM is a local-first agent platform (desktop and web) that is being
turned into a GTM agent platform. The code works and every test suite
passes, but the layout was built for a single general-purpose app.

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

1. **No package boundaries, inside or between folders.** One root
   `package.json`; desktop, web, design system and every feature share
   `src/`. Within the code, 21 of 29 `backend/app` packages form one import
   cycle (98% of the lines), and 10 of 19 `src/` folders do too (upward
   imports, e.g. `lib` importing `store` 65 times before phase A). Moving folders without
   breaking these cycles would not create real boundaries.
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
│   ├── toolkits/           # later: the toolkit wrappers, the stable adapter over CAMEL toolkits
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
4. **New code reaches the agent framework only through the engine library.**
   CAMEL stays the framework. `libs/engine` wraps it behind NorthGTM
   interfaces for new (GTM) code, so adding another framework later is one
   adapter there. The existing runtime is not behind this boundary: it
   subclasses CAMEL agents and workforces, overrides about 15 private
   methods, and wraps about 40 CAMEL toolkits. Replacing CAMEL in the
   runtime would be a project, not an adapter swap.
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

## Options considered

| Option                                                | Complexity | Risk          | Result                                                        |
| ----------------------------------------------------- | ---------- | ------------- | ------------------------------------------------------------- |
| A. Keep the layout, add only GTM code                 | Low        | Low           | Cycles keep growing; every new feature deepens them           |
| B. Move folders now (apps/, services/)                | High       | High          | New names, same cycles; breaks packaging for no real boundary |
| C. Guardrails first, then extract, then move (chosen) | Medium     | Low to medium | Boundaries are enforced by tools before any file moves        |

Trade-off: C delivers the final layout later than B, but each step ships on
its own and the baseline proves progress. A is cheapest today and most
expensive once GTM features depend on the current structure.

## Layering rules

Imports may only go **downward**. Enforced in CI by `import-linter` (Python)
and an import-boundary ESLint rule (TypeScript), with a recorded baseline of
today's violations that may only shrink. New code, `libs/` and
`features/gtm` are strict from the start. Layer assignments are a starting
point and may be adjusted where the code disagrees.

`services/brain` (`backend/app`), lowest first:

1. `run_context`, `utils`, `auth`, `file_access`, `hardware`
2. `model`, `component`, `workspace_config`, `permission_policy`, `run_journal`
3. `run_runtime`, `run_sync`, `memory`, `hands`, `workspace_git`
4. `workspace_runtime`, `workspace_bundle`, `router_layer`
5. `agent`, `remote_sub_agent`
6. `service`
7. `controller`

`packages/client` (`src/`): (1) `types`, `style`, `assets`; (2) `lib`, `api`,
`host`, `i18n`, `shared`; (3) `store`, `service`, `hooks`; (4) `components`;
(5) `features/<name>/` (no feature imports another's internals; each exposes
an `index.ts`); (6) `pages`, `routers`.

Measured at file level, before and after the first moves of phase A
(2026-12-03):

| Side     | Violating imports at the start | Baseline now | Moved                                                                                                                           |
| -------- | ------------------------------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | 113                            | 50           | task lock to `run_runtime`, workforce files to `agent/workforce`, `active_timeout` and `execution_observation` to `run_context` |
| Frontend | 108                            | 45           | 26 orchestration modules from `lib/` to `service/orchestration/`; the human-interaction types to `lib/humanInteractionTypes.ts` |

An earlier package-level count gave 127 backend and 72 frontend violations;
the file-level numbers above are the ones the checks enforce.

## Migration

Each phase is shippable on its own; feature work continues throughout. No
folder moves until the cycles are broken.

| Phase    | Change                                                                                                                                                            | Risk   |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 0        | Committed lockfile; CI runs every suite (done)                                                                                                                    | Low    |
| 1        | New code in new places: `libs/gtm`, `libs/engine`, `libs/contracts`, `content/playbooks`, `src/features/gtm` (done, including the CAMEL adapter and Brain wiring) | Low    |
| A        | Boundary checks with a shrinking baseline; move the few misplaced files (no folder moves)                                                                         | Low    |
| B        | npm and uv workspaces; extract `shared`, `ui`, `i18n` once verified to sit outside the cycles; generate `api-client` and run-event types                          | Medium |
| C        | Break remaining cycles as features touch them; extract `libs/toolkits` once decoupled                                                                             | Medium |
| D        | `git mv` `electron/`, `backend/`, `server/` into `apps/` and `services/` in one pull request; test desktop builds on all platforms                                | High   |
| Separate | Split `run_journal/store.py`, `chatStore.ts`, `electron/main/index.ts`; consolidate release workflows; optional Python 3.12 move                                  | Medium |

Ownership: add CODEOWNERS and Turborepo when there is a second team or builds
get slow; write an ADR for each structural decision. `resources/example-skills`
moves to `content/skills` in phase D, since the desktop bundle references it by path.

### What phase D must update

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
- Phase D is a one-off cost concentrated in packaging; it should be merged
  when few other branches are open.

## Action items

1. [x] Phase A: add `import-linter` and the TypeScript boundary rule with baselines; wire into CI
2. [x] Move the misplaced task-lock and workforce files
3. [x] Write the CAMEL-backed `AgentRunner` in `libs/engine`
4. [ ] Phase B: workspaces and `packages/ui`, `shared`, `i18n` extraction (verify they sit outside the cycles first)
5. [ ] Re-measure file and import counts before phase D
