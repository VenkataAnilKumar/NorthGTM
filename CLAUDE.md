# NorthGTM

@AGENTS.md

NorthGTM is a local-first GTM agent platform for founders and small B2B sales
teams. It researches an account from real web pages, writes a brief where every
claim cites a page the agent opened, and drafts outreach that a person must
approve. It never sends anything itself. Positioning:
[product overview](docs/02-product/product-overview.md).

Deep memory lives in [`memory/`](memory/README.md). Check it before asking the
owner something already decided.

## Standing rules from the owner

- **Agent framework: CAMEL-AI only.** GTM library code reaches it only through
  `libs/engine`.
- **Upstream credit lives in `LICENSE` only.** NorthGTM is built on Eigent and
  CAMEL-AI; `LICENSE` credits both (owner, 2026-12-17). Don't name Eigent
  anywhere else in code or docs, and don't add upstream headers. Licence:
  Apache 2.0 (decision 9).
- **Local-first, no hosted domain.** Links point to
  `github.com/VenkataAnilKumar/NorthGTM`. Don't describe NorthGTM as a hosted
  service. Only the landing page in `site/` is on the web, on GitHub Pages
  (owner, 2026-12-28).
- **Free and open-source dependencies only.** Prefer none.
- **Use agents and skills** for multi-part work. Give agents disjoint files, or
  give each its own worktree and merge.
- **Docs follow [writing rules](docs/writing-rules.md).** Product docs describe
  only what works. Review notes go only in the
  [review log](docs/07-implementation/review-log.md).
- **No pull request unless asked.** Commit only verified work, and say what
  wasn't checked.
- **Commits carry the owner's name** (owner, 2026-12-28): the author is
  `Venkata` with the GitHub no-reply address of commit `b138bff`, and there is
  no Claude co-author or session line.
- **Turn, don't remove.** Every agent-platform feature becomes a GTM feature;
  none is removed. Map: [platform to GTM map](docs/05-design/platform-to-gtm-map.md).
- **Every phase runs six stages:** requirements, design, architecture,
  implementation, test, review, in that order, in one phase plan. Implement
  only after the owner approves the first three. See
  [how a phase is built](docs/07-implementation/phase-process.md).
- **Never build AI slop.** Everything shipped is specific, verified and
  needed. That means:
  - **Code:** no speculative features, unused abstractions, dead options,
    placeholder or fake data, or comments that restate the code. Each line
    serves a requirement in the phase plan.
  - **UI and copy:** real states and exact words from the design system; no
    filler, hype ("seamless", "powerful", "unlock"), emoji or decorative
    content. Say what happens, in as few words as work.
  - **Docs:** facts checked against the code; numbers, not adjectives; no
    padding or summaries (see the [writing rules](docs/writing-rules.md)).
  - **Agent output:** a claim cites a page the agent opened or becomes an
    unknown; a draft uses only cited claims. Never fill a gap with a guess.
  - **Claims about the work:** say what was run and what wasn't; never
    report a check that didn't happen.
- **Never send.** GTM has no send path; approval is a person's typed name.
  Phase 5 only saves approved emails to a mailbox's drafts folder, and a
  person sends them. Direct sending waits for decision 5's later step.

## Terms

| Term                          | Meaning                                                                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Brain**                     | Local Python agent runtime in `backend/`                                                                                                    |
| **Platform server**           | Local FastAPI + Postgres + Redis in `server/`, on `127.0.0.1:3001`                                                                          |
| **Space**                     | Workspace; holds GTM settings (ICP, offer, brand voice, send policy) and scopes GTM work                                                    |
| **Session**                   | Open-ended agent workspace; backend name **Project** (frozen)                                                                               |
| **Playbook**                  | YAML in `content/playbooks/`; five ship: `account-outreach`, `outbound-sequence`, `competitive-battlecard`, `launch-kit`, `pipeline-digest` |
| **Run**                       | One playbook execution; states running, completed, failed, cancelled                                                                        |
| **Brief / claim**             | Research output; each claim cites opened sources or is an unknown                                                                           |
| **Supported**                 | Claim cites an opened page and its quote is on it (not proof the page means it)                                                             |
| **Draft checks**              | Claims cited, No banned phrases, Merge fields filled, Recipient not human-owned, Recipient not suppressed, Length                           |
| **Review**                    | Approve, reject or edit a draft; failing checks block Approve                                                                               |
| **Offer**                     | Run input; backend name `angle`                                                                                                             |
| **Researcher/Writer/Analyst** | Agent roles; playbook agents `scout`/`outreach`/`analyst`, Session presets `researcher`/`writer`/`analyst`                                  |
| **Phase n**                   | Roadmap phase; **P0–P2** is priority; ADR phases are **A–D**                                                                                |

Full glossary: [memory/glossary.md](memory/glossary.md) and
[docs/04-specs/glossary.md](docs/04-specs/glossary.md).

## Repo map

