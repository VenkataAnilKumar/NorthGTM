# Market assessment

Status: Draft · Updated: 2026-12-06

Who NorthGTM is for first, what they use today, why the timing works, the
risks, and the discovery that has to confirm it. Positioning is in the
[product overview](../02-product/product-overview.md); competitors are in the
[competitive landscape](competitive-landscape.md).

## First segment

Founders and small B2B sales teams who research and write their own outreach
([open decision 11](../07-implementation/open-decisions.md#11-first-target-segment)).
In these teams one person buys, uses and reviews: the founder or a head of
sales picks the accounts, reads the brief and approves the draft. They are
comfortable installing a desktop app and setting up a model, and they bring
their own account list, so the lack of contact data and CRM costs less here
than anywhere else.

Later segments, in the order discovery should test them:

| Segment                                                  | Why it fits                                                           | What blocks it today                                       |
| -------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------- |
| Sellers under strict data controls (regulated, EU-based) | Security review can block prospect data going to an AI SaaS.          | Certifications, admin controls, support.                   |
| Enterprise AEs on strategic accounts                     | One wrong fact in front of a large account is costly.                 | Their company standardises on Salesforce or Outreach.      |
| GTM engineers and RevOps                                 | Own model keys, scriptable playbooks.                                 | Already on Clay plus custom code; may want only a library. |
| Agencies doing outbound for clients                      | Spaces keep each client's data apart; sources show clients the basis. | Volume and sending infrastructure.                         |

## What they use today

| Alternative                                                 | Does well                                             | Falls short for this job                                                      |
| ----------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------- |
| Manual research (website, LinkedIn, news)                   | Accurate when careful; free.                          | Slow; sources aren't recorded.                                                |
| Research-mode chat assistants (ChatGPT, Claude, Perplexity) | Fast cited reports; often already paid for.           | No draft checks or approval gate; no record of who approved what; cloud only. |
| Data and workflow platforms (Clay, Apollo, Unify)           | Contact data, enrichment, AI research and sequencing. | Metered credits; cloud only; claim-level evidence not enforced.               |
| AI SDRs (11x, Artisan, AiSDR, Regie.ai)                     | Research, write and send at volume.                   | Approval is optional; cost; brand risk.                                       |
| Agents in incumbent suites (HubSpot, Salesforce)            | Already in the CRM seat.                              | Locked to the suite and its cloud.                                            |

## Why now

- **Agents are arriving faster than their value.** Gartner predicts AI agents
  will outnumber sellers ten to one by 2028, while fewer than 40% of sellers
  will say agents improved their productivity.
  [Gartner, Nov 2025](https://www.gartner.com/en/newsroom/press-releases/2025-11-18-gartner-predicts-by-2028-ai-agents-will-outnumber-sellers-by-10x-yet-fewer-than-40-percent-of-sellers-will-report-ai-agents-improved-productivity)
  (checked 2026-12)
- **Vendors are adding approval gates.** Artisan's Ava 2.0 (May 2026)
  advertises approval at every stage; HubSpot's Prospecting Agent offers
  review before sending.
  [Artisan](https://www.artisan.co/blog/artisan-launches-ava-2-0-the-first-autonomous-ai-bdr-now-self-serve),
  [HubSpot](https://knowledge.hubspot.com/prospecting/use-the-prospecting-agent)
  (checked 2026-12)
- **AI cost has moved to meters.** HubSpot charges $1 per lead its agent
  recommends (from April 2026); Agentforce actions cost about $0.10 each; Clay
  meters Actions and Data Credits (from March 2026). A user's own model key
  or a local model has no per-action fee from NorthGTM.
  [HubSpot](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete),
  [Salesforce](https://www.salesforce.com/news/press-releases/2025/05/15/agentforce-flexible-pricing-news/),
  [Clay](https://www.clay.com/blog/introducing-clays-new-pricing)
  (checked 2026-12)
- **EU AI transparency duties apply.** Most of EU AI Act Article 50 applies
  from 2 August 2026.
  [Goodwin, Aug 2026](https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force)
  (checked 2026-12). Whether it covers a human-reviewed sales email needs
  legal advice.
- **The category is funded and crowded.** Rox raised $100M at a $1.3B
  valuation in November 2026.
  [Tech Funding News](https://techfundingnews.com/sequoia-backed-rox-raises-100m-at-1-3b-valuation-can-ai-agents-unseat-salesforce-in-sales/)
  (checked 2026-12)

No market-size figure is given. Published sizing for "AI SDR" mixes
categories; a bottom-up estimate follows discovery.

## Business model

Undecided. The licence is
[open decision 9](../07-implementation/open-decisions.md#9-license), and it
limits which models are possible; no open decision covers the business model
itself yet.

The app already carries account credit and plan code from its base platform:
the desktop app reads `/api/v1/subscription` and
`/api/v1/user/current_credits` (`src/store/usageNoticeStore.ts`) and shows
trial, monthly and free-credit notices; the platform server defines a `Plan`
table with monthly and yearly prices and credit allowances
(`server/app/model/config/plan.py`). The local server doesn't serve either
endpoint, and models through a NorthGTM account are not available. Any
pricing built on these paths needs the decision first.

## Risks

| Risk                                                                                                                                                                                                                                                   | Likelihood | Impact | Mitigation                                                                                   | Owner |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | ------ | -------------------------------------------------------------------------------------------- | ----- |
| Bundled agents win: Apollo's AI Assistant is free on paid plans; HubSpot sells agents in seats                                                                                                                                                         | High       | High   | Target users who research and write by hand; show enforcement side by side (E2).             | TBD   |
| Research chat assistants are "good enough" for founders                                                                                                                                                                                                | High       | High   | Test cited brief plus gated draft against a deep-research report (E2).                       | TBD   |
| Competitors add enforced citations                                                                                                                                                                                                                     | Medium     | High   | Keep the lead in depth: opened-only sources, approval blocking, audit record, local data.    | TBD   |
| No data, sending or CRM caps adoption                                                                                                                                                                                                                  | High       | High   | CSV import (Phase 3); measure use without sending (E3); sending in Phase 5.                  | TBD   |
| Local model quality too low for research and writing                                                                                                                                                                                                   | Medium     | High   | Benchmark local against cloud models (E5); recommend own-key cloud models if needed.         | TBD   |
| Shallow research: one playbook reads pages by URL, no search                                                                                                                                                                                           | High       | Medium | Search and browser in Phase 3 (Decision 6).                                                  | TBD   |
| Desktop packaging of the GTM libraries fails on some OS                                                                                                                                                                                                | Medium     | High   | Wheels in the prebuilt runtime, tested on three OSes (Decision 10).                          | TBD   |
| Deliverability rules once sending ships: Gmail bulk senders need SPF, DKIM, DMARC, one-click unsubscribe, spam rate under 0.30% ([Google](https://support.google.com/a/answer/81126))                                                                  | Medium     | Medium | Approved, low-volume sends; suppression, unsubscribe and caps before any send (Phase 5).     | TBD   |
| Privacy and consent: UK GDPR can apply to named business contacts ([ICO](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/electronic-and-telephone-marketing/electronic-mail-marketing/)) | Medium     | Medium | Suppression lists and opt-out before sending; state that a cloud model receives prompt data. | TBD   |
| AI SDR backlash makes buyers wary of any AI outreach tool                                                                                                                                                                                              | Medium     | Medium | Lead with evidence and approval, not volume or headcount replacement.                        | TBD   |
| No business model or licence decision                                                                                                                                                                                                                  | High       | Medium | Decide licence (Decision 9), then add a business-model decision.                             | TBD   |
| Enterprise needs (SSO, admin, certifications) unmet                                                                                                                                                                                                    | High       | Low    | Not the first segment; revisit after E4.                                                     | TBD   |

## Evidence plan

Hypotheses live only here. Record every interview with segment, current
tools, time spent, the alternative they'd choose and direct quotes. Revisit
the segment order after 15 interviews.

| #   | Hypothesis                                                                                        | Test                                                                                                                                    | Pass threshold                                                                               |
| --- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| E1  | Founders and small teams spend real time researching accounts and would use a cited brief weekly. | 12–15 interviews; ask for a recent account they researched and the time it took.                                                        | At least 8 report 20+ minutes per account and would use a cited brief weekly.                |
| E2  | Enforced evidence beats a cited chat report or an AI SDR draft.                                   | Side by side on the user's own target account: NorthGTM brief and draft vs. a deep-research report and an AI SDR draft.                 | At least 6 of 10 prefer NorthGTM and name sources, unknowns or blocked checks as the reason. |
| E3  | Research and draft without sending or CRM is a complete job for some users.                       | 5–10 users run the playbook for two weeks; track approved drafts and whether they were sent from another tool.                          | At least half approve and send drafts weekly without asking for sending first.               |
| E4  | Local-first is a buying requirement for sellers under strict data controls.                       | Interview 8–10 security, RevOps or sales leaders at regulated or EU companies.                                                          | At least 5 name a blocked AI SaaS purchase and say a local tool would pass review.           |
| E5  | Local models produce acceptable briefs and drafts.                                                | Run the playbook on 30 public accounts with two local models and one cloud model; score claim accuracy, unknowns, check pass rate.      | Best local model within 10 points of the cloud model on accuracy and pass rate.              |
| E6  | The draft checks and approval step match how teams want to control outreach.                      | Watch 5 reviewers use **Review**; ask what they'd change.                                                                               | Reviewers decide in under 2 minutes per draft and don't ask to bypass checks.                |
| E7  | One integration clearly comes first.                                                              | Ask every interviewee which data, CRM and mailbox they use and what they'd connect first.                                               | One choice named by at least 40% of interviewees.                                            |
| E8  | NorthGTM costs less than metered tools at moderate volume, and buyers would pay for it.           | Compare cost per approved draft for 200 accounts a month (including model cost) against HubSpot, AiSDR and Clay; ask what they pay now. | Lower cost per draft, and a segment names a budget line NorthGTM could replace.              |

## Facts to verify

- A May 2026 Gartner survey reported in search results as finding that 69% of
  B2B buyers turn to sales reps to validate AI-generated insights; the page
  didn't open.
- Cold-email reply-rate benchmarks (around 3.4% in 2026) come from vendor
  blogs.
- Microsoft's Outlook bulk-sender rules (5,000+ messages a day, from May 2025):
  recheck the current threshold.
