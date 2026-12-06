# NorthGTM documentation

Status: Current · Updated: 2026-12-06

NorthGTM is a local-first GTM agent platform. It researches an account from
real web pages, writes a brief where every claim cites a source or is marked
unknown, drafts outreach that must pass checks, and requires a named person to
approve it. Sending is not built yet.

**How to read these documents.** The [product catalogue](02-product/product-catalogue.md)
and the [guides](guides/README.md) describe what works today. Specs, designs,
market and roadmap documents describe targets and hypotheses. A document's
presence does not mean a feature is built: check its Built, Partial or Planned
label. When a document and the code disagree, the code is right and the
mismatch belongs in the [review log](07-implementation/review-log.md).

**Status labels.** _Current_: describes the product as it is. _Draft_: written
for review, not yet signed off. _Plan_: agreed direction, not built.
_Reference_: research input. _Accepted_: a decision record in force.

## Start here

| Need                         | Read                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Install and run a first task | [Getting started](guides/getting-started.md)                                                                  |
| See what works today         | [Product catalogue](02-product/product-catalogue.md), [feature map](02-product/feature-map.md)                |
| Understand the product       | [Product overview](02-product/product-overview.md), [product definition](02-product/product-definition.md)    |
| Learn the words              | [Glossary](04-specs/glossary.md), [terminology contract](product-terminology.md)                              |
| See what's next              | [Roadmap](07-implementation/roadmap.md), [open decisions](07-implementation/open-decisions.md)                |
| Build UI                     | [Design system](design-system/design.md), [UI build plan](05-design/ui-build-plan.md)                         |
| Change the backend           | [ADR 0001](architecture/0001-repository-structure.md), [GTM API reference](06-technical/gtm-api-reference.md) |

## Document list

| Area              | Document                                                                    | Status    | Purpose                                                                                         |
| ----------------- | --------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------- |
| 01 Brand          | [Brand and naming](01-brand/brand-and-naming.md)                            | Draft     | Name, positioning, voice for the product and for generated outreach, naming rules.              |
| 02 Product        | [Product overview](02-product/product-overview.md)                          | Current   | What NorthGTM is, the GTM-first model and the roadmap at a glance.                              |
| 02 Product        | [Product definition](02-product/product-definition.md)                      | Draft     | Vision, problem, personas, principles, first-release scope, metrics and risks.                  |
| 02 Product        | [Product catalogue](02-product/product-catalogue.md)                        | Current   | Features by Built, Partial and Planned, and agent roles.                                        |
| 02 Product        | [Feature map](02-product/feature-map.md)                                    | Current   | Every market GTM capability mapped to NorthGTM's status, code and plan.                         |
| 03 Market         | [Competitive landscape](03-market/competitive-landscape.md)                 | Draft     | Sourced competitor profiles, comparison, where we win and lose, positioning to test.            |
| 03 Market         | [Market assessment](03-market/market-assessment.md)                         | Draft     | Segment hypotheses, alternatives, risks and the discovery evidence plan.                        |
| 03 Market         | [GTM capability taxonomy](03-market/gtm-capability-taxonomy.md)             | Reference | 25 capability areas buyers expect, with vendor sources.                                         |
| 04 Specs          | [PRD](04-specs/prd.md)                                                      | Draft     | Requirements (FR-n) with status and milestones.                                                 |
| 04 Specs          | [User stories](04-specs/user-stories.md)                                    | Draft     | US-01 to US-38 with acceptance criteria, priority and status.                                   |
| 04 Specs          | [User journeys](04-specs/user-journeys.md)                                  | Draft     | Four end-to-end journeys and their current gaps.                                                |
| 04 Specs          | [Glossary](04-specs/glossary.md)                                            | Draft     | Every product term with UI wording, backend identifier and status.                              |
| 05 Design         | [Product features and UI](05-design/product-features-and-ui.md)             | Current   | Every feature and screen, marked Built, Partial or Planned.                                     |
| 05 Design         | [UI build plan](05-design/ui-build-plan.md)                                 | Plan      | Home, Space setup, Sessions with agent roles, onboarding.                                       |
| 05 Design         | [Design system](design-system/design.md)                                    | Current   | Tokens, components and rules for all UI work.                                                   |
| 05 Design         | [Terminology contract](product-terminology.md)                              | Current   | UI wording matched to frozen backend identifiers.                                               |
| 06 Technical      | [Approval and send policy](06-technical/approval-and-send-policy.md)        | Draft     | Draft checks, approve and reject rules, what approval means today.                              |
| 06 Technical      | [Evidence and citation model](06-technical/evidence-and-citation-model.md)  | Draft     | How sources are opened, recorded and enforced; the fetch tool's protections.                    |
| 06 Technical      | [GTM API reference](06-technical/gtm-api-reference.md)                      | Draft     | Every `/gtm` endpoint with requests, responses and errors.                                      |
| 06 Technical      | [Model capabilities](model-capabilities.md)                                 | Current   | How thinking effort is declared for each model and checked before a run.                        |
| 07 Implementation | [Roadmap](07-implementation/roadmap.md)                                     | Draft     | Phases with status and exit criteria.                                                           |
| 07 Implementation | [Open decisions](07-implementation/open-decisions.md)                       | Draft     | Twelve decisions with a recommendation each and what they unblock.                              |
| 07 Implementation | [Review log](07-implementation/review-log.md)                               | Current   | Dated notes on what was built, checked and found wrong.                                         |
| 07 Implementation | [Product docs review](07-implementation/product-docs-review.md)             | Current   | Review of the product docs as a GTM agent platform: findings, missing docs, actions.            |
| Decisions         | [ADR 0001: repository structure](architecture/0001-repository-structure.md) | Accepted  | Layers, libraries, boundary checks and migration phases.                                        |
| Guides            | [Guides index](guides/README.md)                                            | Draft     | Getting started, researching accounts, reviewing drafts, security and privacy, troubleshooting. |
