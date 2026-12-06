# NorthGTM product definition

Status: Draft · Updated: 2026-12-06

This document defines what NorthGTM is for, who it serves, the principles it
holds to, how the product is structured, what the first release contains, and
how success is measured. Requirements and their status are in the
[PRD](../04-specs/prd.md); screens are in
[product features and user interface](../05-design/product-features-and-ui.md).
Where this document and the PRD differ, the PRD is authoritative and the
difference should be reported.

## Vision

GTM teams can hand account research and first drafts to agents they trust,
because every claim is traceable, a person decides what is sent, and the data
and keys never leave their machine unless they choose.

## Problem

Account research and personalised outreach take hours per account, so teams
either skip research or send generic messages. AI tools that promise to fix
this create a new problem: they state facts nobody can check, and some send
on their own. A single invented claim in a cold email costs credibility with
the account and with the team that has to stand behind it. Teams also hesitate
to put customer lists, pipeline data and credentials into a vendor's cloud.

Evidence for the size of the problem is not yet collected. Time spent per
account and the rate of incorrect claims in AI-drafted outreach are
**baseline needed** (see [success metrics](#success-metrics)).

## Personas and jobs to be done

The PRD lists four personas. This document splits SDR and AE, and adds the
admin and reviewer roles that the Space and Review features serve.

| Persona                    | Context                                                  | Job to be done                                                                                                               | Served today                                           |
| -------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| **Founder-led sales**      | Founder or head of GTM covering sales, marketing and ops | When I pick target accounts, I want a cited brief and a draft I can approve in minutes, so I can do outbound without a team. | Yes: research, Review                                  |
| **SDR / BDR**              | Prospecting many accounts a week                         | When I start on an account, I want the research done and a checked draft, so I spend my time deciding, not searching.        | Yes: research, Review                                  |
| **AE**                     | Working a small number of open deals                     | When I prepare for a call or a follow-up, I want account context I can trust and ask questions about.                        | Partly: account page; Sessions per account are Planned |
| **Product marketer (PMM)** | Competitive and launch material                          | When a competitor or launch changes, I want cited battlecards and launch assets, so sales has current material.              | No: playbooks Planned                                  |
| **RevOps / admin**         | Owns tools, data, policy                                 | When I set up the team, I want ICP, voice, send policy and connections set once per Space, so every run follows them.        | No: Space GTM settings Planned                         |
| **Reviewer / manager**     | Approves what goes out                                   | When drafts are ready, I want to see the evidence and the checks and decide with my name on it, so nothing wrong goes out.   | Yes: Review                                            |

## Product principles

1. **Local-first.** Account data, drafts, decisions and keys stay on the
   user's machine by default. Anything that leaves the machine (a model call,
   a page fetch, later a sent email) is caused by an explicit setting or
   action.
2. **Evidence over assertion.** Every claim cites a source the agent actually
   opened. What could not be established is recorded as unknown, not guessed.
   A draft that relies on an uncited claim cannot be approved.
3. **A person approves before anything is sent.** Approval is by a named
   person and is final and recorded. No code path sends without an approved
   review item, and approval is blocked while any check fails.
4. **Free and open-source frameworks only.** The product depends only on
   free, open-source frameworks and libraries. Paid data or model services are
   optional and use the user's own keys.
5. **Bring your own model.** Any supported cloud provider with the user's own
   key, or a local model (Ollama, vLLM, LM Studio, llama.cpp, SGLang).
6. **Honest about limits.** The UI and docs say what is Built, Partial and
   Planned, and name known limits (for example, small local models cite
   unsourced claims; the checks catch this).

## Product structure

The hierarchy is `Space → Session → Task`
([terminology contract](../product-terminology.md)). GTM-first changes what
each layer is about and what the user sees first.

| Part          | What it is                                                                            | Status                                             |
| ------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------- |
| **Home**      | Start page: drafts needing review, research in progress, recent accounts, next action | Planned (app opens on the Session surface today)   |
| **Spaces**    | GTM workspace: ICP, offer, brand voice, send policy, CRM and mailbox                  | Partial (Spaces exist; GTM settings do not)        |
| **Accounts**  | Researched companies, each with its latest brief and draft                            | Built (not yet scoped to a Space)                  |
| **Sessions**  | Work on an account or campaign with agent roles; open-ended Sessions stay available   | Partial (Sessions exist; GTM framing Planned)      |
| **Playbooks** | Versioned YAML files that run agent steps and end with a draft in Review              | Partial (one playbook Built; library view Planned) |
| **Review**    | Queue where a person approves or rejects each draft, with evidence and checks         | Built (not yet scoped to a Space)                  |

Agent roles: **Researcher** (Built, backend id `scout`), **Writer** (Built,
`outreach`), **Analyst** (Planned).

## First-workflow focus

The first workflow is **research one account and get an approvable draft**:

1. Choose a model.
2. Enter a company website, who to write to, and the contact.
3. The Researcher writes a cited brief with unknowns; the Writer drafts an
   email from cited claims only; checks run.
4. A person reviews the draft with its evidence and approves or rejects it.

Everything in the first release serves this loop. Sending, CRM, campaigns and
more playbooks come after the loop is reliable and measured.

## First release scope

### In

| Item                                                    | PRD reference | Status  |
| ------------------------------------------------------- | ------------- | ------- |
| Account research and outreach playbook                  | FR-1          | Built   |
| Cited brief, unknowns, draft checks                     | FR-2          | Built   |
| Review with approve and reject, named reviewer          | FR-3          | Built   |
| Read-only page fetch with source recording              | FR-8          | Built   |
| Engine boundary (`AgentRunner`)                         | FR-13         | Built   |
| Home and GTM-first navigation                           | FR-4          | Planned |
| Space GTM settings; data scoped to a Space              | FR-5          | Planned |
| Account Sessions with agent role presets                | FR-6          | Planned |
| GTM onboarding and empty states                         | FR-7          | Planned |
| Desktop packaging of GTM libraries verified on all OSes | Base platform | Partial |

The first release is the PRD's **GTM core** and **GTM-first UI** milestones.
Campaign Sessions (part of FR-6) may follow if their storage slips, as the
[UI build plan](../05-design/ui-build-plan.md#37-backend-and-api) allows.

### Out (first release)

| Item                                      | Why it waits                                                                                 |
| ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| Sending (FR-10)                           | The review loop must be trusted first; sending raises the stakes.                            |
| CRM and mailbox connectors for GTM (FR-9) | Depends on first CRM target ([open decision 8](../07-implementation/open-decisions.md)).     |
| Search and browser research tools (FR-8)  | Needs a tool choice ([open decision 6](../07-implementation/open-decisions.md)); next phase. |
| More playbooks and the Analyst role       | One playbook done well first.                                                                |
| Signal-driven and scheduled runs (FR-11)  | Depends on research depth and connectors.                                                    |
| Edit before approving                     | Useful; not needed to prove the loop.                                                        |
| Team review, shared queues, hosted sync   | Conflicts with local-first default; no demand evidence yet.                                  |

## Business model hypotheses

These are hypotheses, not decisions. None is validated.

1. **Free, open-source core.** The full local product is free. Adoption comes
   from teams that will not put customer data in a vendor cloud. Test: number
   of installs and active Spaces (see metrics).
2. **Optional paid services later.** Possible: support and setup for teams,
   prebuilt playbook packs, or an optional hosted team service for shared
   review. Any hosted option must be opt-in and must not weaken the local
   default. Test: interviews with active teams on what they would pay for.
3. **No resale of data or model usage.** Users bring their own model keys and
   data providers. NorthGTM does not mark up model calls.

The license decision ([open decision 9](../07-implementation/open-decisions.md))
constrains which of these are possible.

## Success metrics

NorthGTM is local-first, so metrics cannot rely on default telemetry. Each
metric names how it would be measured; the method itself is
[open decision 12](../07-implementation/open-decisions.md). Targets marked
**baseline needed** are set after the first measurement.

### Leading indicators (first weeks after release)

| Metric                        | Definition                                                  | Target                                                       | Measured by                                |
| ----------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------ |
| Time to first draft in Review | From first launch to the first draft in Review              | Under 15 minutes with a working local model; baseline needed | Onboarding test sessions; opt-in local log |
| First-run completion          | Share of new users who reach a draft in Review              | Baseline needed                                              | Opt-in telemetry or test sessions          |
| Run success rate              | Runs that end in Review ÷ runs started                      | Baseline needed                                              | Local GTM store (runs table)               |
| Checks pass rate              | Drafts with all checks passing ÷ drafts                     | Baseline needed, by model                                    | Local GTM store (review items)             |
| Unsupported-claim catch rate  | Uncited claims blocked by checks ÷ uncited claims in drafts | 100% (by design; regressions are bugs)                       | Library tests and audits                   |
| Time per account              | Research start to decision                                  | Baseline needed (vs manual research time)                    | User study                                 |

### Lagging indicators (months)

| Metric                         | Definition                                            | Target                              | Measured by                        |
| ------------------------------ | ----------------------------------------------------- | ----------------------------------- | ---------------------------------- |
| Approval rate                  | Approved ÷ decided review items                       | Baseline needed                     | Local GTM store                    |
| Weekly active Spaces           | Spaces with at least one decision in a week           | Baseline needed                     | Opt-in telemetry                   |
| Reviewer-reported claim errors | Claims a reviewer marks wrong per 100 approved drafts | Baseline needed; target trends down | Planned feedback control in Review |
| Reply rate on sent drafts      | Replies ÷ sent (after sending ships)                  | Baseline needed                     | Mailbox connector (Planned)        |
| Community adoption             | Repository stars, forks, external contributors        | Baseline needed                     | GitHub                             |

## Risks and mitigations

| Risk                                                           | Impact | Mitigation                                                                                                                                                                                     |
| -------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Small local models produce weak briefs or uncited claims       | High   | Checks block approval (Built); document tested models; recommend minimum model sizes after measurement.                                                                                        |
| Research is shallow without search and browser tools           | High   | State the limit in the UI; make search and browser the next phase after GTM-first UI.                                                                                                          |
| Users read "Approve" as "Send"                                 | Medium | Copy says "Nothing is sent" on the account page and in Review (Built); keep that copy until sending ships.                                                                                     |
| Sending damages sender reputation or breaks email law          | High   | Approval required; checks required; start with saving to the mailbox's drafts ([open decision 5](../07-implementation/open-decisions.md)); add unsubscribe and rate limits before direct send. |
| Desktop packaging of GTM libraries fails on some OS            | Medium | Verify on Windows, macOS and Linux before release ([open decision 10](../07-implementation/open-decisions.md)).                                                                                |
| GTM-first Home alienates users who use open-ended Sessions     | Medium | Keep Sessions one click away; decide the start-page rule ([open decision 3](../07-implementation/open-decisions.md)).                                                                          |
| Fetching pages or calling data providers breaks a site's terms | Medium | Read-only fetch that refuses private addresses (Built); respect robots rules; user-supplied keys for providers.                                                                                |
| No metrics because the product is local-first                  | Medium | Opt-in telemetry with a clear switch, or structured user studies ([open decision 12](../07-implementation/open-decisions.md)).                                                                 |
| Terminology drift (Project, Campaign, Mission in copy)         | Low    | Terminology contract and checklist; search new copy before merge.                                                                                                                              |
| Positioning against well-funded AI SDR tools                   | Medium | Compete on evidence and control, not volume; do not copy "autonomous" claims.                                                                                                                  |
