# GTM agent platform capability taxonomy

Status: Reference · Updated: 2026-12-06

Scope: what buyers expect from AI GTM platforms, AI SDRs,
revenue agents and GTM workspaces. Builds on
the [competitive landscape](competitive-landscape.md) and [market assessment](market-assessment.md)
(their sources are reused) plus new web research on 2026-12-06.

## How to read this

- **Status**
  - **TS (table stakes):** offered by most vendors in at least two segments
    (AI-native platforms, AI SDRs, incumbents). A buyer will assume it exists
    and will ask about it in evaluation.
  - **DIFF (differentiator):** offered by a few vendors and used to win deals;
    not yet assumed.
  - **EMERG (emerging):** announced, in beta or in early form at one to three
    vendors during 2025–2026, or discussed by analysts and practitioners but
    rarely shipped.
- **Vendors** are listed with source keys like (S12). The source list is at the
  end. Keys marked † are pages fetched and read directly on 2026-12-06. Others
  come from search-result extracts of the cited page or from the two existing
  NorthGTM market documents. All capability claims are the vendor's own claims,
  not tested.
- **Unverified** means the claim came from a third party or a competitor, or
  the sources disagree.
- Status is a judgement from the evidence gathered here, not from an analyst
  framework. Gartner and Forrester criteria are behind paywalls and were not
  read (see Area 24).
- NorthGTM is not rated here. The [feature map](../02-product/feature-map.md)
  maps every capability to NorthGTM's status.

## Segment shorthand

| Segment                  | Vendors covered                                                                                                            |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| AI-native GTM platforms  | Rox, Clay, Unify, Common Room (Zoom), Actively, Default, Warmly, Attio (AI CRM)                                            |
| AI SDRs                  | 11x, Artisan, AiSDR, Regie.ai, Amplemarket (Duo), Qualified (Piper, inbound)                                               |
| Incumbents adding agents | Apollo, Outreach, Salesloft (+Clari), HubSpot Breeze, Salesforce Agentforce, Gong, ZoomInfo, 6sense, Microsoft Sales Agent |
| Adjacent specialists     | Klue/Crayon (competitive intel), HockeyStack (attribution)                                                                 |

---

## 1. ICP definition and TAM / list building

| Capability                                                                     | Vendors                                                                                                                     | Status                        |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Build a prospect list from filters (firmographic, title, seniority, geography) | Apollo (S27) (S30), Unify (S11†), Regie.ai (S26), AiSDR (S25), Artisan (S23), 11x (S19†), ZoomInfo (S61)                    | TS                            |
| Build a list from a natural-language ICP description                           | Regie.ai (RegieGO) (S26), Apollo AI Assistant (S27), Unify agentic chat (S11†)                                              | TS (rapidly becoming default) |
| Map the full TAM and score accounts by fit and intent with an agent            | Warmly TAM Agent (S59) (third-party description), Rox fit scores (S1†), Common Room AI Scoring (S16†)                       | DIFF                          |
| Lookalike account discovery from best customers                                | AiSDR lookalike domains are for sending, not ICP; lookalike ICP search **unverified** for most vendors                      | EMERG / unverified            |
| Buying-committee mapping (find all stakeholders at an account)                 | Common Room Buying Committee (S16†), Salesloft Buyer Identification with ZoomInfo (S34†), 6sense AI-Recommended Leads (S63) | DIFF                          |
| Exclusion of customers, competitors and open opportunities from lists          | Unify global and ruleset exclusions (S15) (S14)                                                                             | TS                            |
| Audiences synced to ad platforms (LinkedIn, Meta, Google)                      | Clay Audiences (Enterprise beta, Mar 2026) (S8) (S84), 6sense ads (S63)                                                     | DIFF (EMERG for AI-native)    |

## 2. Account and contact data, enrichment

| Capability                                                                    | Vendors                                                                                                                                                                   | Status                            |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Built-in B2B contact and company database                                     | Apollo 240M+ contacts (S30), Unify 1.1B+ people / 65M+ companies (S11†), 11x 400M+ (S19†), Artisan 300M+ (350M+ on another page) (S23), AiSDR 300M+ (S25), ZoomInfo (S61) | TS                                |
| Email finding and verification; phone enrichment                              | Unify phone and email enrichment (Base) (S11†), Apollo (S30), Common Room premium phone credits (S16†), Regie.ai verify (S26)                                             | TS                                |
| Waterfall enrichment across multiple data providers                           | Clay marketplace 150+ (or 200+) vendors (S4) (S84), Apollo waterfall (Dec 2025) (S29), AiSDR 20 providers (S25), Default waterfall (S58), Unify 40+ sources (S11†)        | TS                                |
| Show which provider supplied each field (data provenance)                     | Unify (S11†) (per landscape doc), Default provider ranking (S58)                                                                                                          | DIFF                              |
| AI web research agent that extracts arbitrary data points into a table column | Clay Claygent (S4) (S84), Common Room RoomieAI Research (S16†)                                                                                                            | DIFF (Clay defines it)            |
| Connect first-party data (CRM, product usage, warehouse) into enrichment      | Clay Claygent Connectors via MCP (S8), Common Room product signals (S16†), Rox warehouse-native (S1†), Gong Data Cloud to Snowflake (S54)                                 | DIFF                              |
| Continuous CRM data-quality agent (dedupe, fill, fix)                         | HubSpot Data Agent (S87) (S42), Common Room DataAgent (add-on) (S16†), Gong auto-enrichment (Sep 2026) (S50), ZoomInfo contact-enrichment agent (S61)                     | TS for incumbents, DIFF elsewhere |
| Credit- or meter-based enrichment billing                                     | Clay Data Credits (S6), Unify credits (S11†), Common Room Prospector credits (S16†), Regie.ai credits (S26)                                                               | TS (pricing norm)                 |

## 3. Signals and intent

