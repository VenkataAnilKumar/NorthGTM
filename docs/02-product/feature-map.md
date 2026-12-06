# Feature map

Status: Current · Updated: 2026-12-06

This document maps every capability buyers expect from a GTM agent platform to
what NorthGTM has today. It joins three inputs: the
[capability taxonomy](../03-market/gtm-capability-taxonomy.md) (25 areas from
vendor research), an inventory of the NorthGTM code (GTM layer, agent platform,
desktop app, Brain and platform server), and the product documents. Use it to
see where NorthGTM leads, where it trails, and which gaps to close first.

## How to read this

**Market status** comes from the taxonomy:

- **TS (table stakes):** most vendors offer it and buyers assume it.
- **DIFF (differentiator):** a few vendors offer it and use it to win.
- **EMERG (emerging):** new in 2025–2026 at one to three vendors, or absent
  from the market.

**NorthGTM status:**

| Label        | Meaning                                                                               |
| ------------ | ------------------------------------------------------------------------------------- |
| Built        | Works in GTM today, with code evidence.                                               |
| Partial      | Works with a stated limit.                                                            |
| Platform     | Exists in the agent platform (Sessions, settings, server) but GTM runs do not use it. |
| Planned (Pn) | In the [roadmap](../07-implementation/roadmap.md), phase n.                           |
| Decision     | Waits on an [open decision](../07-implementation/open-decisions.md).                  |
| Not planned  | No plan today.                                                                        |

Market evidence is the vendors' own claims, not tested. Code evidence is from
the repository at the time of writing.

## Summary

| #   | Area                                    | Market | NorthGTM                                                                        |
| --- | --------------------------------------- | ------ | ------------------------------------------------------------------------------- |
| 1   | ICP definition and list building        | TS     | Planned (P2 Space ICP, P7 campaigns)                                            |
| 2   | Contact and company data, enrichment    | TS     | Not built; Decision 7                                                           |
| 3   | Signals and intent                      | TS     | Stub (data model only)                                                          |
| 4   | Account research and meeting prep       | TS     | **Built** for one account from public pages; Platform search and browser unused |
| 5   | Scoring and prioritisation              | TS     | Stub (`FitScore` model only)                                                    |
| 6   | Messaging and personalisation           | TS     | **Built** (one cited email draft per run)                                       |
| 7   | Multichannel sequencing                 | TS     | Planned (P4 sequence playbook, P5 sending)                                      |
| 8   | Deliverability and sending              | TS     | Not built; Planned (P5)                                                         |
| 9   | Reply handling and meeting booking      | TS     | Not planned                                                                     |
| 10  | Website visitor and inbound agents      | DIFF   | Not planned                                                                     |
| 11  | Human in the loop and approvals         | TS     | **Built, ahead of market** (approval required, not optional)                    |
| 12  | Evidence, citations and explainability  | EMERG  | **Built, ahead of market** (per-claim sources, blocking checks)                 |
| 13  | CRM sync and hygiene                    | TS     | Planned (P6); Decision 8                                                        |
| 14  | Call recording and intelligence         | TS     | Not planned                                                                     |
| 15  | Deal and pipeline management            | TS     | Planned (P8 pipeline digest)                                                    |
| 16  | Account planning and expansion          | DIFF   | Not planned                                                                     |
| 17  | Marketing and enablement content        | DIFF   | Planned (P4 battlecard, launch kit)                                             |
| 18  | Governance and compliance               | TS     | Partial (local data, no sending yet)                                            |
| 19  | Analytics and attribution               | TS     | Not built; Decision 12                                                          |
| 20  | Agent builder, workflows and automation | TS     | Partial (YAML playbooks); Platform automations                                  |
| 21  | Integrations, API and MCP               | TS     | Partial (local API); Platform MCP client                                        |
| 22  | Model choice and bring your own model   | DIFF   | **Built, ahead of market** (own key or local model)                             |
| 23  | Deployment and data residency           | TS     | **Built, ahead of market** (local-first desktop)                                |
| 24  | Pricing                                 | TS     | Decision 9 (licence), business model open                                       |

**Where NorthGTM leads.** Areas 11, 12, 22 and 23. No profiled vendor documents
per-claim citations in outbound drafts, blocks approval of an uncited draft,
makes human approval mandatory, or runs on local models on the user's machine.

**Where NorthGTM trails.** Areas 2, 3, 7, 8, 9 and 13 are table stakes that
NorthGTM does not have. A buyer comparing NorthGTM with an AI SDR or a data
platform will notice data, signals, sending and CRM first.