| Path                                                          | What                                                         |
| ------------------------------------------------------------- | ------------------------------------------------------------ |
| `libs/gtm`, `libs/engine`                                     | GTM logic (evidence, checks, review, runner); CAMEL adapter  |
| `libs/contracts`                                              | JSON schemas; regenerate with `uv run northgtm-contracts`    |
| `backend/app/gtm`, `backend/app/controller/gtm_controller.py` | GTM store, service, fetch tool, `/gtm` API                   |
| `src/features/gtm`                                            | GTM UI (Accounts, account page, Review)                      |
| `src/components/ui`                                           | Design-system primitives                                     |
| `server/`                                                     | Platform server (accounts, models, Sessions history)         |
| `config/`                                                     | App build, test, lint and Tailwind settings                  |
| `site/`                                                       | Landing page: plain HTML, CSS and JS, no build               |
| `docs/`                                                       | Product, reference and planning docs; index `docs/README.md` |

## Checks

- Libs: `cd libs && uv run pytest -q`, `uv run ruff check .`,
  `uv run lint-imports`, `uv run northgtm-contracts --check`.
- Backend: `cd backend && uv run pytest tests/app/gtm tests/e2e_scripted -q`
  (full suite about 13 minutes; no `-n auto`, xdist isn't installed),
  `uv run ruff check`, `uv run lint-imports`.
- Frontend: `npm test -- <paths>`, `npm run type-check`,
  `npm run check:boundaries`, `npm run check:i18n`,
  `npm run check:design-tokens`, `npx eslint --config config/eslint.config.js <files>`.
- Docs: `npx prettier --check "docs/**/*.md"`,
  `npx --yes markdownlint-cli2 --config config/.markdownlint.json "docs/**/*.md"`, `git diff --check`.

## Current work

Phase 2.5, the GTM shell: all four parts built 2026-12-08; themes, zoom and
keyboard checked 2026-12-09. Phase 2's exit criteria still need a run on a
real machine with a local model. All open decisions (1 to 13) are made.
Phase 3, research depth: accepted by the owner 2026-12-11. Its search exit
criterion is open until a run on a real
machine with a 7B-or-larger local model ([memory/projects/phase-3.md](memory/projects/phase-3.md)).
Phase 3.5, quoted claims: accepted by the owner 2026-12-11 ([memory/projects/phase-3-5.md](memory/projects/phase-3-5.md)).
Phase 3.6, large pages: accepted by the owner 2026-12-11
([phase-3-6.md](docs/07-implementation/phases/phase-3-6.md)).
Phase 4, more playbooks: accepted by the owner 2026-12-15
([memory/projects/phase-4.md](memory/projects/phase-4.md)).
Phase 4.5, edit before approving: accepted by the owner 2026-12-15 ([memory/projects/phase-4-5.md](memory/projects/phase-4-5.md)).
Phase 5, save to drafts: accepted by the owner 2026-12-15
([memory/projects/phase-5.md](memory/projects/phase-5.md)).
Phase 6, HubSpot import: accepted by the owner 2026-12-16; a run with a real
HubSpot account is open
([memory/projects/phase-6.md](memory/projects/phase-6.md)).
Phase 7, campaigns: accepted by the owner 2026-12-17 ([memory/projects/phase-7.md](memory/projects/phase-7.md)).
Phase 8, Analyst role: accepted by the owner 2026-12-17; a digest run with a
local model on a real machine and a HubSpot deals load with a real account are
open ([memory/projects/phase-8.md](memory/projects/phase-8.md)).
Phase 9, scheduled runs: accepted by the owner 2026-12-20; S-13 and S-4
closed 2026-12-20; a firing on a real machine and a scheduled digest with a
real HubSpot account are open
([memory/projects/phase-9.md](memory/projects/phase-9.md)).
Phase 10, long lists: accepted by the owner 2026-12-21
([memory/projects/phase-10.md](memory/projects/phase-10.md)).
Phase 11, deleting GTM data: accepted by the owner 2026-12-22
([memory/projects/phase-11.md](memory/projects/phase-11.md)).
Phase 12, MCP server: accepted by the owner 2026-12-22; a connection from an
outside agent on a real machine is open
([memory/projects/phase-12.md](memory/projects/phase-12.md)).
Release 1.0.0: published by the owner 2026-12-23 as tag `v1.0.0` (`6cab179`).
Source only (owner, 2026-12-23).
Release 1.1.0, the first with installers: published 2026-12-28 as tag `v1.1.0`
(`69234e1`) ([review log](docs/07-implementation/review-log.md)).
Phase 13, installers: accepted by the owner 2026-12-25; a person installing it
on a real Windows computer and a real Mac is open, and signing waits for
certificates ([phase-13.md](docs/07-implementation/phases/phase-13.md)).
Phase 14, the cinematic look: requirements, design and architecture approved
2026-12-29; built and tested 2026-12-29; reviewed 2026-12-29, all 4 findings fixed; new pictures, docs step and acceptance open ([memory/projects/phase-14.md](memory/projects/phase-14.md)).
The real-machine and real-HubSpot items of Phases 2, 3, 6, 8, 9, 12 and 13 are one
list for the owner: [owner checks](docs/07-implementation/owner-checks.md).
Status and open items: [memory/projects/phase-2-5.md](memory/projects/phase-2-5.md)
and [memory/projects/phase-2.md](memory/projects/phase-2.md).
