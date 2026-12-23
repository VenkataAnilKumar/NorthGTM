# Glossary

UI wording first; frozen backend names in code font. The terminology contract
is [docs/product-terminology.md](../docs/product-terminology.md).

## Product terms

| Term                      | Meaning                                                                                          | Backend name                   |
| ------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------ |
| Space                     | Workspace; owns GTM settings and, from Phase 2, runs and review items                            | `space_id`                     |
| No Space                  | Group for GTM items created before Spaces scoped GTM data (decision 2)                           | `space_id` null                |
| Session                   | Open-ended agent workspace                                                                       | Project                        |
| Account                   | A company researched by GTM runs, keyed by domain                                                | `account_id`                   |
| Playbook                  | YAML steps run by the GTM runner; five ship (outreach, sequence, battlecard, launch kit, digest) | `content/playbooks`            |
| MCP server                | Local server for outside agents: ticked Spaces, token, daily limit (Phase 12)                    | `/gtm/mcp`, `started_by_agent` |
| Schedule                  | Campaign run or HubSpot digest started at set times while NorthGTM is open (Phase 9)             | trigger with `config.gtm`      |
| Run                       | One playbook execution                                                                           | playbook run                   |
| Research brief            | Researcher output: claims, sources, unknowns                                                     | `research_brief`               |
| Claim                     | One fact in a brief; cites sources                                                               | claim                          |
| Source                    | A web page the agent opened (`web`); other kinds are dropped as unknowns                         | source                         |
| Unknown                   | Something the agent looked for and couldn't establish                                            | unknown                        |
| Supported                 | Claim cites an opened page and its quote is on it                                                |                                |
| Draft                     | Writer output: email using only cited claims                                                     | `draft`                        |
| Draft checks              | Six checks that gate Approve                                                                     | `gtm-check-*` labels           |
| Send policy               | Banned phrases, max words, human-owned seniority threshold                                       | `SendPolicy`                   |
| Review                    | Approve or reject a draft with a typed reviewer name                                             | review item                    |
| Edit                      | A person's change to a pending item, kept beside the original; checks rerun on it                | `PlaybookRun.edit`             |
| Offer                     | What you're offering; shapes the draft                                                           | `angle`                        |
| Persona / Who to write to | Target role for the draft                                                                        | `persona`                      |
| Researcher                | Research agent role (playbook) and Session preset                                                | `scout`; preset `researcher`   |
| Writer                    | Draft agent role (playbook) and Session preset                                                   | `outreach`; preset `writer`    |
| Home                      | GTM start page: Needs review, Researching, Recent accounts, playbooks                            | `/gtm?view=home`               |
| Account Session           | Session started from an account page, seeded with its cited claims                               | `session_links`                |
| Analyst                   | Digest summary role (playbook) and Session preset                                                | `analyst`; preset `analyst`    |
| Approval mode             | Space setting gating Session tool calls: Read only, Ask me first, Approve for me, Full access    | permission policy              |

## Code and infrastructure

| Term               | Meaning                                                                    |
| ------------------ | -------------------------------------------------------------------------- |
| Brain              | Local agent runtime, `backend/` (Python 3.11, CAMEL-AI)                    |
| Platform server    | `server/` (Python 3.12, FastAPI, Postgres, Redis), API on `127.0.0.1:3001` |
| GTM store          | SQLite store in `backend/app/gtm/store.py`                                 |
| Local-control auth | Desktop-only capability header guarding `/gtm`; 503 in the web build       |
| `CamelRunner`      | CAMEL adapter in `libs/engine`; GTM libs reach CAMEL only through it       |
| Contracts          | JSON schemas in `libs/contracts`, generated, checked by a test             |
| Fetch tool         | `fetch_url`: GET only, address guard per redirect hop, input leak guard    |
| Boundary checks    | `lint-imports` (Python) and `check:boundaries` (frontend, 45 baselined)    |

## Planning labels

| Label      | Meaning                                                            |
| ---------- | ------------------------------------------------------------------ |
| Phase 0–8  | Roadmap phases ([roadmap](../docs/07-implementation/roadmap.md))   |
| P0, P1, P2 | Story priority                                                     |
| A–D        | ADR 0001 structure-migration phases (A done, B next)               |
| FR-n       | PRD requirement                                                    |
| US-n       | User story (US-01 to US-38)                                        |
| E1–E8      | Market hypotheses in the market assessment                         |
| Decision n | [Open decisions](../docs/07-implementation/open-decisions.md) 1–12 |
