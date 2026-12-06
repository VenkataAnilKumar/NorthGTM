# NorthGTM: competitive landscape

Status: Draft · Updated: 2026-12-06

This document maps the products a NorthGTM buyer is likely to compare it with,
rates them on the axes NorthGTM is built around, and states where NorthGTM wins
and loses today. Facts about other vendors come from their own sites and from
2025–2026 press, with a source for each. Where a fact could not be checked
against a vendor page or a reputable report, it is marked **unverified**.
Vendor claims (customer counts, pipeline, revenue) are the vendor's own figures,
not independent measurements.

Competitive information goes stale quickly. Pricing in this category changed
for at least five of the vendors below during 2026. Recheck before using any
figure in a sales or investor setting.

## What NorthGTM is today

To keep the comparison fair, this is what NorthGTM does on the development
branch, from the [product features and user interface](../05-design/product-features-and-ui.md)
document and the [PRD](../04-specs/prd.md). It is built and tested but not yet
released.

| Capability                  | NorthGTM today                                                                                                                                                                                                                                                                                     |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Research                    | One playbook: a Researcher agent reads a company's public website with a read-only fetch tool and writes a research brief. Search and browser tools for GTM runs are planned.                                                                                                                      |
| Evidence                    | Each claim is tagged Supported (cites a page the tool actually opened during the run) or No source. Cited pages that were never opened are dropped and recorded as unknowns. Unknowns are listed.                                                                                                  |
| Drafting                    | A Writer agent drafts one email using only claims from the brief. Multi-touch sequences and LinkedIn are planned.                                                                                                                                                                                  |
| Checks                      | Claims cited, no banned phrases, merge fields filled, recipient below the seniority reserved for human-written mail (VP by default), and a word limit (90 by default). A draft that fails a check cannot be approved.                                                                              |
| Human approval              | Review queue with approve (with reviewer name) and reject (with reason). Decisions are final. Editing before approval is planned.                                                                                                                                                                  |
| Sending                     | Not built. No code path sends. Sending through a connected mailbox is planned and will require an approved review item.                                                                                                                                                                            |
| Data providers              | None. No contact database, enrichment or email finding. Contact details are typed in by the user.                                                                                                                                                                                                  |
| CRM                         | Not built. CRM and mailbox connectors and CSV or CRM import are planned.                                                                                                                                                                                                                           |
| Deployment and data control | Desktop (Windows, macOS, Linux); GTM works only in the desktop app today, not the web build. Runs, review items and decisions are stored locally in SQLite. Desktop packaging of the GTM libraries is partial.                                                                                     |
| Model choice                | The platform supports cloud providers and local models (Ollama, vLLM, LM Studio, llama.cpp, SGLang). GTM runs use the model set up under Settings → Models: your own API key for a cloud provider, or a local model. Models offered through a NorthGTM account are not yet available for GTM runs. |
| Licence                     | Open source, built only on free and open-source frameworks. The repository ships an Apache 2.0 licence file today; the final NorthGTM licence is an open decision.                                                                                                                                 |

## Competitive set

| Level      | Who                                                                                                                 | Why they matter                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Direct     | AI-native GTM platforms: Rox, Clay, Unify, Common Room, Actively                                                    | Research accounts and draft outreach with agents; evaluated by the same GTM and RevOps buyers. |
| Direct     | AI SDRs: 11x, Artisan, AiSDR, Regie.ai                                                                              | Sell "research, write and send" as one autonomous or semi-autonomous worker.                   |
| Adjacent   | Incumbents adding agents: Apollo, Outreach, Salesloft, HubSpot, Salesforce, Gong                                    | Already own the CRM, data or sequencing seat; agents arrive as a bundle or a usage add-on.     |
| Direct     | Open source: SalesGPT, OpenOutreach, AgentSDR                                                                       | Closest on licence and self-hosting; compete for the same technical, cost-sensitive users.     |
| Substitute | Manual research, spreadsheets, general chat assistants (covered in the [market assessment](./market-assessment.md)) | The most common alternative for small teams.                                                   |

