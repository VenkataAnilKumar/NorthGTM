# Review log

Status: Current · Updated: 2026-12-06

A dated record of finished work: what was built, what was checked and what was
not. It also lists every place where documents and code disagree, so they can
be fixed on purpose rather than silently. Newest entries go at the end.

## 2026-12-06: product documentation set

**Built.** Moved the product docs into numbered areas (01 to 07 plus guides)
and added the [docs index](../README.md). New documents: brand and naming,
product definition, competitive landscape, market assessment, glossary, user
stories, user journeys, approval and send policy, evidence and citation model,
GTM API reference, open decisions, roadmap and five user guides.

**Checked.** Every document was written from the code (`libs/gtm`,
`libs/engine`, `backend/app/gtm`, `backend/app/controller/gtm_controller.py`,
`src/features/gtm`, `content/playbooks`) and the English locale strings.
Prettier, markdownlint and `git diff --check` pass; relative links and anchors
resolve. Market facts cite their sources; facts that could not be confirmed
are marked "unverified".

**Not checked.** No document was tested in a running desktop app. Settings →
Models wording was described generically. Competitor ratings come from vendor
pages and press, not hands-on trials.

### Code that does not match the product intent

Each item is a small fix. They are listed here, not fixed, because this was a
documentation pass.

| #   | Finding                                                                                                                                                      | Where                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| 1   | GTM only works in the desktop app. In the web build the `/gtm` endpoints return 503 because local control authentication is not configured.                  | `backend/app/controller/gtm_controller.py`         |
| 2   | GTM agent turns are capped at 20 iterations. `NORTHGTM_AGENT_MAX_ITERATIONS` only affects Session agents.                                                    | `libs/engine/src/northgtm_engine/camel_adapter.py` |
| 3   | The UI sends an empty send policy, so defaults always apply. Drafts to VP or C-level contacts always fail "recipient not human-owned" and can't be approved. | `src/features/gtm/hooks.ts`                        |
| 4   | The send policy is documented as coming from the Space, but runs, accounts and review items have no Space.                                                   | `libs/gtm` `SendPolicy`                            |
| 5   | GTM picks the first valid model provider, not the one marked as default.                                                                                     | `src/features/gtm/modelSettings.ts`                |
| 6   | Accounts only refresh while a run is in progress.                                                                                                            | `src/features/gtm/hooks.ts`                        |
| 7   | Brain errors are shown to users as raw response text, sometimes JSON.                                                                                        | `src/features/gtm/api.ts`                          |
| 8   | Validation errors return HTTP 200 with `{code: 100}` instead of 422.                                                                                         | App-wide `RequestValidationError` handler          |
| 9   | Only `web` sources are checked against opened pages; `crm`, `file` and `human` sources are kept unchecked.                                                   | `restrict_to_opened_sources`                       |
| 10  | A claim citing a URL that redirected is dropped, because the final URL is recorded.                                                                          | `backend/app/gtm/fetch_tool.py`                    |
| 11  | Only the brief records provenance; drafts record none. PRD FR-1 says every output does.                                                                      | `libs/gtm` runner                                  |
| 12  | The playbook declares `requires: [browser, search]` but the runner never checks it; only `fetch_url` is given.                                               | `content/playbooks/account-outreach.yaml`, runner  |
| 13  | One invalid playbook file makes `GET /gtm/playbooks` return 500.                                                                                             | `backend/app/gtm/service.py`                       |
| 14  | The Accounts "Signals" column counts sources; nothing produces signals.                                                                                      | `src/features/gtm/accounts.ts`                     |
| 15  | A reviewer name or reason of only spaces returns 409 instead of a validation error.                                                                          | `gtm_controller.py`, `libs/gtm` review             |
| 16  | Local database defaults use a weak password (`123456`) on a published port.                                                                                  | `server/` Docker Compose                           |

### Documents that still need correcting

- **PRD:** FR-1 (provenance) and FR-2 (every claim checked) overstate the code;
  §1 says Clay and Apollo "leave writing to other tools", which is out of date;
  "free and open-source frameworks only" is not stated as a principle.
- **Product features and UI §5.3:** lists Contact title and Contact email as
  required; the dialog makes them optional.
- **Root README:** presents CRM and email connectors and parallel workers
  across research, messaging, collateral and analytics as available.
