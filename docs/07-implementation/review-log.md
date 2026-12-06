# Review log

Status: Current · Updated: 2026-12-06

Dated record of work done, what was checked, and every known mismatch between
the docs and the code. Newest entries last. Product docs link here instead of
carrying review notes themselves.

## Open issues

Code that doesn't match the product intent yet.

| #   | Issue                                                                                                                                                 | Where                                       | Needs                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | --------------------------------------- |
| 1   | GTM works only in the desktop app. In the web build `/gtm` returns 503 because local-control auth isn't configured.                                   | `backend/app/controller/gtm_controller.py`  | Web auth for `/gtm`                     |
| 3   | The UI sends an empty send policy, so defaults always apply. Drafts to VP or C-level contacts fail "Recipient not human-owned" and can't be approved. | `src/features/gtm/hooks.ts`                 | [Decision 1](open-decisions.md)         |
| 4   | The send policy is meant to come from the Space, but runs, accounts and review items have no Space.                                                   | `libs/gtm` `SendPolicy`                     | [Decision 1](open-decisions.md)         |
| 8   | Validation errors return HTTP 200 with `{code: 100}` instead of 422.                                                                                  | App-wide `RequestValidationError` handler   | App-wide change                         |
| 17  | Accounts and Review are built from the newest 200 items; older ones don't show.                                                                       | `src/features/gtm/accounts.ts`, `/gtm/runs` | Server-side query                       |
| 18  | `backend/app/gtm/service.py` imports CAMEL to build the model; the import contract covers `libs/` only.                                               | `backend/app/gtm/service.py`                | Model construction behind `libs/engine` |
| 19  | "Supported" means the claim cites a page the agent opened, not that the page says it.                                                                 | `libs/gtm` evidence                         | Excerpt check or rename; accuracy audit |
| 20  | Provenance has no model identity or Space settings version; fetched pages aren't saved.                                                               | `libs/gtm`, `backend/app/gtm/fetch_tool.py` | Provenance and snapshot fields          |
| 21  | Search toolkit needs Google or Querit keys or a cloud proxy; Exa is listed in server settings but disabled in code.                                   | `backend/app` toolkits                      | Config cleanup                          |
| 22  | GitHub toolkit reads `GITHUB_ACCESS_TOKEN`; server settings name `GITHUB_TOKEN`.                                                                      | `backend/app` toolkits, `server/`           | One name                                |
| 23  | Sign-up (`/api/v1/register`) and `/api/v1/login-by_stack` call endpoints `server/` doesn't have. `/v1/tasks` returns 501.                             | `src/api`, `server/`                        | Remove or implement                     |
| 24  | `GET /gtm/playbooks` exists but the UI hard-codes the playbook id.                                                                                    | `src/features/gtm`                          | Playbook picker (Phase 4)               |
| 25  | `SECURITY.md` has no agent or GTM scope.                                                                                                              | `SECURITY.md`                               | Add scope and links                     |

Docs still to write: threat model, data inventory, audit trail spec, secrets
management, responsible web research policy (before Phase 3), playbook
authoring guide (before Phase 4), sending and deliverability spec (before
Phase 5), launch plan, pricing and packaging, metrics and event spec. The risk
register lives in the [market assessment](../03-market/market-assessment.md).

## 2026-12-06: product documentation set

**Done.** Moved the product docs into numbered areas (01 to 07 plus guides),
added the [docs index](../README.md), and wrote the brand, product, market,
spec, technical and planning docs and five user guides.

**Checked.** Written from the GTM code and the English locale strings.
Prettier, markdownlint, `git diff --check` and relative links pass.

**Not checked.** No doc was tested against a running desktop app. Competitor
facts come from vendor pages and press, not hands-on trials.

Found 16 mismatches between docs and code; 12 were fixed in the next entry.
The rest are in [Open issues](#open-issues).

## 2026-12-06: feature map

**Done.** Mapped 24 GTM capability areas from vendor research against the
code. Found the toolkit, sign-up and playbook issues now listed as open issues
21 to 24, and platform features missing from the catalogue (Slack triggers,
permission presets, Git checkpoints, run fork, memory pin, Codex sign-in),
since added.

## 2026-12-06: GTM fixes

**Done.**

- `NORTHGTM_GTM_MAX_ITERATIONS` sets the GTM agent turn cap (default 20).
- GTM uses the model marked default in **Settings** > **Models**, else the
  first valid one.
- Accounts refresh every 15 seconds when idle, on window focus, and every 3
  seconds while a run is researching.
- Brain errors show as short readable messages, never raw JSON.
- `crm`, `file` and `human` sources are dropped and recorded as unknowns until
  a tool can verify them.
- The fetch tool records the requested and final URL after a redirect; every
  hop passes the address guard.
- Drafts record `produced_by` provenance, like the brief.
- Playbooks declare capabilities (`web_fetch`); a run that needs a missing
  capability gets 422 before anything is stored.
- An invalid playbook file is skipped with a warning.
- The Accounts column is "Sources" in all 11 languages.
- A reviewer name or reason of only spaces is a validation error.
- Postgres and Redis publish on `127.0.0.1` only; the password comes from
  `POSTGRES_PASSWORD`.
- Draft checks have translated labels; the playbook input `angle` reads
  "Offer".

**Checked.** Libs 82 passed, 1 skipped; backend GTM and end-to-end 65 passed;
frontend GTM 80 passed; full backend suite 4,634 passed. Type check, ESLint,
import boundaries, i18n parity, ruff and Prettier pass.

**Not checked.** No run in the desktop app; light, dark and right-to-left
layouts not reviewed.

## 2026-12-06: product docs review

**Done.** Reviewed the docs as a GTM agent platform's documentation (strategy,
requirements, trust). Main findings: contradictions on target user, model
support, Analyst phase and phase order; overstated "Built" claims; no
compliance, retention or sending-safety requirements; "Supported" weaker than
its name; missing trust docs; one security issue in code. Findings were folded
into the docs rewrite and [Open issues](#open-issues).

## 2026-12-06: local server hardening

**Done.** The platform server API publishes on `127.0.0.1:3001` by default
(`NORTHGTM_API_BIND` to change it), because `POST /api/v1/user/auto-login`
returns a token without credentials and provider responses include the stored
model API key for the local app. `start_server.sh` generates a 64-character
`secret_key` when it's missing, shorter than 32 characters or an example
value; the server logs an error at startup if it's weak. `.env.example` now
sets `secret_key=change-me`.

**Checked.** 8 unit tests for the secret check pass.

**Not checked.** Docker Compose and `start_server.sh` were not run end to end.

**Kept on purpose.** `ProviderOut` still returns `api_key`; the desktop app
reads it for GTM model settings and chat.
