# Competitive landscape

Status: Draft · Updated: 2026-12-06

Products a NorthGTM buyer is likely to compare it with, grouped by category.
Vendor claims (database sizes, customer counts) are the vendors' own figures.
Positioning and audience are in the
[product overview](../02-product/product-overview.md); the capability-by-
capability view is in the [feature map](../02-product/feature-map.md).

## Comparison

"Not documented" means the sources linked below don't describe it. NorthGTM
values are from the code on the development branch.

| Product                     | Category      | Cites sources                | Blocks uncited drafts | Approval before send     | Sends           | Contact data         | CRM sync       | Runs locally |
| --------------------------- | ------------- | ---------------------------- | --------------------- | ------------------------ | --------------- | -------------------- | -------------- | ------------ |
| NorthGTM                    | GTM agent     | Yes, per claim, opened pages | Yes                   | Required                 | No              | No                   | No             | Yes          |
| Clay                        | Data platform | Not documented               | Not documented        | Not documented           | Yes             | Yes                  | Yes            | No           |
| Unify                       | Data platform | Provider per result          | Not documented        | Not documented           | Yes             | Yes                  | Yes            | No           |
| Common Room                 | Data platform | Not documented               | Not documented        | Not documented           | Via other tools | Yes                  | Yes            | No           |
| Rox                         | Revenue agent | Not documented               | Not documented        | Advised, not enforced    | Yes             | Customer's warehouse | Yes            | No           |
| 11x                         | AI SDR        | Not documented               | Not documented        | Option                   | Yes             | Yes                  | Yes            | No           |
| Artisan                     | AI SDR        | Not documented               | Not documented        | Option                   | Yes             | Not documented       | Not documented | No           |
| AiSDR                       | AI SDR        | Not documented               | Not documented        | Managed service only     | Yes             | Yes                  | Yes            | No           |
| Regie.ai                    | AI SDR        | Not documented               | Not documented        | Not documented           | Yes             | Yes                  | Yes            | No           |
| Apollo                      | Incumbent     | Not documented               | Not documented        | Not documented           | Yes             | Yes                  | Yes            | No           |
| HubSpot Prospecting Agent   | Incumbent     | Not documented               | Not documented        | Option                   | Yes             | CRM data             | Native         | No           |
| Salesforce Agentforce SDR   | Incumbent     | Not documented               | Not documented        | No (lead-level controls) | Yes             | CRM data             | Native         | No           |
| Outreach                    | Incumbent     | Yes, per field               | Not documented        | Not documented           | Yes             | Not documented       | Yes            | No           |
| ChatGPT, Perplexity, Claude | Research chat | Yes, per report              | No drafts checked     | No                       | No              | No                   | No             | No           |
| AgentSDR, OpenOutreach      | Open source   | Not documented               | Not documented        | AgentSDR: default on     | Yes             | Via provider         | AgentSDR       | Self-hosted  |

## Data and workflow platforms

### Clay

Last checked: 2026-12