- **`src/features/gtm/README.md`:** names screens (Context, Plays, Signals)
  that don't match the catalogue.
- **ADR 0001:** still says "phase A next" with unchecked action items, though
  phase A and the CAMEL adapter are done.
- **Labels:** the playbook input `angle` reads "What we offer them" but the UI
  says "Offer"; the check label "Recipient not human owned" lacks the hyphen.
- **Source headers:** read "@ NorthGTM.ai", which looks like a hosted domain.
  The license itself is [open decision 9](open-decisions.md).

## 2026-12-06: feature map

**Built.** Added the [feature map](../02-product/feature-map.md) and the
[GTM capability taxonomy](../03-market/gtm-capability-taxonomy.md). The map
covers 24 capability areas from vendor research against an inventory of the
code (GTM layer, agent platform, desktop app, Brain and platform server).

**Checked.** Code evidence was read from the repository. Market evidence is
vendor claims: 11 vendor pages were read directly, the rest come from search
extracts and the existing market documents. Nothing was tested hands-on.

**New mismatches found.**

- Search toolkit needs Google search keys, a Querit key or a cloud proxy; Exa
  is listed in server settings but disabled in code.
- GitHub toolkit reads `GITHUB_ACCESS_TOKEN`; server settings name
  `GITHUB_TOKEN`.
- Sign-up (`/api/v1/register`) and one sign-in path (`/api/v1/login-by_stack`)
  call endpoints that `server/` does not have.
- Dispatch task API `/v1/tasks` returns 501.
- Slack triggers, permission presets, Git checkpoints, run fork, memory pin and
  consolidate, and Codex subscription sign-in exist but are not in the product
  catalogue.
- Settings → Channels and Settings → Extension are "Coming soon" placeholders.
- `libs/README.md` and `src/features/gtm/README.md` say TypeScript types are
  generated from contracts; they are hand-written and checked by a test.
- `GET /gtm/playbooks` exists but the UI hard-codes the playbook id.

## 2026-12-06: GTM fixes from the review

**Built.** Fixed findings 2, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15 and 16 from
the [documentation pass](#2026-12-06-product-documentation-set), plus two
label fixes:

- **2:** `NORTHGTM_GTM_MAX_ITERATIONS` sets the GTM agent turn cap (default 20).
- **5:** GTM uses the model marked as default in Settings → Models, or the
  first valid one.
- **6:** Accounts refresh every 15 seconds when idle, on window focus, and
  every 3 seconds while a run is researching; no overlapping requests.
- **7:** Brain errors are shown as short readable messages, never raw JSON.
- **9:** `crm`, `file` and `human` sources are dropped and recorded as
  unknowns until a tool can verify them.
- **10:** The fetch tool records both the requested and the final URL after a
  redirect; every hop still passes the address guard.
- **11:** Drafts record `produced_by` provenance; the brief and draft both
  record the playbook id and version.
- **12:** Playbooks declare real capabilities (`web_fetch`); a run that needs a
  missing capability is refused with 422 before anything is stored.
- **13:** An invalid playbook file is skipped with a warning; starting it
  returns 422.
- **14:** The Accounts column is labelled "Sources" in all 11 languages.
- **15:** A reviewer name or reason of only spaces is a validation error.
- **16:** Postgres and Redis publish on `127.0.0.1` only; the Postgres password
  comes from `POSTGRES_PASSWORD`.
- **Labels:** draft checks have translated labels ("Recipient not
  human-owned"); the playbook input `angle` is labelled "Offer"; the design doc
  no longer marks contact title and email as required.

**Checked.** Libs: 82 passed, 1 skipped; contract schemas up to date. Backend
GTM unit and scripted end-to-end tests: 65 passed. Frontend GTM tests: 80
passed. Type check, ESLint, import boundaries (backend, libs and frontend, no
baseline growth), i18n parity, ruff, Prettier and `git diff --check` pass.

**Not checked.** No run in the desktop app; light, dark and right-to-left
layouts were not looked at (only text changed).

**Still open.** Findings 1 (GTM in the web build), 3 and 4 (send policy from
the Space; needs [open decision 1](open-decisions.md)) and 8 (app-wide
validation responses) wait for a decision.