## Capability map

### 1. ICP definition and list building

| Capability                                 | Market | NorthGTM    | Evidence or plan                                                            |
| ------------------------------------------ | ------ | ----------- | --------------------------------------------------------------------------- |
| Build a prospect list from filters         | TS     | Not planned | Needs a contact database (Decision 7).                                      |
| Build a list from a plain-language ICP     | TS     | Planned P2  | Space ICP setting in [UI build plan part 2](../05-design/ui-build-plan.md). |
| Map TAM and score by fit                   | DIFF   | Not planned | `FitScore` contract exists in `libs/gtm` but nothing produces it.           |
| Buying-committee mapping                   | DIFF   | Not planned |                                                                             |
| Exclude customers, competitors, open deals | TS     | Planned P6  | Needs CRM data.                                                             |
| Research a list of accounts in one go      | TS     | Planned P7  | Campaign as a named account list (Decision 4).                              |

### 2. Contact and company data, enrichment

| Capability                              | Market | NorthGTM    | Evidence or plan                                                  |
| --------------------------------------- | ------ | ----------- | ----------------------------------------------------------------- |
| Built-in contact and company database   | TS     | Not planned | Contacts are typed into the Research account dialog.              |
| Email finding and verification          | TS     | Decision 7  | Recommendation: optional providers with the user's own key.       |
| Waterfall enrichment                    | TS     | Decision 7  |                                                                   |
| Data provenance per field               | DIFF   | Partial     | Every brief claim records its source; contact fields record none. |
| Agent extracts data points from the web | DIFF   | Built       | `account-outreach` research step with `fetch_url`.                |
| Import accounts from CSV                | TS     | Planned P3  | [Roadmap](../07-implementation/roadmap.md) phase 3.               |

### 3. Signals and intent

| Capability                                   | Market | NorthGTM    | Evidence or plan                                                                                         |
| -------------------------------------------- | ------ | ----------- | -------------------------------------------------------------------------------------------------------- |
| Job change, hiring, funding and news signals | TS     | Planned P3  | `Signal` and `SignalKind` contracts exist in `libs/gtm/accounts.py`; unused.                             |
| Third-party intent, technographics           | TS     | Not planned | Would need a data provider.                                                                              |
| Website visit intent                         | TS     | Not planned | Local-first app has no site tag.                                                                         |
| Signal starts a play                         | TS     | Platform    | Schedule, webhook and Slack triggers exist (`server/` triggers, Celery) but cannot start a GTM playbook. |
| Accounts "Signals" column                    | —      | Partial     | Shows the number of sources, not signals (`src/features/gtm/accounts.ts`).                               |

### 4. Account research and meeting prep

| Capability                             | Market | NorthGTM    | Evidence or plan                                                                                            |
| -------------------------------------- | ------ | ----------- | ----------------------------------------------------------------------------------------------------------- |
| Agent writes an account research brief | TS     | Built       | Researcher role (`scout`) in `content/playbooks/account-outreach.yaml`.                                     |
| Research from opened public pages      | TS     | Built       | `backend/app/gtm/fetch_tool.py`: GET only, public addresses only, size caps.                                |
| Web search during research             | TS     | Platform    | Session agents have a search toolkit (needs Google search keys or a provider); GTM runs do not. Decision 6. |
| Browser research (JavaScript pages)    | TS     | Platform    | Session agents drive a browser; GTM runs do not. Decision 6.                                                |
| Person-level research                  | TS     | Partial     | Contact name and title are inputs; no person lookup.                                                        |
| Research grounded in CRM, calls, email | TS     | Planned P6  | Gmail and Calendar connectors exist for Sessions only.                                                      |
| Scheduled research refresh             | DIFF   | Platform    | Scheduled triggers exist for Sessions only.                                                                 |
| Pre-meeting briefs from the calendar   | TS     | Not planned |                                                                                                             |
| Chat over account data                 | TS     | Planned P2  | Account Sessions with agent roles.                                                                          |
| Unknowns listed instead of guessed     | —      | Built       | Brief `unknowns`; shown on the Account page.                                                                |

### 5. Scoring and prioritisation

| Capability                       | Market | NorthGTM    | Evidence or plan                                  |
| -------------------------------- | ------ | ----------- | ------------------------------------------------- |
| AI account scoring               | TS     | Not planned | `FitScore` contract unused.                       |
| Daily prioritised list           | TS     | Planned P2  | Home shows what waits for review and next action. |
| Explainable scores with evidence | EMERG  | Not planned | Would reuse the evidence model.                   |