| Capability                                                     | Vendors                                                                                                                                                                                              | Status                     |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Job-change / champion-tracking signals                         | Unify (S11†) (S12), Common Room Job Changes Tracking (S16†), Rox people changes (S1†), Artisan (S23)                                                                                                 | TS                         |
| Hiring signals (open roles, new exec hires)                    | Unify hiring signals (S11†), Rox new executive hires and hiring activity (S1†)                                                                                                                       | TS                         |
| Funding and news events                                        | Artisan funding events (S23), Clay (Claygent checks news to confirm a signal) (S7), Regie.ai "why now" signals (S26)                                                                                 | TS                         |
| Third-party topic intent (Bombora, G2, TrustRadius, HG)        | Common Room Bombora Surge topics (S16†), Unify G2 intent (S12), Clay TrustRadius and HG Insights (S7), 11x G2 research (S19†), 6sense keyword intent (S63)                                           | TS                         |
| Technographics (tech-stack signals)                            | Artisan technographic data (S23), 6sense technographics API (S63), Clay via HG Insights (S7)                                                                                                         | TS                         |
| Website visit intent (account level)                           | Unify (Business) (S11†), Clay Web Intent (beta) (S10) (S8), 11x visitor tracking (S19†), Common Room (S16†), HubSpot page views (S38†), Warmly (S59)                                                 | TS                         |
| Person-level website visitor identification                    | Common Room (deanonymization quotas; claims up to 50% person-level US visibility) (S16†) (S18), Warmly (vendor claim; G2 reviewers report accuracy issues) (S59)                                     | DIFF (accuracy unverified) |
| Product-usage signals (PLG)                                    | Common Room (add-on / Enterprise) (S16†), Unify via Segment or PostHog (S12)                                                                                                                         | DIFF                       |
| Social and community engagement signals                        | Common Room (S16†), Unify social signals (S12)                                                                                                                                                       | DIFF                       |
| Custom signals defined in natural language by an agent         | Unify Infinity Signals (S12) (third-party description), Common Room Custom Signals (S16†), Clay signals (S7)                                                                                         | EMERG                      |
| Predictive buying stage with explanation and confidence score  | 6sense (Breakthrough, Nov 2026: explanations, evidence and confidence per score) (S63)                                                                                                               | EMERG                      |
| Signal-triggered automation (signal starts a play or sequence) | Unify automated plays (Business) (S11†) (S13), 11x signals and triggers (S19†), Clay Sequencer from signals (S8), HubSpot auto-enrol on page view or form fill (S38†), Common Room Spark plays (S17) | TS                         |

## 4. Account research and meeting prep

| Capability                                                                  | Vendors                                                                                                                                                                                                                                                                    | Status                              |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Agent writes an account research summary                                    | Salesloft Account Research (S34†), Outreach Research Agent (S32), Rox Custom Account Research (S2), Apollo research agent (S27), Common Room RoomieAI Capture/Research (S16†), ZoomInfo GTM Workspace (S61), HubSpot Prospecting Agent (S38†), Microsoft Sales Agent (S66) | TS                                  |
| Person-level research (role, posts, interests)                              | Salesloft Person Research (S34†), Outreach Prospect Research (Apr 2026) (S32), 11x deep per-prospect research (S19†)                                                                                                                                                       | TS                                  |
| Research grounded in internal context (calls, emails, CRM history)          | Outreach (emails, Kaia calls, web) (S32), Rox knowledge graph and relationship history (S1†) (S2), Gong Revenue Graph (S49), 11x CRM and call history (S21)                                                                                                                | TS for incumbents, DIFF for AI SDRs |
| Scheduled / recurring research refresh across many accounts                 | Outreach scheduled research (Feb 2026) (S32)                                                                                                                                                                                                                               | DIFF                                |
| Automatic pre-meeting briefs from the calendar                              | Rox pre-meeting briefs (S2), ZoomInfo meeting prep agent (S61), Salesloft Share Internal Notes play (S34†)                                                                                                                                                                 | TS (for AE-facing tools)            |
| Research delivered in Slack (zero-prep prospecting)                         | Common Room RoomieAI Spark (S17), Clay agent Slack message (image only) (S4)                                                                                                                                                                                               | DIFF                                |
| Generated artefacts: first-call decks, documents, spreadsheets, custom apps | Rox artifacts and custom apps (S1†)                                                                                                                                                                                                                                        | EMERG                               |
| Chat over account data ("Ask X anything")                                   | Ask Salesloft (S34†), Outreach Omni (S31) (S86), Ask Attio (S55) (S57), Common Room Ask CR Anything (S16†), 6sense RevvyAI (S63), Gong Assistant (S52)                                                                                                                     | TS                                  |

## 5. Scoring and prioritisation

