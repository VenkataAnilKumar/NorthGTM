# NorthGTM: market assessment

Status: Draft · Updated: 2026-12-06

This document sets out who NorthGTM might be for, what they use today, why the
timing may be right, what could go wrong, and what discovery has to show before
any of it is treated as fact. Everything about segments, buyers and demand is a
**hypothesis**. External facts carry a source; anything that could not be
checked is marked **unverified**. Competitor detail is in the
[competitive landscape](./competitive-landscape.md).

## What is being assessed

NorthGTM researches an account by reading real web pages, writes a brief in
which each claim links to an opened source or is marked as unknown, drafts an
email that must pass checks, and requires a named person to approve it. It runs
locally, is open source, and does not yet send, connect to a CRM or
provide contact data. See the [product overview](../02-product/product-overview.md)
and the [PRD](../04-specs/prd.md).

The market question is therefore narrow: **who wants careful, cited research
and drafts under their own control enough to use a tool that leaves data,
sending and CRM to other tools for now?**

## Target segments (hypotheses)

| #   | Segment                                                                    | Why they might care                                                                                                  | Why they might not                                                                               | Priority hypothesis                        |
| --- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| H1  | Founder-led and small GTM teams at technical B2B companies                 | Few people cover sales, marketing and ops; comfortable installing a desktop app and running a model; cost-sensitive. | Need contact data and sending in one place; Apollo or HubSpot is "good enough" and already paid. | First segment to test.                     |
| H2  | Sellers with strict data controls (regulated, security-reviewed, EU-based) | Security review may block sending prospect data, account strategy or CRM extracts to a third-party AI SaaS.          | Same companies often require vendor certifications and support NorthGTM does not have.           | Second; high value if the blocker is real. |
| H3  | Enterprise AEs on strategic accounts                                       | One wrong fact in front of a large account is costly; volume matters less than accuracy.                             | Their company standardises on Salesforce, Outreach or Gong, which are adding agents.             | Test inside H1 and H2 companies.           |
| H4  | GTM engineers and RevOps who build their own stacks                        | Like open source, own model keys and scriptable workflows; may embed NorthGTM playbooks in a larger system.          | Already use Clay plus custom code; may only want a library, not an app.                          | Test as a channel, not a buyer.            |
| H5  | Agencies and consultants doing outbound for clients                        | Need to show clients where each claim came from; keep each client's data separate (Spaces).                          | Optimise for volume and sending infrastructure NorthGTM lacks.                                   | Low until sending exists.                  |

## Buyer and user (hypotheses)

| Role                      | In H1 (small team)                                | In H2 and H3 (larger company)                                                  |
| ------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------ |
| Economic buyer            | Founder or head of GTM                            | VP Sales, CRO or head of RevOps; security and legal can veto.                  |
| Daily user                | The same person, or an SDR or AE                  | SDRs and AEs (research and drafts), managers (Review)                          |
| Reviewer                  | Founder                                           | Sales manager or the AE who owns the account                                   |
| Installer and admin       | The founder or a technical teammate               | RevOps or IT; needs model setup, packaging and update policy                   |
| What they compare against | Apollo, Clay, ChatGPT or Claude, doing it by hand | Agents in their existing Salesforce, HubSpot, Outreach, Salesloft or Gong seat |