### 6. Messaging and personalisation

| Capability                                  | Market | NorthGTM    | Evidence or plan                                                         |
| ------------------------------------------- | ------ | ----------- | ------------------------------------------------------------------------ |
| AI-written personalised first-touch email   | TS     | Built       | Writer role (`outreach`) drafts one email per run.                       |
| Copy grounded in a company knowledge base   | TS     | Planned P2  | Space offer and brand voice settings; today the offer is a dialog field. |
| Edit and regenerate before sending          | TS     | Planned     | "Edit before approving" in the PRD (FR-3).                               |
| Reusable playbooks                          | TS     | Built       | Versioned YAML in `content/playbooks/`; one playbook today.              |
| Banned-phrase and length guardrails         | DIFF   | Built       | `no_banned_phrases` and `length` checks in `libs/gtm/outreach.py`.       |
| Per-claim citations; uncited drafts blocked | EMERG  | **Built**   | `claims_cited` check; approve returns 409 when a check fails.            |
| Multilingual outreach                       | DIFF   | Not planned | Depends on the model.                                                    |

### 7. Multichannel sequencing

| Capability                 | Market | NorthGTM    | Evidence or plan                                                             |
| -------------------------- | ------ | ----------- | ---------------------------------------------------------------------------- |
| Email sequences with steps | TS     | Planned P4  | Outbound sequence playbook.                                                  |
| LinkedIn steps             | TS     | Not planned | `send_linkedin` action exists in the contracts, unused. Platform terms risk. |
| Phone and dialer           | TS     | Not planned |                                                                              |
| Signal-based enrolment     | TS     | Planned P5  | Sending and automations.                                                     |

### 8. Deliverability and sending

| Capability                            | Market | NorthGTM    | Evidence or plan                                                       |
| ------------------------------------- | ------ | ----------- | ---------------------------------------------------------------------- |
| Send from the user's Gmail or Outlook | TS     | Planned P5  | Decision 5: save approved drafts to the mailbox's drafts folder first. |
| Warm-up, rotation, managed mailboxes  | TS     | Not planned | Drafts-folder sending leaves this to the user's own mailbox.           |
| Bounce checks before send             | TS     | Not planned |                                                                        |
| Daily caps and sending windows        | TS     | Planned P5  |                                                                        |

### 9. Reply handling and meeting booking

| Capability                   | Market | NorthGTM    | Evidence or plan                                      |
| ---------------------------- | ------ | ----------- | ----------------------------------------------------- |
| Reply classification         | TS     | Not planned |                                                       |
| AI-drafted replies           | TS     | Not planned |                                                       |
| Book meetings onto calendars | TS     | Not planned | A Google Calendar connector exists for Sessions only. |

### 10. Website visitor and inbound agents

Not planned. A local-first desktop product has no website to host an agent on.
Inbound qualification could reuse the research and review flow later.

### 11. Human in the loop and approvals

| Capability                                 | Market      | NorthGTM              | Evidence or plan                                                                                                                      |
| ------------------------------------------ | ----------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Review before send                         | TS (option) | **Built (mandatory)** | Only send policy is `human_approval`; [approval and send policy](../06-technical/approval-and-send-policy.md).                        |
| Approve or reject with a recorded decision | TS          | Built                 | Reviewer name and reject reason required; decisions are final.                                                                        |
| Reviewer identity and decision audit       | EMERG       | Partial               | Name is typed, not tied to a signed-in user (planned).                                                                                |
| Agent guardrails on tools and scope        | TS          | Built                 | GTM research gets a read-only fetch tool; Sessions have permission presets (read only, request approval, auto reviewer, full access). |
| Approval in Slack or Teams                 | DIFF        | Not planned           | A Slack connector exists for Sessions only.                                                                                           |

### 12. Evidence, citations and explainability