- **What it is:** GTM data and workflow platform. Claygent, an AI research
  agent, fills table columns from the web; a marketplace of 150+ data
  partners supplies enrichment; Clay also sequences email.
  [clay.com](https://www.clay.com)
- **Who buys it:** GTM engineers, RevOps and growth teams.
- **Pricing:** Two meters since March 2026, Actions and Data Credits. Launch
  $185 a month ($167 billed annually) with 15,000 Actions; Growth $495 a month
  ($446 annually) with 40,000 Actions and 6,000 Data Credits; CRM sync starts
  at Growth. [clay.com/pricing](https://www.clay.com/pricing),
  [Clay blog](https://www.clay.com/blog/introducing-clays-new-pricing)
- **Evidence and approval:** Neither is documented on the pages above.
- **NorthGTM wins** on enforced citations and no per-action meter. **Loses** on
  data breadth, list building and sending.

### Unify

Last checked: 2026-12

- **What it is:** Signal-based outbound run from one chat: agents, signals,
  plays, AI copy, sequences, dialer. Claims 1.1B+ people and 65M+ companies
  from 40+ sources, and shows which provider powered a result.
  [unifygtm.com/pricing](https://www.unifygtm.com/pricing)
- **Who buys it:** B2B sales and growth teams running outbound.
- **Pricing:** Free (up to 3 seats); Base $20 per seat a month (800 credits);
  Pro $60 per seat a month (2,400 credits, read-only HubSpot and Salesforce
  sync); Business custom with read-write sync. Managed mailboxes $25 each a
  month. [unifygtm.com/pricing](https://www.unifygtm.com/pricing)
- **Evidence and approval:** Provenance per data field, not per claim in a
  draft. Approval is not described on the pricing page.
- **NorthGTM wins** on claim-level evidence and local data. **Loses** on data,
  signals, sequencing and deliverability.

### Common Room

Last checked: 2026-12

- **What it is:** Buyer-intelligence platform. RoomieAI agents research
  accounts and draft outreach; an MCP server exposes its data to outside
  agents. Zoom agreed to acquire it in July 2026.
  [commonroom.io/pricing](https://www.commonroom.io/pricing/),
  [Zoom](https://investors.zoom.us/news-releases/news-release-details/zoom-acquire-common-room-bringing-buyer-intelligence-its-ai)
- **Who buys it:** Mid-market and enterprise GTM teams.
- **Pricing:** Essential includes 5,000 RoomieAI research credits and 2,500
  Prospector credits; Advanced and Enterprise are custom.
  [commonroom.io/pricing](https://www.commonroom.io/pricing/)
- **Evidence and approval:** RoomieAI Spark delivers research and draft intros
  to reps in Slack or email, so a rep sends.
  [Common Room blog](https://www.commonroom.io/blog/roomieai-spark-zero-prep-prospecting/)
- **NorthGTM wins** on enforced citations and price for a small team.
  **Loses** on signals, person-level data and an MCP server.

### Rox

Last checked: 2026-12

- **What it is:** Revenue agents for prospecting, outbound, deal management
  and expansion, running on the customer's own data warehouse.
  [rox.com](https://www.rox.com)
- **Who buys it:** Global 2000 revenue teams. Raised $100M at a $1.3B
  valuation in November 2026.
  [Tech Funding News](https://techfundingnews.com/sequoia-backed-rox-raises-100m-at-1-3b-valuation-can-ai-agents-unseat-salesforce-in-sales/)
- **Pricing:** Not published.
- **Evidence and approval:** The site says drafts should be reviewed by
  authorised staff and autopilot runs within user-set limits; no approval
  workflow is described. [rox.com](https://www.rox.com)
- **NorthGTM wins** with small teams that can't buy enterprise software.
  **Loses** on CRM, warehouse data and enterprise readiness.

## AI SDRs

### 11x

Last checked: 2026-12

- **What it is:** AI "digital workers": Alice for outbound email and social,
  Julian for inbound voice and chat. Researches, follows up, handles
  objections, books meetings. [docs.11x.ai](https://docs.11x.ai/platform/overview)
- **Who buys it:** Teams replacing or adding to SDR headcount.
- **Pricing:** Not published; sold through a demo.
- **Evidence and approval:** Reviewers describe per-message review or
  autopilot, chosen per segment.
  [LeadHaste review](https://leadhaste.com/blog/11x-ai-review)
- **NorthGTM wins** where a wrong fact is costly. **Loses** on volume,
  channels and reply handling.

### Artisan

Last checked: 2026-12

- **What it is:** Ava, an autonomous AI BDR from lead research to booked
  meetings. Ava 2.0 launched in May 2026 with approval gates at every stage
  and escalation rules.
  [Artisan blog](https://www.artisan.co/blog/artisan-launches-ava-2-0-the-first-autonomous-ai-bdr-now-self-serve)
- **Who buys it:** Mid-market and enterprise outbound teams.
- **Pricing:** Custom quote through a demo as of July 2026.
  [UsagePricing](https://usagepricing.com/blueprint/activity/artisan-2026-07-14-pricing-sales-gated)
- **Evidence and approval:** Approval is optional; citations are not
  documented.
- **NorthGTM wins** on evidence and local data. **Loses** on autonomy,
  sending and data.

### AiSDR

Last checked: 2026-12

- **What it is:** AI SDR that researches, builds lists, writes and sends over
  email and LinkedIn, with a unified inbox and reply classification.
  [aisdr.com/pricing](https://aisdr.com/pricing)
- **Who buys it:** SMB and mid-market sales teams.
- **Pricing:** $1.50 per person prospected, charged daily; volume-priced Teams
  plan for 1,000+ contacts a month; managed campaigns as a service.
  [aisdr.com/pricing](https://aisdr.com/pricing)
- **Evidence and approval:** The managed service says "You review and approve
  before anything sends." [aisdr.com/pricing](https://aisdr.com/pricing)
- **NorthGTM wins** on per-claim evidence and no per-prospect fee. **Loses**
  on data, channels and sending.

### Regie.ai

Last checked: 2026-12

- **What it is:** RegieGO, a credit-metered prospecting workspace: lists from
  an ICP description, enrichment, "why now" signals, drafts, sending from the
  user's Gmail or Outlook, a dialer and a built-in CRM.
  [regie.ai/pricing](https://www.regie.ai/pricing)
- **Who buys it:** Individual reps through enterprise teams.
- **Pricing:** Free (1,000 one-time credits); Pro $49 a month ($41 annually,
  5,000 credits); Team $150 per seat a month ($125 annually, 2-seat minimum);
  Enterprise custom. [regie.ai/pricing](https://www.regie.ai/pricing)
- **Evidence and approval:** Not described on the pricing page.
- **NorthGTM wins** on evidence and local data. **Loses** on data, sending and
  price for a single rep.

## Incumbents adding agents

### Apollo

Last checked: 2026-12

- **What it is:** Contact data, sequencing, dialer and CRM sync, with an AI
  Assistant (out of beta March 2026) that researches companies, builds
  sequences and writes outreach. Claims 240M contacts.
  [Apollo newsroom](https://www.apollo.io/newsroom/announcements/apollo-launches-ai-assistant-powering-end-to-end-agentic-workflows-in-the-first-ai-native-all-in-one-gtm-platform)
- **Who buys it:** Founders and SMB to mid-market sales teams, the same first
  segment as NorthGTM.
- **Pricing:** Free, Basic, Professional and Organization plans. The AI
  Assistant is free on paid plans as an introductory offer.
  [apollo.io/pricing](https://www.apollo.io/pricing)
- **Evidence and approval:** Apollo says the Assistant "supports a
  human-in-the-loop approach"; no approval step is described.
- **NorthGTM wins** on evidence. **Loses** on everything else a founder needs
  in one tool, often already paid for.

### HubSpot Prospecting Agent

Last checked: 2026-12

- **What it is:** An agent in HubSpot that researches prospects and drafts
  personalised email. Starter, Professional and Enterprise.
  [HubSpot KB](https://knowledge.hubspot.com/prospecting/use-the-prospecting-agent)
- **Who buys it:** SMB and mid-market HubSpot customers.
- **Pricing:** $1 (100 HubSpot Credits) per lead recommended for outreach,
  from 14 April 2026.
  [HubSpot news](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete)
- **Evidence and approval:** Per selling profile, choose review before sending
  or send automatically. [HubSpot KB](https://knowledge.hubspot.com/prospecting/use-the-prospecting-agent)
- **NorthGTM wins** on enforced approval and citations. **Loses** to the CRM
  the buyer already has.

### Salesforce Agentforce SDR

Last checked: 2026-12

- **What it is:** An agent that engages inbound leads, answers questions,
  handles objections and books meetings.
  [Salesforce](https://www.salesforce.com/sales/ai-sales-agent/ai-sdr/)
- **Who buys it:** Salesforce enterprise customers.
- **Pricing:** Flex Credits at $500 per 100,000; a standard action uses 20
  credits ($0.10). [Agentforce pricing](https://www.salesforce.com/agentforce/pricing/),
  [Salesforce news](https://www.salesforce.com/news/press-releases/2025/05/15/agentforce-flexible-pricing-news/)
- **Evidence and approval:** Sellers choose which leads go to the agent and
  set channel and frequency limits; messages aren't approved one by one.
- **NorthGTM wins** on per-message control. **Loses** on CRM, scale and
  enterprise trust.

### Outreach

Last checked: 2026-12

- **What it is:** Sales engagement platform. Its Research Agent fills account
  fields from internal engagement data or the web; Omni (chat) and Agent
  Studio (visual agent builder) launched in April 2026.
  [Outreach support](https://support.outreach.io/support/solutions/articles/159000425183-outreach-research-agent-overview),
  [Business Wire](https://www.businesswire.com/news/home/20260427304135/en/)
- **Who buys it:** Mid-market and enterprise sales teams.
- **Pricing:** Not published. Agent Studio is not in the Engage-only package.
  [Outreach support](https://support.outreach.io/support/solutions/articles/159000430471-agent-studio-overview)
- **Evidence and approval:** Each Research Agent field has citations behind an
  info icon. Citations aren't required for a draft to send.
- **NorthGTM wins** on enforcement and local data. **Loses** on sequencing,
  CRM and the existing seat.

## Research-mode chat assistants

Last checked: 2026-12

ChatGPT deep research, Perplexity Deep Research and Claude Research read the
web for minutes and return a report with citations.

- **ChatGPT deep research:** every report includes citations and a sources
  section; you can limit it to chosen sites and edit the plan first. Limits
  depend on plan and country.
  [OpenAI help](https://help.openai.com/en/articles/10500283-deep-research-faq)
- **Perplexity Deep Research:** free with a daily limit, higher limits on Pro.
  [Perplexity](https://www.perplexity.ai/hub/blog/introducing-perplexity-deep-research)
- **Claude Research:** a cited report on paid plans; web search must be on.
  [Claude help](https://support.claude.com/en/articles/11088861-using-the-research-feature)

These are the most common substitute for a founder researching an account,
and they already cite. NorthGTM's difference is enforcement: claims limited
to pages opened in the run, a draft that can't be approved while a check
fails, and a stored record of who approved what. Run data stays on the
user's machine; prompts go to a cloud provider only if the user picks a cloud
model. **Loses** on research depth (no web search in GTM runs) and on cost:
most target users already pay for one of these.

## Open source

Last checked: 2026-12

| Project                                                | Licence    | What it does                                                                                   | Approval                                                             | Models                                            |
| ------------------------------------------------------ | ---------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------- |
| [AgentSDR](https://github.com/Kandid-ai/AgentSDR)      | MIT        | Self-hosted AI SDR: sequences, LinkedIn, WhatsApp, enrichment, reply drafts.                   | Drafts wait in an "Action required" queue; auto-send off by default. | Any model on OpenRouter                           |
| [OpenOutreach](https://github.com/eracle/OpenOutreach) | Apache 2.0 | CLI that finds matching people through a paid data provider and emails them from your mailbox. | None per message; daily caps and sending windows.                    | OpenAI, Anthropic, any OpenAI-compatible endpoint |

These match NorthGTM on self-hosting and model choice. Neither documents
claim-level sources. **NorthGTM wins** on evidence and a desktop UI.
**Loses** on sending.

## What to watch

- A vendor adding claim-level citations that block approval.
- Self-hosted or local-model offers from commercial vendors.
- Further moves to metered pricing and spend caps.

## Facts to verify

- Common Room Essential list price: $2,500 a month billed annually in most
  third-party sources, $2,100 in others; the vendor page doesn't show it.
- 11x price: third parties report $3,750 to $5,000 a month on annual
  contracts.
- Apollo per-seat prices: third parties report $49, $79 and $119 a month
  billed annually; the vendor page doesn't show them.
- Whether Clay's Slack agent approval (shown in a homepage image) is a
  documented feature.
- Whether Zoom's acquisition of Common Room has closed.
- SalesGPT's current licence and maintenance status.
- Whether Perplexity's free Deep Research limit is still five a day.