Persona pains and jobs are in [PRD section 2](../04-specs/prd.md#2-personas-and-jobs-to-be-done).

## Alternatives the buyer uses today

| Alternative                                                                 | What it does well                                                  | Where it falls short for this job (hypothesis)                                                             |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Manual research (website, LinkedIn, news)                                   | Accurate when done carefully; free.                                | Slow; quality varies by rep; sources are not recorded.                                                     |
| Spreadsheets and CSV lists                                                  | Flexible, shareable, no new tool.                                  | No research or drafting; manual copy and paste into the sending tool.                                      |
| General chat assistants (ChatGPT, Claude, etc.)                             | Fast drafts and summaries; already licensed by many companies.     | Claims are not tied to opened pages; company data goes to the model provider; no checks or approval queue. |
| Data and workflow platforms (Clay, Apollo)                                  | Contact data, enrichment, AI research and sequencing in one place. | Per-credit cost; cloud only; no per-claim citations found.                                                 |
| AI SDRs (11x, Artisan, AiSDR, Regie.ai)                                     | Research, write and send at volume with little effort.             | Autonomy by default for several; brand risk; cost; trust concerns (see risks).                             |
| Agents in incumbent suites (HubSpot, Salesforce, Outreach, Salesloft, Gong) | Already in the CRM or engagement seat; bundled or metered.         | Locked to the suite and its cloud; evidence model not documented.                                          |
| Hiring an SDR or an agency                                                  | Judgement and relationships.                                       | Cost and ramp time.                                                                                        |

## Why now

These are signals, not proof of demand for NorthGTM.

- **Agents are arriving faster than their value.** Gartner predicts that by 2028
  AI agents will outnumber sellers ten to one, but fewer than 40% of sellers
  will say agents improved their productivity, and warns that agents can scale
  fragmented processes.
  [Gartner press release, Nov 2025](https://www.gartner.com/en/newsroom/press-releases/2025-11-18-gartner-predicts-by-2028-ai-agents-will-outnumber-sellers-by-10x-yet-fewer-than-40-percent-of-sellers-will-report-ai-agents-improved-productivity),
  [destinationCRM, Jan 2026](https://www.destinationcrm.com/Articles/CRM-News/CRM-Featured-Articles/AI-Agents-Poised-to-Reshape-Sales-Gartner-Says-173019.aspx).
  A July 2026 Gartner release repeats the forecast; its page could not be
  opened, so its details are **unverified**.
- **Buyers check AI output with people.** A May 2026 Gartner survey is reported
  as finding that 69% of B2B buyers turn to sales reps to validate AI-generated
  insights. Seen in search results only; the page could not be opened, so this
  is **unverified**.
  [Gartner press release, May 2026](https://www.gartner.com/en/newsroom/press-releases/2026-05-20-gartner-survey-finds-sixty-nine-percent-of-b-two-b-buyers-turn-to-sales-reps-to-validate-ai-generated-insights)
- **The volume-first AI SDR model is being questioned by the market itself.**
  Actively raised money in 2025 arguing that first-generation AI SDRs "failed"
  by chasing volume.
  [TechCrunch, Apr 2025](https://techcrunch.com/2025/04/02/actively-ai-raises-22-5m-to-offer-sales-superintelligence-says-ai-sdrs-failed).
  Artisan's Ava 2.0 now advertises approval gates.
  [Artisan, May 2026](https://www.artisan.co/blog/artisan-launches-ava-2-0-the-first-autonomous-ai-bdr-now-self-serve)
- **AI cost is moving to meters.** HubSpot charges $1 per lead recommended by
  its Prospecting Agent from April 2026 and added spend caps in October 2026;
  Salesforce sells Agentforce actions at about $0.10 each; Clay split pricing
  into Data Credits and Actions in March 2026.
  [HubSpot](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete),
  [CMSWire](https://www.cmswire.com/digital-experience/hubspot-rolls-out-ai-spend-caps-flexible-billing/),
  [Salesforce](https://www.salesforce.com/agentforce/pricing/),
  [Clay](https://www.clay.com/blog/introducing-clays-new-pricing).
  Hypothesis: some buyers will prefer a fixed-cost, own-model option.
- **Transparency rules for AI now apply in the EU.** Most EU AI Act Article 50
  transparency duties applied from 2 August 2026; the Digital Omnibus delayed
  high-risk rules but not most of Article 50.
  [Goodwin, Aug 2026](https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force),
  [Morgan Lewis, Aug 2026](https://www.morganlewis.com/ru/blogs/sourcingatmorganlewis/2026/08/eu-ai-acts-transparency-rules-what-went-into-effect-on-2-august).
  Whether Article 50 applies to a human-reviewed sales email is a legal
  question this document does not answer. Hypothesis: recorded sources and a
  named approver make compliance reviews easier.
- **Funding shows the category is real and crowded.** Rox raised $100M at a
  $1.3B valuation in November 2026; Actively raised $45M in April 2026; Zoom
  agreed to buy Common Room in July 2026.
  [Tech Funding News](https://techfundingnews.com/sequoia-backed-rox-raises-100m-at-1-3b-valuation-can-ai-agents-unseat-salesforce-in-sales/),
  [Business Wire](https://www.businesswire.com/news/home/20260428810008/en/),
  [Zoom](https://investors.zoom.us/news-releases/news-release-details/zoom-acquire-common-room-bringing-buyer-intelligence-its-ai)

No market-size figure is given here. Published sizing for "AI SDR" or "revenue
AI" mixes categories and was not verified; a bottom-up estimate should follow
discovery.

## Risks

### Market risks

| Risk                          | What we know                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Implication for NorthGTM                                                                                                                                                                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Deliverability                | Gmail requires bulk senders (5,000+ messages a day) to use SPF, DKIM and DMARC, support one-click unsubscribe for marketing mail, and keep reported spam rates below 0.30% (target below 0.10%). [Google](https://support.google.com/a/answer/81126). Microsoft applied similar authentication rules to Outlook senders of 5,000+ messages a day from May 2025. [Microsoft](https://techcommunity.microsoft.com/blog/exchange/strengthening-email-ecosystem-outlooks-new-requirements-for-high-volume-senders/4399730) | NorthGTM does not send today, so it carries no deliverability risk yet. Once sending is built, low-volume, approved sends are a fit; volume plays are not. Users still blame the tool if approved mail lands in spam.                      |
| AI SDR backlash               | TechCrunch reported in March 2025 that 11x listed customers it did not have; 11x disputed parts. [TechCrunch](https://techcrunch.com/2025/03/24/a16z-and-benchmark-backed-11x-has-been-claiming-customers-it-doesnt-have). Vendor blogs report falling cold-email reply rates (around 3.4% in 2026 per one benchmark); these figures come from interested parties and are **unverified**.                                                                                                                              | Buyers may be sceptical of any "AI outreach" tool, including careful ones. Position on evidence and approval, not on volume or headcount replacement.                                                                                      |
| Data privacy and consent      | In the UK, PECR lets companies email corporate subscribers without prior consent, but sole traders and some partnerships count as individuals, and UK GDPR can still apply to named business contacts. [ICO](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/electronic-and-telephone-marketing/electronic-mail-marketing/). Rules differ by country.                                                                                                    | Local storage reduces third-party processing but does not remove the user's legal duties. NorthGTM needs suppression lists and opt-out handling before sending is built. If a cloud model is used, prospect data still leaves the machine. |
| Bundling by incumbents        | Apollo's AI Assistant is free on paid plans as an introductory offer; HubSpot and Salesforce sell agents inside existing seats. [Apollo](https://www.apollo.io/newsroom/announcements/apollo-launches-ai-assistant-powering-end-to-end-agentic-workflows-in-the-first-ai-native-all-in-one-gtm-platform)                                                                                                                                                                                                               | "Good enough and already paid for" may beat "more careful".                                                                                                                                                                                |
| Evidence becomes table stakes | No profiled vendor documents per-claim citations today, but the capability is not hard to copy.                                                                                                                                                                                                                                                                                                                                                                                                                        | The evidence wedge may last months, not years. Depth (opened-only sources, approval blocking, audit) has to be the moat, together with local-first and open source.                                                                        |

### Product and execution risks

| Risk                          | Detail                                                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Missing data, sending and CRM | Users must bring accounts and contacts and copy drafts out. This may cap adoption to H1 users with time to spare.                                 |
| Local model quality and setup | GTM runs need a locally configured model today. Research and writing quality on consumer hardware is not yet measured; setup friction is unknown. |
| Shallow research              | One playbook reads the company's own site. Briefs may list many unknowns and feel thin next to tools with search, signals and data.               |
| Not released                  | Desktop packaging of the GTM libraries is partial. No users, references or certifications.                                                        |
| Open source business model    | No revenue model is defined. Hosted or support offerings are not planned in the current docs.                                                     |
| Enterprise requirements       | SSO, admin controls, audit export, security certifications and update management are not built.                                                   |

## Evidence plan

What discovery has to show, how, and what would change the plan.

| #   | Hypothesis to test                                                                     | Method                                                                                                                                | Confirms if                                                                                      | Changes plan if                                                                |
| --- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| E1  | H1 users spend meaningful time on account research and would use a cited brief weekly. | 12–15 interviews with founders and small GTM teams; ask for a recent account they researched and time spent.                          | Most report 20+ minutes per account and say they would use a cited brief at least weekly.        | Research is quick or already handled by Apollo or Clay; refocus on H2 or H3.   |
| E2  | Per-claim citations change trust in a draft.                                           | Side-by-side test: a NorthGTM brief and draft versus a draft from a chat assistant or AI SDR, for the user's own target account.      | Users name the sources and unknowns as the reason to prefer it, and would send with fewer edits. | Users do not look at sources; evidence is not the wedge.                       |
| E3  | A tool without sending and CRM is useful on its own for some users.                    | Give 5–10 H1 users the built playbook for two weeks; track approved drafts and whether they were sent from another tool.              | Users approve and reuse drafts weekly without asking for sending first.                          | Sending or CRM import is a precondition; move it ahead of other roadmap items. |
| E4  | Local-first is a hard requirement for H2.                                              | Interview 8–10 security, RevOps or sales leaders at regulated or EU companies; ask whether a cloud AI SDR was blocked and why.        | At least five can name a blocked purchase and say a local tool would pass review.                | Local-first is a preference; lead with evidence and approval instead.          |
| E5  | Local models produce acceptable briefs and drafts.                                     | Run the playbook on 30 public accounts with two local models and one cloud model; score claim accuracy, unknowns and check pass rate. | Local models reach an accuracy and pass rate users accept in E2.                                 | Local quality is too low; recommend cloud models (own key) by default.         |
| E6  | The checks and approval step match how teams want to control outreach.                 | Watch reviewers use Review; ask what they would change (seniority rule, banned phrases, editing before approval).                     | Reviewers approve or reject quickly and trust the checks.                                        | Editing before approval or different checks are needed before wider use.       |
| E7  | Which integration comes first.                                                         | Ask every interviewee which data, CRM and mailbox they use and what they would connect first.                                         | A clear first choice (for example CSV plus HubSpot, or Gmail) emerges.                           | Answers are spread; keep CSV import and generic MCP connectors.                |
| E8  | Willingness to pay or contribute.                                                      | Ask what they pay now for research and AI SDR tools, and whether they would pay for support, hosting or team features.                | A segment names a budget line NorthGTM could replace.                                            | No budget exists; treat NorthGTM as an open source project first.              |

Record every interview with the segment, current tools, time spent, the
alternative they would choose, and direct quotes. Revisit the segments table
after 15 interviews.

## Open questions

- Which segment should be first: H1 (easier to reach, lower value) or H2
  (harder to reach, stronger fit for local-first)?
- When should models offered through a NorthGTM account be supported for GTM
  runs? Today a user needs their own API key or capable hardware for a local
  model.
- What is the minimum data story: CSV import only, or a connector to one data
  provider?
- What is the business model for an open-source product, and which licence?
- Does a human-reviewed, cited sales email fall under EU AI Act Article 50
  transparency duties? This needs legal advice before sending is built.