| Capability                             | Market | NorthGTM  | Evidence or plan                                                                                                    |
| -------------------------------------- | ------ | --------- | ------------------------------------------------------------------------------------------------------------------- |
| Per-claim citations in drafts          | EMERG  | **Built** | [Evidence and citation model](../06-technical/evidence-and-citation-model.md).                                      |
| Cited sources must have been opened    | EMERG  | **Built** | `restrict_to_opened_sources` drops sources the tool never opened.                                                   |
| Provenance of who produced each output | DIFF   | Partial   | Brief records agent and playbook version; drafts do not yet ([review log](../07-implementation/review-log.md) #11). |
| Audit trail of agent actions           | DIFF   | Platform  | Run journal records every Session event; GTM runs store their own record in SQLite.                                 |

### 13. CRM sync and hygiene

| Capability                         | Market | NorthGTM    | Evidence or plan                                    |
| ---------------------------------- | ------ | ----------- | --------------------------------------------------- |
| Salesforce and HubSpot integration | TS     | Planned P6  | Decision 8: CSV first, then HubSpot.                |
| Log touches to the CRM             | TS     | Planned P6  | `crm_write` action exists in the contracts, unused. |
| Post-call CRM updates              | TS     | Not planned |                                                     |

### 14. Call recording and conversation intelligence

Not planned. The platform has audio analysis tools for Sessions, but no call
capture. Partner integration is the likely path if buyers ask.

### 15. Deal and pipeline management

| Capability                  | Market | NorthGTM    | Evidence or plan                               |
| --------------------------- | ------ | ----------- | ---------------------------------------------- |
| Pipeline digest from export | TS     | Planned P8  | Analyst role; weekly pipeline digest playbook. |
| Deal risk and forecasting   | TS     | Not planned |                                                |

### 16. Account planning and expansion

Not planned. A persistent account Session (planned P2) is the natural home for
an account plan later.

### 17. Marketing and enablement content

| Capability                         | Market | NorthGTM   | Evidence or plan                                     |
| ---------------------------------- | ------ | ---------- | ---------------------------------------------------- |
| Competitive battlecards            | DIFF   | Planned P4 | Cited battlecard playbook.                           |
| Launch kits and messaging packs    | —      | Planned P4 | No profiled GTM agent vendor documents this.         |
| Documents, slides and spreadsheets | DIFF   | Platform   | Session document agent writes PPTX, Excel and files. |

### 18. Governance and compliance

| Capability                                      | Market     | NorthGTM    | Evidence or plan                                                                            |
| ----------------------------------------------- | ---------- | ----------- | ------------------------------------------------------------------------------------------- |
| Opt-out and suppression lists                   | TS         | Planned P5  | Required before sending ships.                                                              |
| Bulk-sender rules (authentication, unsubscribe) | TS         | Planned P5  | Mailbox provider rules apply once sending exists.                                           |
| Data stays on the user's machine                | TS (claim) | Built       | GTM store at `~/.northgtm/gtm.sqlite3`; API keys never stored with runs.                    |
| Encrypted secrets                               | TS         | Platform    | Per-Space secrets vault in the desktop app.                                                 |
| SSO, SOC 2                                      | TS         | Not planned | Not applicable to a local app today.                                                        |
| EU AI Act transparency for generated email      | EMERG      | Decision    | Needs legal advice before sending ([market assessment](../03-market/market-assessment.md)). |

### 19. Analytics and attribution

| Capability                     | Market | NorthGTM    | Evidence or plan                          |
| ------------------------------ | ------ | ----------- | ----------------------------------------- |
| Activity and outcome analytics | TS     | Decision 12 | Local metrics view plus opt-in telemetry. |
| Pipeline attribution           | DIFF   | Not planned | Needs sending and CRM.                    |

### 20. Agent builder, workflows and automation

| Capability                           | Market | NorthGTM | Evidence or plan                                                                         |
| ------------------------------------ | ------ | -------- | ---------------------------------------------------------------------------------------- |
| Prebuilt agents for GTM jobs         | TS     | Partial  | Researcher and Writer built; Analyst planned (P8).                                       |
| Playbook definitions                 | TS     | Built    | YAML playbooks validated on load; the runner supports one shape today.                   |
| Custom agents from a description     | DIFF   | Platform | Add worker in Sessions; GTM role presets planned (P2).                                   |
| Scheduled and event-triggered agents | DIFF   | Platform | Schedule, webhook and Slack triggers for Sessions; GTM planned (P5).                     |
| Multi-agent orchestration            | EMERG  | Platform | CAMEL workforce in Sessions (coordinator, planner, browser, developer, document agents). |
| Do it from chat                      | TS     | Platform | Sessions; account Sessions planned (P2).                                                 |

### 21. Integrations, API and MCP

| Capability                        | Market | NorthGTM    | Evidence or plan                                                                                        |
| --------------------------------- | ------ | ----------- | ------------------------------------------------------------------------------------------------------- |
| Public API                        | TS     | Partial     | Seven local `/gtm` endpoints ([GTM API reference](../06-technical/gtm-api-reference.md)); desktop only. |
| MCP server exposing NorthGTM data | TS     | Not planned | Recommended addition: lets outside agents read briefs and review items.                                 |
| MCP client                        | DIFF   | Platform    | Sessions install and use MCP servers.                                                                   |
| Slack, Gmail, Calendar, Notion    | TS     | Platform    | Connectors exist for Sessions; none feed GTM runs.                                                      |

### 22. Model choice and bring your own model

| Capability             | Market | NorthGTM  | Evidence or plan                                                                                      |
| ---------------------- | ------ | --------- | ----------------------------------------------------------------------------------------------------- |
| Choose the model       | DIFF   | Built     | Settings → Models: 23 cloud entries and 5 local servers (Ollama, vLLM, SGLang, LM Studio, llama.cpp). |
| Bring your own API key | DIFF   | Built     | GTM runs use the user's own key; the key is not stored with the run.                                  |
| Local models           | Absent | **Built** | GTM runs on a local model; quality limits in [model capabilities](../model-capabilities.md).          |

### 23. Deployment and data residency

| Capability                 | Market | NorthGTM  | Evidence or plan                                                        |
| -------------------------- | ------ | --------- | ----------------------------------------------------------------------- |
| Runs on the user's machine | Absent | **Built** | Electron desktop app with a local Brain.                                |
| Web client                 | TS     | Partial   | Web build runs Sessions; GTM endpoints refuse it today (review log #1). |
| Desktop installer with GTM | —      | Partial   | Packaging of the GTM libraries is untested (Decision 10).               |

### 24. Pricing

The licence and business model are open ([Decision 9](../07-implementation/open-decisions.md#9-license)).
The market has moved to seats plus credits plus outcome meters; a local product
with the user's own model key has no per-action cost to pass on.

## Platform features GTM can reuse

These exist and work in Sessions. Wiring them into GTM closes market gaps
faster than building new features.

| Platform feature                     | Closes gap in | Effort and risk                                                         |
| ------------------------------------ | ------------- | ----------------------------------------------------------------------- |
| Search toolkit                       | 4 research    | Small; needs a search key or a self-hosted search service (Decision 6). |
| Browser agent                        | 4 research    | Medium; must keep the opened-source record and address guard.           |
| Schedule, webhook and Slack triggers | 3 signals, 20 | Medium; a trigger must start a playbook run, never a send.              |
| Gmail and Google Calendar connectors | 8 sending, 9  | Medium; drafts-folder sending fits Decision 5.                          |
| Document agent (PPTX, Excel, files)  | 17 content    | Small; battlecards and launch kits as files.                            |
| Workforce orchestration              | 20            | Medium; Analyst role and campaigns.                                     |
| Permission presets                   | 11            | Small; reuse for GTM role presets.                                      |
| Run journal                          | 12 audit      | Medium; one audit trail for Sessions and GTM runs.                      |

## Recommended order

1. **Keep the lead.** Finish review log fixes so the evidence and approval
   claims hold everywhere: provenance on drafts, every cited source checked,
   redirects handled.
2. **Research depth (P3).** Wire search and browser into GTM runs, add CSV
   import and the first signals. This is the cheapest table-stakes gap.
3. **Space settings and Home (P2).** ICP, offer and brand voice make drafts
   grounded and Space-scoped send policy fixes review log #3 and #4.
4. **Sending (P5) with suppression lists.** Drafts-folder first, then a
   connected mailbox with caps and opt-out handling.
5. **CRM (P6).** CSV round trip, then HubSpot.
6. **MCP server.** Expose briefs, claims and review items to outside agents;
   it became table stakes in 2026 and suits a local-first product.

## Documents and code that disagree

Found while building this map; tracked in the [review log](../07-implementation/review-log.md).

- The search toolkit needs Google search keys, a Querit key or a cloud proxy;
  Exa appears in server settings but is disabled in code.
- The GitHub toolkit reads `GITHUB_ACCESS_TOKEN`; server settings name
  `GITHUB_TOKEN`.
- Sign-up and one sign-in path call server endpoints that do not exist in
  `server/`.
- Slack triggers, permission presets, Git checkpoints and run fork exist but
  are missing from the [product catalogue](product-catalogue.md).
- Settings → Channels and Settings → Extension are "Coming soon" placeholders.
- The engine and GTM READMEs say TypeScript types are generated from the
  contracts; they are written by hand and checked by a test.
