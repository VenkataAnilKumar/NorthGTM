# Feature map

Status: Reference · Updated: 2026-12-17

Each row is a capability area that buyers of GTM agent platforms expect,
with example vendors and where NorthGTM stands. Vendor capabilities are the
vendors' own claims, checked 2026-12. NorthGTM status is from the code on the
development branch. Phase numbers follow the
[roadmap](../07-implementation/roadmap.md); decision numbers follow
[open decisions](../07-implementation/open-decisions.md).

**NorthGTM today** uses five values: **Built** (works in GTM runs),
**Partial** (works with a stated limit), **Sessions only** (exists in the
agent platform but GTM runs don't use it), **Not built** (on the roadmap) and
**Not planned**.

## Capability map

| #   | Area                                    | What buyers expect                                                                                     | Example vendors                                                                      | NorthGTM today                                                                                                                                                                                                                                                             | Phase                                                                                                                                                                                                                   |
| --- | --------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | ICP definition and list building        | Build a prospect list from filters or a plain-language ICP, with customers and competitors excluded.   | Apollo (S6), Unify (S3, S4), Regie.ai (S29)                                          | Partial. Each Space stores a persona, target companies and offer that fill **Research account**. Campaigns: lists of up to 1,000 accounts ticked on **Accounts**, run with each account's HubSpot contact matched by title words (Phase 7). No list building from filters. | —                                                                                                                                                                                                                       |
| 2   | Contact and company data, enrichment    | A built-in contact database, email finding and verification, waterfall enrichment across providers.    | Clay (S1, S2), Unify (S3), Apollo (S6), AiSDR (S28)                                  | Not built. No contact data; brief claims record their source, contact fields record none.                                                                                                                                                                                  | Phase 6 (Decision 7)                                                                                                                                                                                                    |
| 3   | Signals and intent                      | Job changes, hiring, funding, third-party intent and website visits, each able to start a play.        | Unify (S3), Common Room (S5), Clay (S2), 6sense (S13)                                | Not built. A signal data model exists but nothing produces signals.                                                                                                                                                                                                        | Phase 3                                                                                                                                                                                                                 |
| 4   | Account research and meeting prep       | An agent writes an account brief from web, CRM and call data; pre-meeting briefs; chat over accounts.  | Outreach (S10), Salesloft (S9), HubSpot (S8), Rox (S11)                              | **Built** for one account from public pages the agent opens by URL. No web search or browser in GTM runs (Sessions only). No person lookup.                                                                                                                                | Phase 3 (search, browser)                                                                                                                                                                                               |
| 5   | Scoring and prioritisation              | AI account scores and a daily prioritised list, ideally with the reasons shown.                        | Common Room (S5), Salesloft (S9), 6sense (S13)                                       | Not planned. A fit-score data model exists but nothing produces scores.                                                                                                                                                                                                    | —                                                                                                                                                                                                                       |
| 6   | Messaging and personalisation           | Personalised first-touch email grounded in company content, with edit, regenerate and tone controls.   | HubSpot (S8), 11x (S7), Outreach (S32), Salesloft (S9)                               | **Built**: one email draft per run, using only claims from the brief, in the Space's offer and brand voice, checked against the Space's banned phrases and word limit (90 by default). Editable before approval.                                                           | —                                                                                                                                                                                                                       |
| 7   | Multichannel sequencing                 | Email, LinkedIn and phone steps with delays, exit rules and signal-based enrolment.                    | Unify (S3), 11x (S7), Clay (S2), Salesloft (S9)                                      | Not built. One draft per run, email only.                                                                                                                                                                                                                                  | Phase 4 (sequence playbook), Phase 5                                                                                                                                                                                    |
| 8   | Deliverability and sending              | Send from the user's mailbox, with warm-up, rotation, bounce checks, daily caps and sending windows.   | Unify (S3), AiSDR (S28), 11x (S7)                                                    | Not built. GTM runs never send; the user copies an approved draft into their mail client.                                                                                                                                                                                  | Phase 5 (Decision 5)                                                                                                                                                                                                    |
| 9   | Reply handling and meeting booking      | Reply classification, AI-drafted replies, booking onto rep calendars.                                  | 11x (S7), Agentforce SDR (S16), Qualified (S18), Default (S30)                       | Not planned.                                                                                                                                                                                                                                                               | —                                                                                                                                                                                                                       |
| 10  | Website visitor and inbound agents      | A website chat or voice agent that qualifies visitors and books meetings.                              | Qualified Piper (S18), 11x Julian (S7)                                               | Not planned. A local desktop app has no website to host an agent on.                                                                                                                                                                                                       | —                                                                                                                                                                                                                       |
| 11  | Human in the loop and approvals         | Choose "review before send" or "send automatically"; set autonomy tiers and guardrails.                | HubSpot (S8), Artisan (S27), Agentforce (S16), AgentSDR (S23)                        | **Built**: every draft needs approval, and a failing check blocks **Approve**. The reviewer is a typed name, not a signed-in user.                                                                                                                                         | —                                                                                                                                                                                                                       |
| 12  | Evidence, citations and explainability  | Sources behind AI answers, evidence for scores, provenance per field, an audit trail of agent actions. | Outreach Research Agent (S10), 6sense (S13), ChatGPT deep research (S33), Gong (S12) | **Built**: a claim counts as supported only if it cites a page the agent opened in the run; a draft with an uncited claim can't be approved; each decision is recorded.                                                                                                    | —                                                                                                                                                                                                                       |
| 13  | CRM sync and hygiene                    | Two-way Salesforce and HubSpot sync, touches logged, post-call field updates.                          | Unify (S3), Rox (S11), Common Room (S5), AiSDR (S28)                                 | Partial: read-only import of HubSpot companies and contacts into a Space (Phase 6). No sync or write-back.                                                                                                                                                                 | Partial: read-only import of HubSpot companies and contacts into a Space (Phase 6), and of HubSpot deals for a pipeline digest (Phase 8). No sync or write-back.                                                        |
| 14  | Call recording and intelligence         | Record, transcribe and summarise calls; extract methodology fields; coaching.                          | Gong (S12), Salesloft (S9), Attio (S31)                                              | Not planned.                                                                                                                                                                                                                                                               | —                                                                                                                                                                                                                       |
| 15  | Deal and pipeline management            | Deal summaries, risk detection and forecasting.                                                        | Gong (S12), Salesloft (S9), Outreach (S32)                                           | Not built.                                                                                                                                                                                                                                                                 | Partial: **Pipeline digest** compares two deal exports (CSV or HubSpot); NorthGTM computes the figures and each opens its deals, and the Analyst writes a reviewed summary (Phase 8). No risk detection or forecasting. |
| 16  | Account planning and expansion          | Agent-written account plans; cross-sell discovery; a persistent agent per account.                     | Rox (S11), Gong (S12)                                                                | Sessions only. Account Sessions start from an account page with its brief and reopen from it; no agent-written account plans.                                                                                                                                              | —                                                                                                                                                                                                                       |
| 17  | Marketing and enablement content        | Auto-refreshed battlecards, content and campaign assets, win-loss analysis.                            | Klue (S14), HubSpot (S24)                                                            | Sessions only: the document agent writes slides, spreadsheets and files.                                                                                                                                                                                                   | Phase 4 (battlecard, launch kit)                                                                                                                                                                                        |
| 18  | Governance and compliance               | Opt-out and suppression, bulk-sender rules, no training on customer data, SSO, SOC 2.                  | Unify (S4), Agentforce (S16), Common Room (S5); rules: Google (S19), EU AI Act (S20) | Partial. GTM data stays in a local SQLite store; no sending, so no suppression list yet. No SSO or certifications. A cloud model still receives prompt data.                                                                                                               | Phase 5 (suppression, unsubscribe)                                                                                                                                                                                      |
| 19  | Analytics and attribution               | Activity and reply analytics; pipeline attribution to plays and signals.                               | Unify (S3), HockeyStack (S15), Outreach (S32)                                        | Not built.                                                                                                                                                                                                                                                                 | Decision 12                                                                                                                                                                                                             |
| 20  | Agent builder, workflows and automation | Prebuilt agents, a play builder, custom agents from a description, scheduled and triggered agents.     | Gong (S12), Outreach Agent Studio (S32), Unify (S3), Clay (S2)                       | Partial. One YAML playbook (`account-outreach`) with a fixed research → draft shape. Schedules, webhooks and multi-agent workforces exist in Sessions only.                                                                                                                | Partial. Five YAML playbooks, each a fixed research → write or figures → summary shape; campaigns run one over many accounts. Schedules, webhooks and multi-agent workforces exist in Sessions only.                    |
| 21  | Integrations, API and MCP               | Slack, Gmail and calendar connectors; a public API; an MCP server for outside agents.                  | Common Room (S5), Salesloft (S25), Gong (S26)                                        | Partial. 14 local `/gtm` endpoints, desktop app only. MCP client and Gmail, Calendar and Slack connectors exist in Sessions only.                                                                                                                                          | MCP server: after Phase 6 (unscheduled)                                                                                                                                                                                 |
| 22  | Model choice and bring your own model   | Choose the model per task; bring your own key or model.                                                | Clay (S21), Salesforce (S22); open-source AI SDRs (S23)                              | **Built**: your own key for one of 23 cloud providers, or a local model (Ollama, vLLM, SGLang, LM Studio, llama.cpp). Models through a NorthGTM account are not available.                                                                                                 | —                                                                                                                                                                                                                       |
| 23  | Deployment and data residency           | Cloud SaaS with a trust centre and EU residency; self-hosting is rare.                                 | HubSpot (S8), Rox (S11); self-hosted open source (S23)                               | Partial. Runs locally in the desktop app; the web build has no GTM tab and its `/gtm` API returns 503. Desktop packaging of the GTM libraries is untested.                                                                                                                 | Phase 0 (Decision 10)                                                                                                                                                                                                   |
| 24  | Pricing                                 | Seats plus credits, per-action meters, or per-outcome prices; spend caps.                              | Clay (S1), Unify (S3), HubSpot (S24), Agentforce (S17), AiSDR (S28)                  | Undecided. See the [market assessment](../03-market/market-assessment.md#business-model).                                                                                                                                                                                  | Decision 13: free for now                                                                                                                                                                                               |

## Where NorthGTM is ahead, and by how much

- **Evidence (area 12).** Citations alone are common: research-mode chat
  assistants cite every report (S33, S34) and Outreach's Research Agent shows
  citations per field (S10). NorthGTM's lead is enforcement: claims are
  limited to pages opened in the run, and a draft with an uncited claim can't
  be approved. Supported means the page was opened, not that it says what the
  claim says.
- **Approval (area 11).** HubSpot, 11x and Artisan offer review before send as
  an option (S8, S7, S27), and the open-source AgentSDR keeps drafts in a
  queue with auto-send off by default (S23). NorthGTM has no auto-send path in
  GTM runs and blocks approval when a check fails.
- **Model choice and local data (areas 22, 23).** No commercial vendor
  profiled offers local models or self-hosting, but open-source AI SDRs
  (AgentSDR, OpenOutreach, SalesGPT) are self-hosted and accept any model
  (S23). Packaging is untested, so deployment stays Partial.

## Where NorthGTM trails

Areas 2, 3, 7, 8 and 13 (data, signals, sequencing, sending, CRM) are table
stakes for AI SDRs and data platforms. A buyer comparing NorthGTM with them
will notice these first. See the
[competitive landscape](../03-market/competitive-landscape.md).

## Platform features GTM can reuse

These work in Sessions today. Wiring them into GTM closes gaps faster than
building new ones.

| Platform feature                      | Closes area | Effort and constraint                                                 |
| ------------------------------------- | ----------- | --------------------------------------------------------------------- |
| Search toolkit                        | 4           | Small. Needs a search key or self-hosted search (Decision 6).         |
| Browser agent                         | 4           | Medium. Must keep the opened-source record and private-address guard. |
| Schedule, webhook and Slack triggers  | 3, 20       | Medium. A trigger may start a run, never a send.                      |
| Gmail and Google Calendar connectors  | 8, 9        | Medium. Fits the drafts-folder approach in Decision 5.                |
| Document agent (slides, spreadsheets) | 17          | Small. Battlecards and launch kits as files.                          |
| Workforce orchestration               | 20          | Medium. Analyst role and campaigns.                                   |
| Permission presets                    | 11          | Small. Reuse for GTM role presets.                                    |
| Run journal                           | 12          | Medium. One audit record for Sessions and GTM runs.                   |

## Sources

Checked 2026-12. Vendor capability claims are the vendors' own.

- S1 Clay pricing: https://www.clay.com/pricing
- S2 Clay product: https://www.clay.com
- S3 Unify pricing: https://www.unifygtm.com/pricing
- S4 Unify exclusions: https://support.unifygtm.com/articles/7936933290-how-do-exclusions-work-in-unify
- S5 Common Room pricing: https://www.commonroom.io/pricing/
- S6 Apollo AI Assistant: https://www.apollo.io/newsroom/announcements/apollo-launches-ai-assistant-powering-end-to-end-agentic-workflows-in-the-first-ai-native-all-in-one-gtm-platform
- S7 11x platform overview: https://docs.11x.ai/platform/overview
- S8 HubSpot Prospecting Agent: https://knowledge.hubspot.com/prospecting/use-the-prospecting-agent
- S9 Salesloft AI agents: https://salesloft.com/platform/ai-agents
- S10 Outreach Research Agent: https://support.outreach.io/support/solutions/articles/159000425183-outreach-research-agent-overview
- S11 Rox: https://www.rox.com
- S12 Gong Revenue Harness: https://www.gong.io/press/gong-launches-mission-big-dipper-revenue-harness
- S13 6sense Breakthrough 2026: https://www.destinationcrm.com/Articles/CRM-News/CRM-Across-the-Wire/6sense-Unveils-New-Brand-and-Product-Innovations-at-Breakthrough-2026-177369.aspx
- S14 Klue: https://klue.com/ai
- S15 HockeyStack: https://hockeystack.com/product/attribution
- S16 Salesforce AI SDR: https://www.salesforce.com/sales/ai-sales-agent/ai-sdr/
- S17 Agentforce pricing: https://www.salesforce.com/agentforce/pricing/
- S18 Qualified Piper: https://www.qualified.com/ai
- S19 Google sender guidelines: https://support.google.com/a/answer/81126
- S20 EU AI Act Article 50 (Goodwin): https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force
- S21 Clay AI pricing FAQ: https://www.clay.com/faq/how-has-ai-pricing-changed
- S22 Salesforce bring your own model: https://www.salesforce.com/blog/debunking-myths-salesforce-einstein-and-agentforce/
- S23 Open-source AI SDRs: https://github.com/Kandid-ai/AgentSDR, https://github.com/eracle/OpenOutreach, https://github.com/filip-michalsky/SalesGPT
- S24 HubSpot outcome pricing: https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete
- S25 Salesloft MCP server: https://www.salesloft.com/company/newsroom/salesloft-mcp-server-revenue-data-ai-ecosystem
- S26 Gong MCP: https://www.gong.io/press/gong-introduces-model-context-protocol-mcp-support-to-unify-enterprise-ai-agents-from-hubspot-microsoft-salesforce-and-others
- S27 Artisan Ava 2.0: https://www.artisan.co/blog/artisan-launches-ava-2-0-the-first-autonomous-ai-bdr-now-self-serve
- S28 AiSDR pricing: https://aisdr.com/pricing
- S29 Regie.ai pricing: https://www.regie.ai/pricing
- S30 Default routing: https://default.com/product/routing
- S31 Attio call recording: https://attio.com/help/reference/productivity-collaborating/call-recording
- S32 Outreach Omni and Agent Studio: https://www.businesswire.com/news/home/20260427304135/en/
- S33 ChatGPT deep research: https://help.openai.com/en/articles/10500283-deep-research-faq
- S34 Perplexity Deep Research: https://www.perplexity.ai/hub/blog/introducing-perplexity-deep-research

## Appendix: code locations

| Area  | What                                          | Where                                                                            |
| ----- | --------------------------------------------- | -------------------------------------------------------------------------------- |
| 3, 5  | Signal and fit-score models (unused)          | `libs/gtm/src/northgtm_gtm/accounts.py`                                          |
| 4     | Read-only page fetch                          | `backend/app/gtm/fetch_tool.py`                                                  |
| 6     | Draft checks and send policy                  | `libs/gtm/src/northgtm_gtm/outreach.py`                                          |
| 7, 13 | `send_linkedin`, `crm_write` actions (unused) | `libs/gtm/src/northgtm_gtm/review.py`                                            |
| 12    | Opened-source filter, provenance              | `libs/gtm/src/northgtm_gtm/evidence.py`, `runner.py`                             |
| 20    | Playbook definition and runner                | `content/playbooks/account-outreach.yaml`, `libs/gtm/src/northgtm_gtm/runner.py` |
| 21    | `/gtm` endpoints                              | `backend/app/controller/gtm_controller.py`                                       |
