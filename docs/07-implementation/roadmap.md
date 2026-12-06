# NorthGTM roadmap

Status: Draft · Updated: 2026-12-06

This document orders NorthGTM's work into phases, each with its status, scope
and exit criteria. Product phases come from the
[PRD milestones](../04-specs/prd.md#6-milestones), the
[product overview roadmap](../02-product/product-overview.md#roadmap) and the
[UI build plan](../05-design/ui-build-plan.md). Repository structure phases
come from [ADR 0001](../architecture/0001-repository-structure.md). No dates
are given because none are documented.

Status: **Built** (on the development branch, with tests, not released),
**In progress**, **Partial**, **Planned**. Nothing has been released yet.

## Overview

| Phase | Name                          | Status         | PRD                                         |
| ----- | ----------------------------- | -------------- | ------------------------------------------- |
| 0     | Base platform                 | Partial        | Base platform                               |
| 1     | GTM core                      | Built          | FR-1 (one), FR-2, FR-3, FR-8 (fetch), FR-13 |
| 2     | GTM-first UI (first release)  | Planned — next | FR-4 to FR-7                                |
| 3     | Research depth                | Planned        | FR-8, FR-9 (CSV import)                     |
| 4     | More playbooks                | Planned        | FR-1                                        |
| 5     | Sending and automations       | Planned        | FR-10, FR-11                                |
| 6     | CRM and enrichment connectors | Planned        | FR-9                                        |
| 7     | Campaigns                     | Planned        | FR-6 (campaigns)                            |
| 8     | Analyst role                  | Planned        | FR-1 (pipeline digest), FR-6 (preset)       |

Phases 0 to 5 follow the order in the PRD and product overview. Phases 6 to 8
split out work the PRD groups elsewhere, so that each can ship and be measured
on its own; see [sequencing notes](#sequencing-notes). The structure track
(ADR phases A to D) runs alongside.

## Phase 0: Base platform — Partial

**Scope.** Rebranded desktop and web baseline, boundary checks, scripted
end-to-end tests, desktop packaging of the GTM libraries.

**Built.** Desktop (Windows, macOS, Linux) and web; Spaces, Sessions and
Tasks; single and multi-agent; models including local; connectors (MCP);
automations; 11 UI languages; CI runs every suite.

**Exit criteria.**

- [ ] All checks and suites pass in CI on the development branch.
- [ ] A packaged desktop build on each OS starts the Brain and runs the GTM
      playbook end to end
      ([open decision 10](./open-decisions.md#10-desktop-packaging-approach)).

## Phase 1: GTM core — Built

**Scope.** One playbook (account research and outreach draft), cited briefs
with unknowns, draft checks, Review with approve and reject, Accounts and the
account page, read-only page fetch, engine boundary (`AgentRunner`).

**Exit criteria (met).**

- [x] A local model researches an account and the draft reaches Review with
      checks.
- [x] A draft with a failing check cannot be approved, in the UI and the
      Brain.
- [x] GTM code reaches the agent framework only through `libs/engine`.

**Known limits carried forward.** Fetch by URL only; runs not tied to a Space;
sending not connected; platform-provided cloud models not offered to GTM runs.

## Phase 2: GTM-first UI — Planned (next)

This phase is the first release. It is the four parts of the
[UI build plan](../05-design/ui-build-plan.md), built in order; each part
ships on its own.

| Part | Scope                                                 | Blocking decisions                                                                                                      |
| ---- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 1    | Home; app opens on Home; sidebar pending count        | [3](./open-decisions.md#3-does-everyone-land-on-home-or-only-with-a-gtm-space)                                          |
| 2    | Space as a GTM workspace; data scoped to a Space      | [1](./open-decisions.md#1-where-space-gtm-settings-live), [2](./open-decisions.md#2-runs-created-before-space-settings) |
| 3    | Account Sessions; Researcher, Writer, Analyst presets | [4](./open-decisions.md#4-what-a-campaign-is) (campaign part only)                                                      |
| 4    | GTM onboarding and empty states                       | [11](./open-decisions.md#11-first-target-segment) (copy)                                                                |

**Exit criteria.**

- [ ] A fresh start opens on Home (Part 1).
- [ ] A banned phrase set in a Space blocks approval of a draft that uses it;
      two Spaces show different accounts and review items (Part 2).
- [ ] From an account page the user starts a Session, closes it, and reopens
      it from the same page; the Researcher preset creates a working worker
      (Part 3).
- [ ] A new user with Ollama running reaches a draft in Review from first
      launch without leaving onboarding and Home (Part 4).
- [ ] Every part passes the UI build plan's validation commands; light, dark,
      200% zoom and keyboard order verified.
- [ ] Phase 0 exit criteria met, so the release can be packaged.

## Phase 3: Research depth — Planned

**Scope.** Search and browser tools for GTM runs; buying signals; CSV import
of accounts.

**Blocking decisions.** [6](./open-decisions.md#6-research-tools-search-api-or-browser),
[7](./open-decisions.md#7-data-providers-and-enrichment).

**Exit criteria.**

- [ ] The playbook's `browser` and `search` requirements are met.
- [ ] Every page opened by search or the browser is recorded as a source;
      unopened results cannot be cited.
- [ ] Runs record signals separately; the Signals column counts signals.
- [ ] A CSV of domains imports into the active Space with skipped rows
      explained.

## Phase 4: More playbooks — Planned

**Scope.** Competitive battlecard, outbound sequence (multi-touch), launch
kit, and a Playbooks library view.

**Exit criteria.**

- [ ] Each playbook runs end to end with a local model.
- [ ] Each output goes to Review; claims in each are cited.
- [ ] The Playbooks view lists only available playbooks and starts a run from
      a form built from its inputs.

## Phase 5: Sending and automations — Planned

**Scope.** Send approved drafts through a connected mailbox (FR-10); start
playbook runs on a schedule or a signal (FR-11).

**Blocking decisions.** [5](./open-decisions.md#5-first-sending-channel-and-provider).

**Exit criteria.**

- [ ] An approved draft is sent (or saved to drafts, per decision 5) through
      a connected mailbox; an unapproved or failing draft cannot be, enforced
      in the Brain with tests.
- [ ] Each send is recorded with approver, sender and time.
- [ ] Per-Space send limits exist before any direct send.
- [ ] Scheduled and signal-driven runs put drafts in Review and cannot send.

## Phase 6: CRM and enrichment connectors — Planned

**Scope.** First CRM connector (read-only import), optional enrichment
providers as connector presets, CRM and mailbox state on the Space GTM tab.

**Blocking decisions.** [8](./open-decisions.md#8-first-crm-integration-target),
[7](./open-decisions.md#7-data-providers-and-enrichment).

**Exit criteria.**

- [ ] Accounts import from the first CRM into a Space.
- [ ] Secrets stay in encrypted per-Space storage and are never logged.
- [ ] Failed authentication shows a recovery step.
- [ ] Provider data appears as cited sources with retrieval time.

## Phase 7: Campaigns — Planned

**Scope.** Campaigns as defined by
[open decision 4](./open-decisions.md#4-what-a-campaign-is): create a
campaign, run a playbook over it, track progress, filter Review by campaign,
campaign Sessions.

**Exit criteria.**

- [ ] A playbook runs for every account in a campaign; one failure does not
      stop the others.
- [ ] The campaign shows researching, in Review, decided and failed counts.
- [ ] Review filters by campaign; a Session can be linked to a campaign.

## Phase 8: Analyst role — Planned

**Scope.** The Analyst role in playbooks (weekly pipeline digest from a CSV or
CRM export) and as a Session preset with terminal and file tools.

**Exit criteria.**

- [ ] The pipeline digest runs end to end with a local model; every figure
      traces to rows in the export.
- [ ] The digest goes to Review before it is shared.
- [ ] The UI shows "Analyst"; no new worker type is added.

## Structure track (ADR 0001)

These phases change the repository, not the product. Feature work continues
throughout. Phases 0 and 1 of the ADR (lockfile and CI; new code in `libs/`,
`content/` and `src/features/gtm`) are done.

| ADR phase | Scope                                                                                            | Status      | Exit criteria                                                                                                                                                 |
| --------- | ------------------------------------------------------------------------------------------------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A         | Boundary checks with a shrinking baseline; move misplaced files                                  | In progress | Python and TypeScript boundary checks run in CI with recorded baselines; the baselines only shrink; misplaced task-lock and workforce files moved.            |
| B         | npm and uv workspaces; extract `shared`, `ui`, `i18n`; generate `api-client` and run-event types | Planned     | Workspaces install in CI; extracted packages have no imports back into `src/`; GTM wire types are generated from `libs/contracts`, with no hand-written copy. |
| C         | Break remaining cycles as features touch them; extract `libs/toolkits`                           | Planned     | Violation baselines at zero for touched areas; `libs/toolkits` used by the runtime with no CAMEL imports outside the adapter.                                 |
| D         | `git mv` `electron/`, `backend/`, `server/` into `apps/` and `services/`                         | Planned     | One pull request with moves only; desktop builds pass on all three OSes; `git log --follow` keeps history; all hard-coded paths in docs and scripts updated.  |
| Separate  | Split very large files; consolidate release workflows; optional Python 3.12                      | Planned     | Each split ships on its own with tests passing.                                                                                                               |

Phase D is high risk and should merge when few branches are open. It should
not block the first release (Phase 2).

## Sequencing notes

- **Sending before CRM.** The PRD places CRM import in Research depth (FR-9
  with FR-8). This roadmap keeps CSV import there and moves CRM connectors to
  Phase 6, after sending, because CSV covers the first segment and the CRM
  target is undecided. Confirm or revert with the product owner.
- **Pipeline digest.** The PRD lists the weekly pipeline digest under More
  playbooks. It needs the Analyst role, so it lands in Phase 8.
- **Campaigns.** The UI build plan includes campaign Sessions in Part 3 but
  allows them to slip. If they slip, they move to Phase 7.
- **Edit before approving** and **reviewer identity from the signed-in user**
  (FR-3, Planned) have no phase yet. Edit before approving should land before
  Phase 5, because sending raises the cost of rejecting and re-running.