| Capability                                             | Vendors                                                                                                                                     | Status                |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| AI lead/account scoring                                | Apollo lead scoring (third-party) (S30), Common Room AI Scoring (S16†), Rox fit scores and play readiness (S1†), 6sense buying stages (S63) | TS                    |
| Daily prioritised to-do list for reps from signals     | Salesloft Rhythm Prioritizer (S34†), Rox (S1†), ZoomInfo deal prioritisation (S61)                                                          | TS (sales engagement) |
| Agent recommends which companies to enrol in outreach  | HubSpot Prospecting Agent (S38†)                                                                                                            | DIFF                  |
| Account activity / health scoring                      | Gong Account Boards activity scoring (2026) (S54), HubSpot Customer health agent (beta) (S42)                                               | DIFF                  |
| Explainable scores (why this account, with evidence)   | 6sense (Nov 2026) (S63)                                                                                                                     | EMERG                 |
| Signal-based prioritisation acquired by data platforms | Clay acquired Pocus (Mar 2026; per Clay's own guide) (S85)                                                                                  | (market signal)       |

## 6. Messaging and personalisation

| Capability                                                                             | Vendors                                                                                                                                                               | Status                   |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| AI-written personalised first-touch emails                                             | Every vendor profiled: Unify (S11†), Apollo (S27), HubSpot (S38†), Salesloft AI Email Steps (S34†), 11x (S19†), Artisan (S22), AiSDR (S25), Regie.ai (S26), Clay (S4) | TS                       |
| Company knowledge base (positioning, proof points, approved content) that grounds copy | 11x knowledge base (S19†), Outreach Knowledge store (S31), Gong Engage drafts from Revenue Graph (S54)                                                                | TS                       |
| Edit, regenerate, tone and length controls before send                                 | HubSpot (edit/regenerate) (S38†), Salesloft Generative Email Assistant (S34†)                                                                                         | TS                       |
| Multilingual outreach                                                                  | 11x 105+ languages (S19†)                                                                                                                                             | DIFF                     |
| Reusable playbooks / plays capturing a winning motion                                  | 11x playbooks (S19†), Unify plays (S13), Salesloft plays (S34†)                                                                                                       | TS                       |
| AI voice notes for LinkedIn using a cloned voice                                       | Amplemarket Duo Voice (S62)                                                                                                                                           | EMERG                    |
| Per-claim citations in drafts, or blocking drafts with uncited claims                  | None found (Outreach Omni shows referenced documents in chat answers (S32); 6sense shows evidence for scores (S63))                                                   | EMERG (gap)              |
| Brand / banned-phrase guardrails on generated copy                                     | 11x guardrails on what the agent can say (S21); practitioner guidance (S70)                                                                                           | DIFF (rarely documented) |

## 7. Multichannel sequencing

| Capability                                                    | Vendors                                                                                                                                                   | Status                                 |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Native email sequences with steps, delays and exit conditions | Unify (S11†), Apollo (S30), Outreach, Salesloft Cadences (S34†), 11x sequence builder (S19†), Clay Sequencer (S8), HubSpot (S38†), Regie.ai (S26)         | TS                                     |
| LinkedIn steps in sequences (connection, message, voice note) | 11x (email + social) (S20), Amplemarket (S62), AiSDR (S25), Warmly TAM Agent (third-party) (S59); Unify LinkedIn **unverified** (S11†)                    | TS for AI SDRs (ToS risk; see Area 18) |
| Phone in sequences: click-to-call, power or parallel dialer   | Unify click-to-call (Free) and Power Dialer (Business) (S11†), Apollo Power/Parallel Dialer (plan details conflict) (S30), Regie.ai parallel dialer (S26) | TS                                     |
| SMS and WhatsApp                                              | 11x Julian (SMS, WhatsApp) (S19†) (S20)                                                                                                                   | DIFF                                   |
| AI voice agent placing outbound calls                         | 11x consented outbound calling (S19†)                                                                                                                     | EMERG (TCPA exposure)                  |
| Mixed agent + human tasks in one sequence                     | Salesloft Cadences/Rhythm (S34†), Outreach (S31)                                                                                                          | TS (engagement suites)                 |
| Signal-based auto-enrolment and unenrolment                   | Unify (checks exclusions every 15 min, auto-removes) (S14), HubSpot triggers (S38†)                                                                       | TS                                     |

## 8. Deliverability and sending infrastructure

| Capability                                                                                | Vendors                                                                                                                                                        | Status                            |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Send from the user's own Gmail / Outlook mailbox                                          | Regie.ai (S26), HubSpot (S38†), Unify (S11†), Rox (Gmail, Outlook) (S1†)                                                                                       | TS                                |
| Managed / provisioned mailboxes and lookalike domains                                     | Unify managed Gmail/Outlook $25/mailbox/mo (Business) (S11†), AiSDR lookalike domains (S25), 11x mailbox setup (S21)                                           | TS for AI SDRs                    |
| Mailbox warm-up                                                                           | Unify (S11†), AiSDR (S25), Amplemarket (S62), 11x (bundled) (S21), Artisan (search extract of vendor page; not confirmed on fetched page) (S24)                | TS for AI SDRs                    |
| Mailbox / domain rotation                                                                 | Unify (S11†), 11x inbox rotation (S21), Amplemarket (third-party) (S62)                                                                                        | TS for AI SDRs                    |
| Mailbox health and inbox-placement monitoring                                             | 11x per-mailbox and per-domain placement (S19†), Artisan health score and dynamic sending limits (search extract) (S24), Unify deliverability analytics (S11†) | DIFF                              |
| Bounce prevention / email verification before send                                        | Unify bounce prevention (S11†), Apollo (claims 45% lower bounce with waterfall) (S29)                                                                          | TS                                |
| Daily caps and sending windows                                                            | Agentforce engagement rules (when emails can be sent) (S44), OpenOutreach caps (S80)                                                                           | TS                                |
| SPF/DKIM/DMARC, one-click unsubscribe, spam rate < 0.3% (Gmail/Outlook bulk sender rules) | Requirement set by mailbox providers (S71); vendor support of setup **unverified** per vendor                                                                  | TS (regulatory-style requirement) |
| Phone number reputation: local presence, number rotation, spam-label checks               | Apollo (Dec 2025 notes) (S29), 11x call deliverability (S19†)                                                                                                  | DIFF                              |

## 9. Inbox, reply handling and meeting booking

| Capability                                                              | Vendors                                                                                                         | Status               |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------- |
| Reply classification (interested, objection, OOO, unsubscribe)          | 11x smart replies (S19†), AiSDR (S25)                                                                           | TS for AI SDRs       |
| AI-drafted or autonomous replies, objection handling                    | 11x (S21), Agentforce SDR (S43†), AiSDR co-pilot mode (S25), Amplemarket Duo Inbox (S62)                        | TS for AI SDRs       |
| Escalation of replies to a human                                        | 11x (S19†), Agentforce hand-off (S43†)                                                                          | TS                   |
| Unified inbox across email and LinkedIn                                 | AiSDR (S25), Amplemarket Duo Inbox (S62)                                                                        | DIFF                 |
| Book meetings directly onto rep calendars                               | Agentforce SDR (S43†), Rox (S1†), Qualified Piper (S60), Warmly chat (S59), Default scheduling (S58), 11x (S21) | TS                   |
| Inbound lead routing (territory, segment, owner, round-robin) with logs | Default routing canvas and routing logs (S58), 11x routing (S19†)                                               | TS for inbound tools |
| Instant scheduling after form submit                                    | Default (S58)                                                                                                   | TS for inbound tools |

## 10. Website visitor engagement and inbound agents

| Capability                                            | Vendors                                                                                          | Status             |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------ |
| AI chat agent on the website that qualifies and books | Qualified Piper (chat, voice, video) (S60), Warmly Inbound Agent (S59), 11x Julian chatbot (S20) | DIFF               |
| AI inbound phone agent / callback                     | 11x Julian (S19†)                                                                                | DIFF               |
| Inbound lead qualification agent (fit, need, timing)  | 11x (S19†), Default (S58), Agentforce SDR (inbound-first) (S43†)                                 | TS                 |
| Dynamic content offers to visitors                    | Qualified Piper (S60)                                                                            | DIFF               |
| Website deanonymisation feeding outbound              | Unify, Clay Web Intent, Common Room, Warmly (see Area 3)                                         | TS (account level) |

## 11. Human in the loop, approvals and autonomy controls

| Capability                                                            | Vendors                                                                                                                                                              | Status                            |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Per-message "review before send" vs "send automatically" setting      | HubSpot Prospecting Agent per selling profile (S38†) (landscape doc KB), Artisan "approval gates wherever you want them" (S22), AiSDR managed service approval (S25) | TS (expected as an option)        |
| Autonomy tiers (research-only vs research-and-engage)                 | Microsoft Sales Agent (S66), Agentforce (seller chooses which leads go to the agent) (S43†) (S44)                                                                    | TS for incumbents                 |
| Approval of agent actions (e.g. CRM field updates) in Slack / Teams   | Outreach deal field updates to Slack (S31), Outreach Deal Agent Teams notifications (Aug 2026) (S33), Clay agent Slack approve/edit (image only) (S4)                | DIFF                              |
| Approvals and limits for multi-agent teams                            | ZoomInfo Agent Teams (S61)                                                                                                                                           | EMERG                             |
| Agent "guardrails" on scope, topics and data access                   | Agentforce Agent Builder guardrails (S43†) (S46), Gong configurable oversight and inherited permissions (S49), Rox role/territory scoping (S2), 11x guardrails (S21) | TS (as a claim)                   |
| Draft-only by default with explicit toggle for auto-send; QA sampling | Practitioner and vendor guidance (S70); OSS AgentSDR auto-send off by default (S80)                                                                                  | EMERG as default; TS as an option |
| Reviewer identity and decision audit (who approved what)              | Not documented by profiled vendors; Gong audit trail on agent actions (S49)                                                                                          | EMERG                             |

## 12. Evidence, citations and explainability

| Capability                                                                  | Vendors                                                                         | Status                              |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------- |
| Show sources / referenced documents behind an AI answer                     | Outreach Omni shows documents it referenced (Jun 2026) (S32)                    | EMERG                               |
| Explanations, evidence and confidence for scores and predictions            | 6sense (Nov 2026) (S63)                                                         | EMERG                               |
| Data provenance per field                                                   | Unify (S11†), Default (S58)                                                     | DIFF                                |
| Signal verification by an agent before acting                               | Clay (Claygent confirms signals against company sites and news) (S7)            | DIFF                                |
| Per-claim citations in outbound drafts; blocking approval on uncited claims | None found in any profiled vendor (consistent with landscape doc)               | EMERG (open gap)                    |
| Audit trail of agent actions                                                | Gong (S49), Default routing logs (S58), Unify Play Builder execution logs (S14) | DIFF, trending to TS for enterprise |

## 13. CRM sync and hygiene

| Capability                                                 | Vendors                                                                                                                  | Status                |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------- |
| Native Salesforce and HubSpot integration                  | Rox (S1†), 11x (+Pipedrive) (S19†), Apollo (S28), Common Room (S16†), AiSDR (S25), Regie.ai (S26), Unify (S11†)          | TS                    |
| Bidirectional (read-write) CRM sync                        | Unify read-write on Business only (read-only on Pro) (S11†), AiSDR two-way HubSpot (S25), Clay CRM sync from Growth (S5) | TS (often tier-gated) |
| Log every touch / interaction to CRM automatically         | Agentforce SDR (S43†), 11x CRM enrichment (S19†)                                                                         | TS                    |
| Post-call CRM updates (next steps, close date, objections) | Rox (S1†), Outreach Deal Agent suggested field updates (S33), Salesloft methodology extraction (MEDDPICC) (S34†)         | TS (for AE tools)     |
| Stop sequences on CRM field changes                        | Unify (Salesforce field updates stop sequences) (S14)                                                                    | TS                    |
| Built-in lightweight CRM                                   | Regie.ai (S26), Attio (AI-native CRM) (S55)                                                                              | DIFF                  |
| AI-native CRM with agents and AI workflows                 | Attio (Ask Attio, rebuilt Workflows with agents Jun 2026) (S55) (S57), HubSpot, Salesforce                               | DIFF / incumbents     |

## 14. Call recording and conversation intelligence

| Capability                                            | Vendors                                                                                                                                                                                        | Status                    |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Record, transcribe and summarise calls                | Gong (S49), Outreach Kaia (S33), Salesloft Conversation Intelligence (Jul 2026) (S37), Attio call recorder (Pro+) (S56) (S57), Rox conversation intelligence (S1†), Apollo (third-party) (S30) | TS                        |
| Extract methodology fields (MEDDPICC etc.) from calls | Salesloft (S34†), Outreach Deal Agent (S33)                                                                                                                                                    | TS (engagement/RI suites) |
| AI coaching and skill scoring from calls              | Outreach Smart Kaia Coach (S32), Salesloft Sales Strategist, Objection Handling Insight (S34†)                                                                                                 | TS (RI suites)            |
| Conversation signals triggering next actions / agents | Salesloft CI as live signal layer (S37), Gong event-triggered agents (S50)                                                                                                                     | DIFF                      |
| Backfill insights from historical calls               | Outreach (30–90 days, Aug 2026) (S33)                                                                                                                                                          | DIFF                      |

## 15. Deal and pipeline management, forecasting

| Capability                                                                | Vendors                                                                                                                                  | Status                               |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| AI deal summaries and next steps                                          | Salesloft Deal Summaries (S34†), Rox deal management (S1†), Gong (S52)                                                                   | TS                                   |
| Deal-risk and stalled-deal detection                                      | Salesloft Stalled Deals (S34†), Outreach deal risk and inactivity detection (S31) (S32), HubSpot Deal loss / Closing agents (beta) (S42) | TS                                   |
| AI forecasting and deal predictor                                         | Gong Forecast + AI Deal Predictor (300+ signals; vendor claim) (S53), Clari Forecast inside Salesloft (Apr 2026) (S36)                   | TS (RI category), DIFF for AI-native |
| Pre-forecast agent checks Commit deals against contract and call evidence | Gong (Dec 2026) (S52)                                                                                                                    | EMERG                                |
| Forecast by territory / product line                                      | Gong (Nov 2026) (S54)                                                                                                                    | TS (RI category)                     |
| Agent pipeline impact and closed-won attribution per agent                | Outreach individual agent reporting (Jun 2026) (S32)                                                                                     | EMERG                                |

## 16. Account planning and expansion

| Capability                                                 | Vendors                                                               | Status |
| ---------------------------------------------------------- | --------------------------------------------------------------------- | ------ |
| Per-account growth / expansion plans generated by an agent | Rox (S1†)                                                             | DIFF   |
| Cross-sell and upsell discovery across the customer base   | Rox (S1†), Gong Account Boards (expansion risk/opportunity) (S54)     | DIFF   |
| Agents that update account plans and deal briefs           | Gong Custom Agents (Dec 2026) (S52)                                   | EMERG  |
| Persistent per-account agent that keeps context over time  | Actively (landscape doc), Rox (agent assigned to account) (S2)        | EMERG  |
| Customer-health agents (renewal risk)                      | HubSpot Customer health agent (beta) (S42), Gong Account Boards (S54) | DIFF   |
| Deal rooms from discovery calls                            | Gong via partners (Accord, trumpet) (S52)                             | EMERG  |

## 17. Marketing and enablement content

| Capability                                              | Vendors                                                                    | Status                                               |
| ------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------- |
| Auto-refreshed competitive battlecards                  | Klue Compete Agent (S64); Crayon (third-party description; **unverified**) | TS in CI tools, absent from most GTM agent platforms |
| Ask competitive questions in Slack / Teams / Salesforce | Ask Klue (S64)                                                             | DIFF                                                 |
| Content agent (blogs, landing pages, campaign assets)   | HubSpot Content Agent, Campaign Agent (S87) (S42)                          | DIFF                                                 |
| Nurture emails tailored to behaviour                    | HubSpot Nurture Agent (S42)                                                | EMERG                                                |
| Launch kits / messaging packs                           | No profiled GTM agent vendor documents this                                | Not evidenced                                        |
| Win-loss analysis                                       | Klue Win-Loss (S64), HubSpot Deal loss agent (beta) (S42)                  | DIFF                                                 |

## 18. Governance and compliance

| Capability                                                                         | Vendors / requirement                                                                                                                                                                         | Status                         |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Opt-out / unsubscribe honoured and propagated to future sequences                  | Unify opt-out blocks future enrolment (note: an "unsubscribe" reply stops the sequence but needs a manual opt-out for future sequences) (S14), Agentforce mandatory Opt Out Lead action (S44) | TS                             |
| Global suppression / do-not-contact lists                                          | Unify global exclusions (S15)                                                                                                                                                                 | TS                             |
| Gmail/Yahoo/Microsoft bulk-sender rules (auth, one-click unsubscribe, spam < 0.3%) | Google (S71), Microsoft (from May 2025) (landscape doc)                                                                                                                                       | TS                             |
| GDPR / PECR handling for named business contacts                                   | ICO PECR guidance (S72); Common Room "GDPR compliant" (S16†)                                                                                                                                  | TS (as claim)                  |
| SOC 2 Type II                                                                      | Rox (S1†), Common Room (S16†)                                                                                                                                                                 | TS for enterprise deals        |
| No training on customer data; zero data retention with model providers             | Rox (S1†), Salesforce Trust Layer ZDR (S46), HubSpot (ZDR "wherever possible") (S41)                                                                                                          | TS                             |
| PII masking before prompts reach the LLM                                           | Salesforce Einstein Trust Layer (S46)                                                                                                                                                         | DIFF                           |
| Role/territory-scoped data access for agents                                       | Rox (S2), Gong inherited permissions (S49), Agentforce data access controls (S46)                                                                                                             | TS (enterprise)                |
| SSO, SAML, SCIM                                                                    | Unify (Business) (S11†), Common Room (SAML/SCIM) (S16†)                                                                                                                                       | TS (enterprise)                |
| TCPA consent for AI-voice outbound calls                                           | FCC treats AI voices as "artificial voice" (Feb 2024; secondary source) (S74); 11x consented calling only (S19†)                                                                              | TS where voice agents are sold |
| EU AI Act Article 50 transparency (applies from 2 Aug 2026)                        | Legal requirement (S73); no vendor feature found                                                                                                                                              | EMERG                          |
| LinkedIn automation within platform terms                                          | Risk widely discussed; no vendor documents compliance; **unverified**                                                                                                                         | (risk)                         |
| Content moderation (end abusive chats)                                             | Qualified Piper (S60)                                                                                                                                                                         | DIFF                           |
| Spend caps on AI usage                                                             | HubSpot (Oct 2026) (S40)                                                                                                                                                                      | EMERG → TS                     |

## 19. Analytics and attribution

| Capability                                                     | Vendors                                                                 | Status                                                    |
| -------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------- |
| Sequence and rep activity analytics (opens, replies, meetings) | Unify (Pro) (S11†), Apollo, Outreach, Salesloft                         | TS                                                        |
| Pipeline attribution to plays / signals                        | Unify pipeline attribution, signal analytics (Business) (S11†)          | DIFF                                                      |
| ROI analytics (time saved, cost saved, pipeline) for the agent | 11x (S19†), Outreach per-agent pipeline and closed-won (Jun 2026) (S32) | DIFF                                                      |
| Natural-language analytics ("why did pipeline drop?")          | HockeyStack Odin (S65), Salesloft Analytics Interpreter (S34†)          | DIFF                                                      |
| Multi-touch attribution (multiple models, cookieless)          | HockeyStack 9 models (S65)                                              | TS in attribution tools, absent from most agent platforms |
| Warehouse export / native analytics on warehouse               | Rox warehouse-native (S1†), Gong Data Cloud to Snowflake (S54)          | DIFF                                                      |

## 20. Agent builder, workflows and automation

| Capability                                                     | Vendors                                                                                                                   | Status                  |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Prebuilt agents for common GTM jobs                            | All incumbents: HubSpot Breeze/Agent Hub (S42), Salesloft (S34†), Outreach (S32), ZoomInfo GTM Studio (S61), Apollo (S27) | TS                      |
| Visual workflow / play builder                                 | Unify Play Builder (S13), Default canvas (S58), Clay tables and workflows (S4), Outreach Agent Studio canvas (S86)        | TS                      |
| Build custom agents from a plain-language description          | Gong Custom Agents (S49) (S50), Attio (build workflow from a described goal) (S55) (S57), Agentforce Agent Builder (S43†) | DIFF (fast becoming TS) |
| Scheduled and event-triggered agents                           | Gong event-driven agents (Sep 2026) (S50), Outreach Agent Studio scheduling (S86), Outreach scheduled research (S32)      | DIFF                    |
| Multi-agent orchestration (agent teams running a whole motion) | ZoomInfo Agent Teams (Oct 2026) (S61), Gong Revenue Harness (S49)                                                         | EMERG                   |
| Conversational "do it from chat" execution                     | Unify single chat (S11†), Apollo AI Assistant (S27), Outreach Omni (S86), Ask Attio (S55)                                 | TS                      |
| CLI / code-first building for GTM engineers                    | Common Room CLI (S16†), Clay used from Claude Code (practitioner post) (search, unverified)                               | EMERG                   |

## 21. Integrations, API and MCP

| Capability                                                                          | Vendors                                                                                                                                                           | Status                           |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Slack notifications and actions                                                     | Unify (Pro) (S11†), 11x (S19†), Rox (S1†), Common Room (S16†), Qualified (S60)                                                                                    | TS                               |
| Public API and webhooks                                                             | Unify (Business) (S11†), 11x one API (S19†), Common Room webhooks (S16†), Qualified API (Enterprise) (S60)                                                        | TS                               |
| MCP server exposing the vendor's data to external agents (Claude, ChatGPT, Copilot) | Common Room (all plans) (S16†) (S83), Salesloft (in Claude connector directory) (S35), Gong (S51), Apollo (S30), Attio (S57), ZoomInfo GTM.AI (S61), 6sense (S63) | TS (became table stakes in 2026) |
| MCP client: vendor's agents act in other tools                                      | Gong (Dec 2026) (S52), Clay Claygent Connectors (S8), Outreach Omni external connectors (S32)                                                                     | DIFF                             |
| Data-warehouse connection (Snowflake etc.)                                          | Rox (S1†), Gong Data Cloud (S54)                                                                                                                                  | DIFF                             |
| Calendar, Gmail, Outlook, Teams, Zoom                                               | Rox (S1†), HubSpot (S38†), Outreach Teams (S33)                                                                                                                   | TS                               |
| Embedded in Microsoft 365 / Copilot                                                 | Microsoft Sales Agent with Salesforce or Dynamics (S66), Gong MCP for M365 Copilot (S51)                                                                          | DIFF                             |

## 22. Model choice and BYOM

| Capability                              | Vendors                                                                    | Status            |
| --------------------------------------- | -------------------------------------------------------------------------- | ----------------- |
| Choose among several LLMs per task      | Clay (many models; 80% fixed price; reasoning models at 0% markup) (S9)    | DIFF              |
| Bring your own API key                  | Clay (still counts as an Action) (S9)                                      | DIFF              |
| Bring your own model (customer-managed) | Salesforce BYOM via Einstein (outside global opt-out) (S47)                | DIFF (enterprise) |
| Vendor-proprietary GTM model            | HockeyStack Nex-LM (S65), Actively custom reasoning models (landscape doc) | EMERG             |
| Model disclosed to buyer                | Unify lists "Standard models (GPT 5.4)" on plans (S11†)                    | DIFF              |
| Local / on-device models                | No commercial vendor found; OSS only (S80)                                 | Absent in market  |

## 23. Deployment, data residency and security posture

| Capability                                                 | Vendors                                                                                                                                                                                                                                                   | Status                                                                               |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Multi-tenant cloud SaaS                                    | All profiled commercial vendors                                                                                                                                                                                                                           | TS                                                                                   |
| Desktop app or browser extension client                    | Rox Mac app and extension (S1†)                                                                                                                                                                                                                           | DIFF                                                                                 |
| EU data residency                                          | HubSpot EU data centre (Germany), with AI sub-processor locations listed and some processing possibly outside region (S41); Salesforce Hyperforce EU Operating Zone (select products) (S48); Instantly US-only hosting, EU residency by negotiation (S78) | TS for incumbents; mostly absent for AI-native start-ups (**unverified** per vendor) |
| Trust centre with sub-processor list                       | Rox (S1†), HubSpot (S41)                                                                                                                                                                                                                                  | TS                                                                                   |
| Self-hosted / on-premises / customer-VPC                   | Not found for any commercial vendor; OSS AgentSDR self-hosted (S80)                                                                                                                                                                                       | Absent in market                                                                     |
| Warehouse-native (agents run on customer's warehouse data) | Rox (S1†)                                                                                                                                                                                                                                                 | DIFF                                                                                 |

## 24. Pricing models

| Model                                  | Vendors                                                                                                                                                                        | Status             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| Per-seat subscription                  | Unify $20–$60/seat (S11†), Regie.ai $41–$150 (S26), Apollo (third-party prices) (S28), Attio (credits on top) (S57)                                                            | TS                 |
| Credit / usage pool                    | Clay Data Credits + Actions (S6), Unify credits (S11†), Common Room research credits (S16†), Attio AI credits (S57), Gong Credits for auto-triggered agents (unverified) (S50) | TS                 |
| Per-action metering                    | Salesforce Flex Credits about $0.10/action (S45)                                                                                                                               | TS for incumbents  |
| Outcome-based (per lead / per meeting) | HubSpot $1 per lead recommended (Apr 2026) (S39), AiSDR $1.50 per person prospected (S25), per-meeting $50–$300 (third-party ranges) (S75)                                     | DIFF / EMERG       |
| Flat "digital worker" annual contracts | 11x (~$3,750/mo, unverified) (S21), Qualified ($40–68k/yr estimate, unverified) (S60), Warmly (from $10k/yr, unverified) (S59)                                                 | TS for AI SDRs     |
| Managed service / done-for-you         | AiSDR from $149/campaign (S25), Rox "we build your workflows" (S1)                                                                                                             | DIFF               |
| Free tier / introductory free AI       | Unify Free (S11†), Clay Free (S5), Regie.ai Free (S26), Apollo AI Assistant free on paid plans (S27)                                                                           | TS for PLG vendors |
| Spend caps                             | HubSpot (S40)                                                                                                                                                                  | EMERG              |
| Add-on mailboxes, dialer, data credits | Unify mailboxes $25/mo (S11†), Apollo dialer add-on (conflicting) (S30)                                                                                                        | TS                 |

## 25. Analyst and buyer evaluation criteria (meta)

- Constellation Research ShortList for AI-powered virtual SDR agents uses
  threshold criteria including CRM, CPQ and ERP integration, automated workflow
  management and automated meeting scheduling. (S67)
- Gartner 2026 notes are titled "Stop Replacing SDRs With AI. Redesign Them
  Around Buyer Journeys" (30 Jul 2026) and "Manage AI SDR Agents Like Digital
  Employees, Not Software" (11 Sep 2026); criteria are paywalled and
  **unverified**. Gartner predicts agents will outnumber sellers 10:1 by 2028
  with fewer than 40% of sellers reporting productivity gains. (S77)
- Vendor buyer guides (Unify) tell buyers to test research accuracy, data
  provenance, human control, deliverability, CRM governance and measurable
  pipeline outcomes. (S68) (self-interested)
- Apollo's governance guidance calls for immutable activity logs, RBAC, drift
  monitoring and staged rollout, mapped to NIST AI 600-1. (S70) (self-interested)
- Category framing converges on three things: unified data, cross-tool
  orchestration, and agents that act rather than only surface insight.
  (S81)

---

## Observations

1. **Table stakes have widened in 2026.** An AI GTM product is expected to
   ship data + signals + research + AI copy + sending + CRM sync together. MCP
   servers, Slack delivery and chat-driven execution moved from novel to
   expected within the year.
2. **Deliverability is a hard requirement for any tool that sends.** Warm-up,
   rotation, managed mailboxes and bounce checks are bundled by every AI SDR.
3. **Human control is offered but not enforced.** "Review before send" is
   available as an option (HubSpot, Artisan); incumbents favour autonomy tiers
   and guardrails rather than per-message approval.
4. **Evidence is the clearest open gap.** Explainability is arriving for
   scores (6sense) and chat answers (Outreach Omni), but no vendor documents
   per-claim citations in outbound drafts or blocks approval on uncited claims.
5. **Deployment control is the other gap.** No commercial vendor offers
   self-hosting, local models or customer-VPC; EU residency exists mainly at
   HubSpot and Salesforce.
6. **Pricing is fragmenting** into seats + credits + outcome meters, with
   spend caps appearing as a response to bill shock.
7. **Agent builders and multi-agent orchestration** (Gong Custom Agents,
   Outreach Agent Studio, ZoomInfo Agent Teams, Attio Workflows) are the
   2026 frontier among incumbents.

## Gaps in this research

- No hands-on testing; all claims are vendor statements.
- Vendor plan-level details (Apollo dialer, Clay prices, 11x pricing) conflict
  across sources.
- Gartner and Forrester criteria not read (paywalled).
- Crayon 2026 capabilities, Nooks/Orum AI dialers, Actively feature detail and
  Rox–Snowflake specifics not confirmed.
- LinkedIn automation compliance stance per vendor not found.
- Security certifications were checked only for Rox and Common Room.

---

## Sources

† = page fetched and read on 2026-12-06. Others: search-result extracts or
the NorthGTM market documents.

- S1† Rox homepage — https://www.rox.com
- S2 Rox docs, pre-meeting briefs — https://www.rox.com/docs/product/research/pre-meeting-briefs ; https://docs.rox.com/development/how-to-use-rox/plan/pre-meeting-briefs
- S3 Tech Funding News, Rox Series B — https://techfundingnews.com/sequoia-backed-rox-raises-100m-at-1-3b-valuation-can-ai-agents-unseat-salesforce-in-sales/
- S4 Clay homepage — https://www.clay.com
- S5 Clay pricing — https://www.clay.com/pricing
- S6 Clay new pricing blog — https://www.clay.com/blog/introducing-clays-new-pricing
- S7 Clay signals — https://www.clay.com/signals
- S8 Clay Sculpt 2025 launches — https://www.clay.com/blog/sculpt-2025-product-launches
- S9 Clay FAQ, AI pricing — https://www.clay.com/faq/how-has-ai-pricing-changed ; https://university.clay.com/docs/ai-pricing
- S10 Clay intent data guide — https://www.clay.com/guides/intent-data
- S11† Unify pricing — https://www.unifygtm.com/pricing
- S12 Unify signals — https://unifygtm.com/products/signals ; third-party: https://pipeline.zoominfo.com/sales/unify-gtm-review
- S13 Unify plays — https://unifygtm.com/plays
- S14 Unify support, opt-outs and exclusions in sequences — https://support.unifygtm.com/articles/1798490418-how-do-email-opt-outs-and-exclusions-work-in-unify-sequences ; https://support.unifygtm.com/articles/1747463545-understanding-sequence-completion-and-opt-outs ; https://support.unifygtm.com/articles/8816513113-how-do-i-stop-sequences-when-salesforce-fields-are-updated
- S15 Unify support, exclusions — https://support.unifygtm.com/articles/7936933290-how-do-exclusions-work-in-unify
- S16† Common Room pricing — https://www.commonroom.io/pricing/
- S17 Common Room RoomieAI Spark — https://www.commonroom.io/blog/roomieai-spark-zero-prep-prospecting/
- S18 Zoom to acquire Common Room — https://www.zoom.com/en/blog/zoom-to-acquire-common-room/ ; https://investors.zoom.us/news-releases/news-release-details/zoom-acquire-common-room-bringing-buyer-intelligence-its-ai
- S19† 11x platform overview — https://docs.11x.ai/platform/overview
- S20 11x multi-channel sequences — https://www.11x.ai/platform/outreach-workflows/multi-channel-sequences
- S21 11x homepage and guides — https://www.11x.ai ; https://www.11x.ai/guides/email-deliverability-tools-b2b-sales-teams
- S22 Artisan Ava 2.0 — https://www.artisan.co/blog/artisan-launches-ava-2-0-the-first-autonomous-ai-bdr-now-self-serve
- S23 Artisan B2B data — https://artisan.co/products/b2b-data
- S24 Artisan deliverability — https://artisan.co/features/email-deliverability (fetched page showed only "human-in-the-loop controls"; warm-up and health-score claims come from a search extract)
- S25 AiSDR pricing — https://aisdr.com/pricing
- S26 Regie.ai pricing — https://www.regie.ai/pricing
- S27 Apollo AI Assistant launch — https://www.apollo.io/newsroom/announcements/apollo-launches-ai-assistant-powering-end-to-end-agentic-workflows-in-the-first-ai-native-all-in-one-gtm-platform
- S28 Apollo pricing — https://www.apollo.io/pricing
- S29 Apollo release notes 2025 — https://knowledge.apollo.io/hc/en-us/articles/34072157047309-Release-Notes-2025
- S30 Apollo vs FullEnrich — https://www.apollo.io/insights/apollo-vs-fullenrich ; third-party: https://pipeline.zoominfo.com/sales/apollo-features
- S31 ContentGrip, Outreach Omni — https://www.contentgrip.com/outreach-omni-ai-agents/
- S32 Outreach April 2026 release and release notes — https://www.outreach.ai/resources/blog/outreach-april-2026-product-release ; https://support.outreach.io/support/solutions/articles/159000432165-outreach-product-release-notes-june-2026 ; https://outreach.io/resources/blog/february-2026-product-release
- S33 Outreach release notes Aug 2026 — https://support.outreach.io/support/solutions/articles/159000434715-outreach-product-release-notes-august-2026
- S34† Salesloft AI agents — https://salesloft.com/platform/ai-agents
- S35 Salesloft MCP server — https://www.salesloft.com/company/newsroom/salesloft-mcp-server-revenue-data-ai-ecosystem
- S36 Clari + Salesloft forecasting — https://www.clari.com/press/clari-salesloft-forecasting-execution-mcp-server/
- S37 Salesloft Conversation Intelligence — https://www.salesloft.com/company/newsroom/salesloft-conversation-intelligence
- S38† HubSpot KB, Prospecting Agent — https://knowledge.hubspot.com/prospecting/use-the-prospecting-agent
- S39 HubSpot outcome pricing — https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete
- S40 CMSWire, HubSpot spend caps — https://www.cmswire.com/digital-experience/hubspot-rolls-out-ai-spend-caps-flexible-billing/
- S41 HubSpot data centres and AI infrastructure FAQ — https://www.hubspot.com/data-centers ; https://knowledge.hubspot.com/hubspot-ai-cloud-infrastructure-frequently-asked-questions
- S42 Zapier, HubSpot AI tools (Agent Hub, agent list) — https://zapier.com/blog/hubspot-ai-tools/ ; https://knowledge.hubspot.com/ai/understand-breeze
- S43† Salesforce AI SDR — https://www.salesforce.com/sales/ai-sales-agent/ai-sdr/
- S44 Agentforce for Sales Development implementation guide — https://www.salesforce.com/en-us/wp-content/uploads/sites/4/documents/guides/Agentforce-for-Sales-Development-Implementation-Guide.pdf
- S45 Agentforce pricing — https://www.salesforce.com/agentforce/pricing/
- S46 Agentforce privacy FAQ and trust patterns — https://www.salesforce.com/en-us/wp-content/uploads/sites/4/documents/legal/Privacy/agentforce-privacy-FAQ.pdf ; https://trailhead.salesforce.com/content/learn/modules/trusted-agentic-ai/explore-agentforce-guardrails-and-trust-patterns
- S47 Salesforce, debunking myths (BYOM) — https://www.salesforce.com/blog/debunking-myths-salesforce-einstein-and-agentforce/
- S48 Salesforce Hyperforce EU Operating Zone — https://www.salesforce.com/platform/data-residence-eu-oz/
- S49 Gong Revenue Harness press — https://www.gong.io/press/gong-launches-mission-big-dipper-revenue-harness
- S50 SiliconANGLE, Gong event-driven agents — https://siliconangle.com/2026/09/30/gong-adds-auto-enrichment-and-event-driven-agents-to-its-revenue-intelligence-platform/
- S51 Gong MCP press — https://www.gong.io/press/gong-introduces-model-context-protocol-mcp-support-to-unify-enterprise-ai-agents-from-hubspot-microsoft-salesforce-and-others
- S52 Gong Collective integrations, Dec 2026 — https://www.gong.io/blog/gong-collective-integrations-dec-2026
- S53 Gong Forecast — https://www.gong.io/platform/revenue-forecasting-software
- S54 Gong monthly updates — https://help.gong.io/docs/en/our-monthly-updates
- S55 Attio AI — https://attio.com/product/ai ; https://attio.com/help/reference/attio-ai/ask-attio
- S56 Attio call recording — https://attio.com/help/reference/productivity-collaborating/call-recording
- S57 tl;dv Attio review (Oct 2026) — https://tldv.io/blog/attio-crm/
- S58 Default — https://default.com/product/routing ; https://default.com/post/introducing-default-2-0 ; https://www.default.com/solutions/inbound ; https://www.default.com/changelog
- S59 Warmly — https://www.g2.com/products/warmly-warmly/ ; https://warmly.ai/p/compare-new/warmly-vs-unify ; https://supademo.com/blog/warmly-alternatives (pricing, unverified)
- S60 Qualified Piper — https://www.qualified.com/ai ; https://www.qualified.com/plus/articles/piperx-faq ; https://www.salesforce.com/salesforce-on-salesforce/agentic-presales-qualified-piper/
- S61 ZoomInfo Agent Teams and GTM Studio — https://pipeline.zoominfo.com/sales/zoominfo-agent-teams ; https://pipeline.zoominfo.com/operations/gtm-studio ; https://businesswire.com/news/home/20261001491566/en/
- S62 Amplemarket — https://www.amplemarket.com/llms.txt ; https://platform.softwareone.com/product/duo-voice/PCP-0157-9623 ; https://www.salesgear.io/sales-tools/sales-engagement-platforms/amplemarket
- S63 6sense Breakthrough 2026 and MCP — https://www.destinationcrm.com/Articles/CRM-News/CRM-Across-the-Wire/6sense-Unveils-New-Brand-and-Product-Innovations-at-Breakthrough-2026-177369.aspx ; https://www.businesswire.com/news/home/20260714566309/en/
- S64 Klue — https://klue.com/competitive-intelligence-platform ; https://klue.com/ai
- S65 HockeyStack — https://docs.hockeystack.com/documentation/odin-ai ; https://hockeystack.com/product/attribution
- S66 Microsoft Learn, agents in Dynamics 365 Sales — https://learn.microsoft.com/en-gb/training/modules/sales-get-started/use-agents-sales ; https://learn.microsoft.com/es-es/copilot/release-plan/2025wave1/copilot-sales/engage-prospects-faster-sales-agent-enriched-leads
- S67 Constellation ShortList, AI virtual SDR agents — https://www.constellationr.com/research/constellation-shortlist-ai-powered-virtual-sdr-agents
- S68 Unify AI SDR buyer's guide — https://www.unifygtm.com/explore/best-ai-sdr-software-buyers-guide
- S70 Apollo, AI SDR governance — https://www.apollo.io/insights/how-do-enterprise-teams-govern-and-monitor-ai-sdr-activity ; https://www.apollo.io/insights/what-guardrails-should-i-put-in-place-when-deploying-an-ai-sdr
- S71 Google sender guidelines — https://support.google.com/a/answer/81126 ; Microsoft: https://techcommunity.microsoft.com/blog/exchange/strengthening-email-ecosystem-outlooks-new-requirements-for-high-volume-senders/4399730
- S72 ICO PECR email marketing — https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/electronic-and-telephone-marketing/electronic-mail-marketing/
- S73 EU AI Act Article 50 (Goodwin) — https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force
- S74 FCC AI-voice ruling (secondary) — https://justcall.io/blog/fcc-bans-ai-robocalls.html ; https://www.kixie.com/sales-blog/ai-robocall-rules-2026-outbound-sales/
- S75 AI SDR pricing models (third-party) — https://instantly.ai/blog/ai-sales-agent-pricing-models/ ; https://www.storylane.io/blog/ai-sales-agent-pricing-models ; https://www.rox.com/articles/ai-sales-agent-pricing
- S77 Gartner, agents outnumber sellers — https://www.gartner.com/en/newsroom/press-releases/2025-11-18-gartner-predicts-by-2028-ai-agents-will-outnumber-sellers-by-10x-yet-fewer-than-40-percent-of-sellers-will-report-ai-agents-improved-productivity
- S78 Instantly AI SDR security guide (US hosting) — https://instantly.ai/blog/ai-sdr-security-compliance-guide/
- S80 Open source: https://github.com/Kandid-ai/AgentSDR ; https://github.com/eracle/OpenOutreach ; https://github.com/filip-michalsky/SalesGPT
- S81 Category overviews — https://pipeline.zoominfo.com/sales/ai-gtm-tools ; https://demandbase.com/blog/best-ai-gtm-orchestration-tools/ ; https://www.emarketer.com/content/faq-on-gtm-engineering--automating-b2b-s-revenue-growth-potential-2026 ; https://www.mutinyhq.com/faqs/what-is-the-modern-gtm-tech-stack-in-2026
- S83 Common Room Claude plugin — https://claude.com/marketplace/plugins/common-room
- S84 Clay roadmap (Jul 2026) — https://www.clay.com/blog/build-on-clay-clays-product-roadmap-with-ceo-kareem-amin
- S85 Clay AI GTM platforms guide (Pocus acquisition) — https://www.clay.com/guides/best/ai-gtm-platforms
- S86 Outreach Omni launch — https://www.businesswire.com/news/home/20260427304135/en/Outreach-Launches-Omni-Reimagining-How-Revenue-Teams-Execute-with-AI-Agents
- S87 HubSpot Breeze agents (spring 2025) — https://www.hubspot.com/company-news/spring-2025-spotlight-breeze-agents