## AI-native GTM platforms

### Rox

- **What it is:** "The Revenue Agent for the Global 2000." Agents for
  prospecting, outbound, deal management, cross-sell and post-call updates.
  [rox.com](https://www.rox.com)
- **Target buyer:** Global 2000 enterprise revenue teams.
  [rox.com](https://www.rox.com)
- **Agent capabilities:** Pipeline generation, lead qualification, meeting
  booking, personalised outbound from account research and relationship
  history, account expansion plans, post-call CRM updates and Slack recaps.
  [rox.com](https://www.rox.com)
- **Data and evidence:** Describes a "warehouse-native" data foundation; agents
  run on the customer's own data warehouse. Customer data is not used to train
  general models. No per-claim citation model found on the site.
  [rox.com](https://www.rox.com),
  [Tech Funding News, Nov 2026](https://techfundingnews.com/sequoia-backed-rox-raises-100m-at-1-3b-valuation-can-ai-agents-unseat-salesforce-in-sales/)
- **Human in the loop:** The site says AI outputs such as message drafts should
  be reviewed by authorised personnel and that "autopilot" features run within
  user-defined parameters. No formal approval workflow is described.
  [rox.com](https://www.rox.com)
- **Deployment:** Cloud service with a Mac app and browser extension;
  integrates with Salesforce, HubSpot, Gmail, Outlook and Slack. No self-hosted
  option found. [rox.com](https://www.rox.com)
- **Pricing:** Not published; contact sales. The company reportedly cut its
  outbound prospecting pricing by 50%.
  [Tech Funding News](https://techfundingnews.com/sequoia-backed-rox-raises-100m-at-1-3b-valuation-can-ai-agents-unseat-salesforce-in-sales/)
- **Momentum:** $100M Series B at a $1.3B valuation, co-led by General
  Catalyst and March Capital (November 2026). An earlier 2026 round valued it at
  about $1.2B. [Tech Funding News](https://techfundingnews.com/sequoia-backed-rox-raises-100m-at-1-3b-valuation-can-ai-agents-unseat-salesforce-in-sales/),
  [TechCrunch, Mar 2026](https://techcrunch.com/2026/03/12/sales-automation-startup-rox-ai-hits-1-2b-valuation-sources-say/)

### Clay

- **What it is:** GTM data and workflow platform: "Build systems to grow
  revenue." [clay.com](https://www.clay.com)
- **Target buyer:** GTM engineers, RevOps and growth teams from startups to
  enterprise (all plans include unlimited seats).
  [clay.com/pricing](https://www.clay.com/pricing)
- **Agent capabilities:** Claygent, an AI research agent used inside enrichment
  tables; agentic workflows; an email sequencer; CRM enrichment.
  [clay.com](https://www.clay.com)
- **Data and evidence:** One contract for a marketplace of data and AI vendors.
  The homepage says over 200 vendors while its structured data says 150+, so the
  exact count is inconsistent. No per-claim citation model found.
  [clay.com](https://www.clay.com)
- **Human in the loop:** An image on the homepage shows a Slack message from a
  Clay agent with buttons to approve and send or edit a draft. How this works
  is not documented on that page. [clay.com](https://www.clay.com)
- **Deployment:** Cloud only. No self-hosted option found.
- **Pricing:** Changed on 11 March 2026 to two meters: Data Credits and
  Actions. Free plan (100 Data Credits, 500 Actions a month), Launch, Growth
  and Enterprise. The pricing page shows two different sets of prices (Launch
  $167 or "from" $185 a month; Growth $446 or "from" $495), so exact list
  prices are **unverified**. CRM sync starts at Growth.
  [clay.com/pricing](https://www.clay.com/pricing),
  [Clay blog: new pricing](https://www.clay.com/blog/introducing-clays-new-pricing)

### Unify

- **What it is:** "The system of action for growing revenue"; run outbound
  from a single chat. [unifygtm.com/pricing](https://www.unifygtm.com/pricing)
- **Target buyer:** B2B sales and growth teams running signal-based outbound.
- **Agent capabilities:** Agents and agentic chat, signals and intent, plays,
  AI email copywriting, multi-channel sequencing, dialer.
  [unifygtm.com/pricing](https://www.unifygtm.com/pricing)
- **Data and evidence:** Claims 1.1B+ people and 65M+ companies from 40+ data
  sources, and shows which provider powered a result. No per-claim citation
  model in drafts found. [unifygtm.com/pricing](https://www.unifygtm.com/pricing)
- **Human in the loop:** Not described on the pricing page; **unverified**.
- **Deployment:** Cloud only, with managed Gmail and Outlook mailboxes
  ($25 per mailbox a month) and warm-up.
- **Pricing:** Free (up to 3 seats); Base $20 per seat a month; Pro $60 per
  seat a month with read-only HubSpot and Salesforce sync; Business custom with
  read-write CRM sync. [unifygtm.com/pricing](https://www.unifygtm.com/pricing)
- **Momentum:** $40M Series B led by Battery Ventures (July 2025). No 2026
  round found. [Business Wire](https://www.businesswire.com/news/home/20250714813159/en/Unify-Raises-$40-Million-Series-B-to-Transform-Go-To-Market-with-AI)

### Common Room

- **What it is:** Buyer intelligence platform with RoomieAI agents that research
  accounts and draft outreach. Zoom announced an agreement to acquire it on
  2 July 2026; whether the deal has closed is **unverified** (sources
  disagree). [Zoom investor release](https://investors.zoom.us/news-releases/news-release-details/zoom-acquire-common-room-bringing-buyer-intelligence-its-ai),
  [The Next Web](https://thenextweb.com/news/zoom-acquires-common-room-ai-sales)
- **Target buyer:** Mid-market and enterprise GTM teams; named customers
  include Atlassian, Okta and Snowflake.
  [Zoom investor release](https://investors.zoom.us/news-releases/news-release-details/zoom-acquire-common-room-bringing-buyer-intelligence-its-ai)
- **Agent capabilities:** RoomieAI research, signal hunting, messages and
  activation; DataAgent for data quality; an MCP server on all plans.
  [commonroom.io/pricing](https://www.commonroom.io/pricing/)
- **Data and evidence:** Person-level buyer profiles built from CRM records,
  product usage and engagement signals. No per-claim citation model found.
- **Human in the loop:** Not described on the pricing page. RoomieAI Spark
  delivers research and draft intros to reps in Slack or email, which implies a
  rep sends. [Common Room blog](https://www.commonroom.io/blog/roomieai-spark-zero-prep-prospecting/)
- **Deployment:** Cloud only; connects to CRM, sales engagement tools and
  Slack.
- **Pricing:** Essential $2,500 a month billed annually (5 seats, 5k RoomieAI
  research credits); Advanced and Enterprise custom.
  [commonroom.io/pricing](https://www.commonroom.io/pricing/)

### Actively

- **What it is:** Persistent AI agents per revenue account that keep context,
  read signals, recommend next steps and carry out research and prospecting.
  [ContentGrip](https://www.contentgrip.com/actively-series-b/)
- **Target buyer:** Enterprise revenue organisations (Samsara is a cited
  customer). [ContentGrip](https://www.contentgrip.com/actively-series-b/)
- **Agent capabilities:** Account prioritisation using custom reasoning models
  combined with OpenAI and Anthropic models.
  [TechCrunch, Apr 2025](https://techcrunch.com/2025/04/02/actively-ai-raises-22-5m-to-offer-sales-superintelligence-says-ai-sdrs-failed)
- **Positioning note:** Its co-founder said first-generation AI SDRs "failed"
  by optimising for volume. [TechCrunch](https://techcrunch.com/2025/04/02/actively-ai-raises-22-5m-to-offer-sales-superintelligence-says-ai-sdrs-failed)
- **Data and evidence, human in the loop:** Not described in the sources
  found; **unverified**.
- **Deployment:** Cloud; no self-hosted option found.
- **Pricing:** Not published.
- **Momentum:** $45M Series B co-led by TCV and First Harmonic (announced late
  April 2026); total funding about $68M. A $250M valuation is reported by some
  outlets but not by others, so it is **unverified**.
  [Business Wire](https://www.businesswire.com/news/home/20260428810008/en/),
  [FinTech Global](https://fintech.global/2026/04/29/tcv-and-first-harmonic-back-activelys-45m-funding-round/)

## AI SDRs

### 11x

- **What it is:** AI "digital workers": Alice for outbound prospecting across
  email and social, Julian for inbound voice and chat qualification.
  [11x.ai](https://www.11x.ai)
- **Target buyer:** Sales, RevOps and GTM teams replacing or supplementing SDR
  headcount.
- **Agent capabilities:** Researches companies, pulls CRM and call history,
  follows up "until it connects", handles objections, books meetings.
  [11x.ai](https://www.11x.ai)
- **Data and evidence:** Company and lead database, live web search and website
  visitor tracking. No per-claim citation model found.
- **Human in the loop:** No message approval step described; guardrails limit
  what the agent can say, and calls are monitored and flagged.
  [11x.ai](https://www.11x.ai)
- **Deployment:** Cloud; Salesforce, HubSpot, Gmail, Outlook and Slack
  integrations.
- **Pricing:** Not published. Third-party figures range from about $3,750 to
  $5,000 a month; **unverified**.
- **Trust signal:** In March 2025 TechCrunch reported that 11x listed customers
  it did not have; 11x disputed parts of the report.
  [TechCrunch](https://techcrunch.com/2025/03/24/a16z-and-benchmark-backed-11x-has-been-claiming-customers-it-doesnt-have)

### Artisan

- **What it is:** Ava, an autonomous AI BDR that runs outbound from lead
  research to booked meetings. Ava 2.0 launched on 26 May 2026 and is described
  as self-serve and built for enterprise.
  [Artisan blog](https://www.artisan.co/blog/artisan-launches-ava-2-0-the-first-autonomous-ai-bdr-now-self-serve)
- **Target buyer:** Enterprise and mid-market outbound teams.
- **Data and evidence:** Lead research is mentioned without detail; data
  sources and citation approach **unverified**.
- **Human in the loop:** "Approval gates wherever you want them."
  [Artisan blog](https://www.artisan.co/blog/artisan-launches-ava-2-0-the-first-autonomous-ai-bdr-now-self-serve)
- **Deployment:** Cloud.
- **Pricing:** Not published on the vendor site; third-party estimates vary
  and are **unverified**.
- **Momentum:** $25M Series A (April 2025). Known for "Stop hiring humans"
  advertising.
  [TechCrunch](https://techcrunch.com/2025/04/09/artisan-the-stop-hiring-humans-ai-agent-startup-raises-25m-and-is-still-hiring-humans)

### AiSDR

- **What it is:** AI SDR that researches, lists, writes and sends across email
  and LinkedIn, with a unified inbox and AI reply classification.
  [aisdr.com/pricing](https://aisdr.com/pricing)
- **Target buyer:** SMB and mid-market sales teams; a Teams plan for 1,000+
  contacts a month.
- **Data and evidence:** Claims 2B+ profiles, a 300M+ lead database and
  waterfall enrichment across 20 providers. No per-claim citation model found.
  [aisdr.com/pricing](https://aisdr.com/pricing)
- **Human in the loop:** The managed per-campaign service says "You review and
  approve before anything sends." A "co-pilot mode" for replies is mentioned
  but not defined. [aisdr.com/pricing](https://aisdr.com/pricing)
- **Deployment:** Cloud; two-way HubSpot sync, Salesforce, Gmail, Outlook.
  Warm-up and lookalike domains are included.
- **Pricing:** Pay as you go at $1.50 per person prospected, charged daily;
  Teams plan quoted by volume; managed services from $149 per campaign.
  Tiered plans ($250 to $2,500 a month) appear in older 2026 sources.
  [aisdr.com/pricing](https://aisdr.com/pricing)

### Regie.ai

- **What it is:** RegieGO, a credit-metered prospecting workspace: build lists
  from an ICP description, enrich and verify contacts, surface "why now"
  signals, draft messages, send from the user's own Gmail or Outlook, and a
  parallel dialer. Includes a built-in CRM.
  [regie.ai/pricing](https://www.regie.ai/pricing)
- **Target buyer:** Individual reps and small teams (self-serve) through
  enterprise.
- **Data and evidence:** Contact data and dated signals; no per-claim citation
  model found.
- **Human in the loop:** Not described on the pricing page; **unverified**.
- **Deployment:** Cloud; syncs with HubSpot or Salesforce.
- **Pricing:** Free (1,000 one-time credits); Pro $49 a month ($41 billed
  annually); Team $150 per seat a month ($125 annually, two-seat minimum);
  Enterprise custom. Earlier AI agent seat plans have been removed.
  [regie.ai/pricing](https://www.regie.ai/pricing)

## Incumbents adding agents

### Apollo

- **What it is:** All-in-one GTM platform: contact data, sequencing, dialer and
  CRM integrations, now with an AI Assistant for agentic workflows.
  [Apollo newsroom, Mar 2026](https://www.apollo.io/newsroom/announcements/apollo-launches-ai-assistant-powering-end-to-end-agentic-workflows-in-the-first-ai-native-all-in-one-gtm-platform)
- **Target buyer:** Founders and SMB through mid-market sales teams.
- **Agent capabilities:** The AI Assistant (out of beta 4 March 2026; about
  20,000 weekly active users at launch) researches companies, builds sequences
  and writes outreach.
- **Data and evidence:** Apollo states 240M contacts and 30M companies. No
  per-claim citation model found.
- **Human in the loop:** Apollo says the Assistant "supports a human-in-the-loop
  approach"; no explicit approval step described.
- **Deployment:** Cloud; integrates with Salesforce, HubSpot, Outreach and
  Salesloft. [apollo.io/pricing](https://www.apollo.io/pricing)
- **Pricing:** Free, Basic, Professional and Custom plans. The vendor page does
  not show prices; third parties report $49, $79 and $119 per user a month
  billed annually (**unverified** against the vendor). The AI Assistant is free
  as an introductory offer on paid plans.
  [eesel.ai](https://www.eesel.ai/blog/apollo-pricing)

### Outreach

- **What it is:** Sales engagement platform. Spring 2026 release added Omni, a
  conversational layer in Slack and mobile, and Agent Studio, a visual canvas
  for RevOps to build and schedule agents.
  [ContentGrip, Apr 2026](https://www.contentgrip.com/outreach-omni-ai-agents/)
- **Target buyer:** Mid-market and enterprise sales organisations.
- **Agent capabilities:** Personalisation agent grounded in company-approved
  content, deal risk checks, coaching.
- **Data and evidence:** Grounds AI output in a curated "Knowledge" store of
  approved content; no per-claim citation to external sources found.
- **Human in the loop:** Deal field updates can be sent to Slack for approval
  before they are made. [ContentGrip](https://www.contentgrip.com/outreach-omni-ai-agents/)
- **Deployment:** Cloud.
- **Pricing:** Not published; **unverified**.

### Salesloft (merged with Clari)

- **What it is:** Sales engagement platform, merged with Clari in December 2025.
  [Salesloft newsroom](https://salesloft.com/company/newsroom/clari-salesloft-merger)
- **Target buyer:** Mid-market and enterprise sales teams.
- **Agent capabilities:** Account Research, Person Research, Buyer
  Identification (with ZoomInfo), Rhythm Prioritizer, AI email steps in
  Cadences, deal summaries and coaching agents.
  [salesloft.com/platform/ai-agents](https://salesloft.com/platform/ai-agents)
- **Data and evidence:** Research summaries feed generated emails; no
  per-claim citation model found.
- **Human in the loop:** No approval language on the agents page; reps work
  from Cadences and Rhythm tasks.
- **Deployment:** Cloud.
- **Pricing:** Not published; **unverified**.

### HubSpot (Breeze Prospecting Agent)

- **What it is:** An agent in HubSpot's CRM that researches and qualifies
  prospects and drafts personalised email.
- **Target buyer:** SMB and mid-market HubSpot customers on Pro and Enterprise.
  [HubSpot news, Apr 2026](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete)
- **Human in the loop:** Per selling profile, choose "Review before sending"
  (each message approved; the sender is notified) or "Send automatically".
  [HubSpot Knowledge Base](https://knowledge.hubspot.com/prospecting/use-the-prospecting-agent)
- **Data and evidence:** Uses HubSpot CRM data and configured sources; no
  per-claim citation model found.
- **Deployment:** Cloud, inside HubSpot.
- **Pricing:** Outcome-based from 14 April 2026: 100 HubSpot Credits ($1.00)
  per lead recommended for outreach; 28-day trial.
  [HubSpot news](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete).
  Spend caps were added in October 2026.
  [CMSWire](https://www.cmswire.com/digital-experience/hubspot-rolls-out-ai-spend-caps-flexible-billing/)

### Salesforce (Agentforce SDR)

- **What it is:** An agent that engages inbound leads, answers questions,
  handles objections and books meetings on its own.
  [Salesforce: AI SDR](https://www.salesforce.com/sales/ai-sales-agent/ai-sdr/)
- **Target buyer:** Salesforce customers, mostly enterprise; Data Cloud is a
  listed prerequisite in the implementation guide.
  [Implementation guide](https://www.salesforce.com/en-us/wp-content/uploads/sites/4/documents/guides/Agentforce-for-Sales-Development-Implementation-Guide.pdf)
- **Human in the loop:** Sellers choose which leads go to the agent and set
  channel and frequency limits; dashboards let them inspect conversations and
  intervene. Messages are not approved one by one.
- **Data and evidence:** Grounded in CRM and Data Cloud records; no per-claim
  citation to external sources found.
- **Deployment:** Cloud, inside Salesforce.
- **Pricing:** Flex Credits at $500 per 100,000 credits (about $0.10 per
  standard action), or per-user add-ons such as $150 per user a month for
  Sales. [Agentforce pricing](https://www.salesforce.com/agentforce/pricing/)

### Gong

- **What it is:** Revenue intelligence platform built on recorded customer
  conversations. Gong Agents launched in April 2025; Custom Agents and the
  "Revenue Harness" execution layer launched on 24 June 2026.
  [Gong press](https://www.gong.io/press/gong-launches-mission-big-dipper-revenue-harness)
- **Target buyer:** Mid-market and enterprise sales, RevOps and enablement.
- **Agent capabilities:** RevOps and managers describe a workflow in plain
  language to build an agent; event-triggered agents and auto-enrichment were
  added in September 2026.
  [SiliconANGLE](https://siliconangle.com/2026/09/30/gong-adds-auto-enrichment-and-event-driven-agents-to-its-revenue-intelligence-platform/)
- **Data and evidence:** Gong Revenue Graph built from customer conversations.
  Audit trail on agent actions.
- **Human in the loop:** "Configurable human oversight", scoped data access and
  inherited permissions.
- **Deployment:** Cloud; MCP server for Microsoft 365 Copilot.
- **Pricing:** Not published. Manually triggered Custom Agents are included
  with a Gong Foundation user; automatically triggered agents use Gong Credits
  (per SiliconANGLE; **unverified** against a Gong pricing page).

## Open source alternatives

| Project                                                 | Licence    | What it does                                                                                                                                                     | Human approval                                                                                       | Models                                                |
| ------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| [SalesGPT](https://github.com/filip-michalsky/SalesGPT) | MIT        | Context-aware sales conversation agent across voice, email and text; about 2.8k GitHub stars. Recent maintenance activity is **unverified**.                     | Not described.                                                                                       | Any model through LiteLLM.                            |
| [OpenOutreach](https://github.com/eracle/OpenOutreach)  | Apache 2.0 | CLI that finds people matching a product description, has an LLM qualify them, and emails them from the user's own mailbox. Discovery uses BetterContact (paid). | No per-message approval in the CLI run; daily caps and sending windows. A paid hosted option exists. | OpenAI, Anthropic, or any OpenAI-compatible endpoint. |
| [AgentSDR](https://github.com/Kandid-ai/AgentSDR)       | MIT        | Self-hosted Next.js and PostgreSQL app: enrichment, email (Google Workspace only), LinkedIn and WhatsApp outreach, AI reply drafting.                            | Drafts wait in an "Action required" queue; auto-send is off by default.                              | Any model on OpenRouter.                              |

Sources: the linked repositories and
[OpenOutreach README](https://raw.githubusercontent.com/eracle/OpenOutreach/main/README.md).
None of these projects was found to record which sources support each claim
in a draft. Whether they run against a local model server was not tested.

## Comparison on NorthGTM's axes

Rating scale: **Strong** (core, documented capability), **Partial** (exists
with stated limits), **Weak** (thin or unclear), **Absent** (not offered),
**Unverified** (could not confirm). For vendors, Absent means no such
option was found in the sources. Ratings come from the profiles above, not
from hands-on testing; treat them as a starting point for discovery.

| Axis                         | NorthGTM today                  | Rox        | Clay    | Unify      | Common Room | 11x        | Artisan    | AiSDR      | Apollo     | HubSpot    | Salesforce | Gong       | Open source (best case) |
| ---------------------------- | ------------------------------- | ---------- | ------- | ---------- | ----------- | ---------- | ---------- | ---------- | ---------- | ---------- | ---------- | ---------- | ----------------------- |
| Evidence and citations       | Strong (per claim, opened only) | Unverified | Weak    | Weak       | Unverified  | Unverified | Unverified | Unverified | Unverified | Unverified | Weak       | Partial    | Absent                  |
| Human approval before send   | Strong (enforced, no send yet)  | Partial    | Partial | Unverified | Partial     | Weak       | Partial    | Partial    | Partial    | Strong     | Weak       | Partial    | Partial (AgentSDR)      |
| Local-first and data control | Strong                          | Weak       | Absent  | Absent     | Absent      | Absent     | Absent     | Absent     | Absent     | Absent     | Absent     | Absent     | Strong                  |
| Model choice                 | Strong (own key or local)       | Absent     | Partial | Absent     | Unverified  | Absent     | Absent     | Absent     | Absent     | Absent     | Partial    | Unverified | Strong                  |
| Open source                  | Strong (licence to be decided)  | Absent     | Absent  | Absent     | Absent      | Absent     | Absent     | Absent     | Absent     | Absent     | Absent     | Absent     | Strong                  |
| Data provider breadth        | Absent                          | Partial    | Strong  | Strong     | Strong      | Partial    | Unverified | Strong     | Strong     | Partial    | Partial    | Partial    | Weak                    |
| Sending and sequencing       | Absent                          | Partial    | Partial | Strong     | Partial     | Strong     | Strong     | Strong     | Strong     | Strong     | Strong     | Unverified | Partial                 |
| CRM integration              | Absent                          | Strong     | Partial | Partial    | Strong      | Strong     | Unverified | Strong     | Strong     | Strong     | Strong     | Strong     | Weak                    |

Notes on the ratings:

- **Evidence and citations:** "Weak" means the vendor shows data provenance
  (which provider supplied a field) but not which source supports each claim in
  a draft. Gong is "Partial" because agent actions have an audit trail. No
  vendor was found to block approval of a draft that contains an uncited
  claim; this is the axis most worth testing hands-on.
- **Human approval:** "Strong" means approval is a documented per-message
  option. NorthGTM enforces it in code, but because it cannot send, the claim is
  about what it will allow, not a tested send path.
- **Model choice:** Clay lets users choose among AI models priced in Data
  Credits; Salesforce is "Partial" through its model options in Agentforce
  (**unverified** for the SDR agent). NorthGTM's platform supports cloud and
  local models, but GTM runs do not yet accept cloud or subscription models.
- **Local-first:** Rox's Mac app and browser extension are clients of a cloud
  service, not local storage.

## Where NorthGTM wins and loses

### Where it can win

- **Traceable claims.** Each claim in a brief links to a page the agent
  actually opened, or is marked as having no source; uncited claims block
  approval. None of the profiled vendors documents this. It matters most where
  a wrong fact in outreach is costly: enterprise accounts, regulated buyers,
  brand-sensitive teams.
- **Enforced human approval.** No code path sends without an approved review
  item, and checks (seniority, banned phrases, merge fields, length) run before
  a person sees the draft. HubSpot offers per-message review as an option;
  most AI SDRs default to autonomy.
- **Data stays on the user's machine.** Runs, drafts, decisions and keys are
  stored locally. No profiled commercial vendor offers this.
- **Open source and no per-action meter.** No credits; final licence terms are an open decision. Incumbents
  moved to usage pricing in 2026 (HubSpot $1 per lead, Agentforce per action,
  Clay Data Credits and Actions), which makes AI cost harder to predict.

### Where it loses today

- **No data.** No contact database, enrichment, email finding or signals. Every
  competitor except the open source tools ships data or a data marketplace.
  A user must already know the account and contact.
- **No sending.** A user must copy an approved draft into another tool. Every
  AI SDR and every sales engagement suite sends, sequences and manages
  deliverability.
- **No CRM.** No import, sync or write-back. Incumbents own the CRM; AI-native
  platforms all integrate with Salesforce and HubSpot.
- **Shallow research.** One playbook reads a company's public website. No
  search, browser research for GTM runs, people research or buying signals yet.
- **One channel, one draft.** No sequences, LinkedIn or follow-ups.
- **Model limits.** GTM runs need a locally configured model today; local model
  quality for research and writing is not yet measured against cloud models.
- **Not released.** Built on the development branch, with desktop packaging of
  the GTM libraries still partial. No customers, case studies or security
  certifications, which enterprise buyers of Rox, Gong or Salesforce expect.
- **Distribution.** Incumbents bundle agents into seats customers already pay
  for (Apollo's AI Assistant is free on paid plans as an introductory offer).

## Positioning to validate

These are hypotheses for discovery, not claims to publish.

1. **Evidence as the wedge.** GTM leaders who were burned by AI SDR output (or
   who fear a wrong fact in front of a large account) will choose a tool that
   shows the source for every claim over one that sends more. _Test:_ show a
   cited brief and an uncited one from a competitor; ask which they would let a
   junior rep send.
2. **"Research and draft, not send" is a complete job for some teams.** Founders
   and AEs who already have a sending tool want the research and first draft
   done well and will paste the result. _Test:_ count how many discovery users
   would use NorthGTM weekly with no sending and no CRM.
3. **Local-first is a buying criterion, not a nice-to-have, for a defined
   segment.** Security-reviewed or regulated sellers cannot put prospect data
   or strategy into a third-party AI SaaS. _Test:_ find five companies whose
   security review blocked a cloud AI SDR.
4. **Open source plus own model is cheaper than credits at moderate volume.**
   _Test:_ compare cost per approved draft against HubSpot ($1 per lead),
   AiSDR ($1.50 per person) and Clay credits for 200 accounts a month,
   including the user's model cost.
5. **NorthGTM complements rather than replaces data and sending tools.**
   _Test:_ ask which tools users would connect first (CRM, mailbox, Apollo or
   Clay export) and whether CSV import is enough to start.

## What to monitor

- Whether any vendor adds per-claim citations or blocks approval on uncited
  claims (the main differentiation risk).
- Usage-based pricing changes and spend caps (HubSpot, Salesforce, Clay,
  AiSDR, Regie.ai all changed in 2026).
- Self-hosted or on-premises offers from Rox, Gong or Salesforce for regulated
  customers.
- Open source projects adding evidence tracking or review queues.
- Consolidation: Zoom and Common Room, Clari and Salesloft, Apollo and Pocus
  (the Pocus acquisition is reported in March 2026 but **unverified** against an
  Apollo release).
