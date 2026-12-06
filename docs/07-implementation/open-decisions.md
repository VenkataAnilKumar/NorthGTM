# NorthGTM open decisions

Status: Draft · Updated: 2026-12-06

This document lists product and technical decisions that are not yet made,
with the context, the options, a recommendation, and what each decision
unblocks. Decisions 1 to 4 come from the
[UI build plan's open questions](../05-design/ui-build-plan.md#open-questions).
The owner for every decision is the **Product owner** unless stated. When a
decision is made, record the choice and date here and update the affected
docs; structural choices also get an ADR in `docs/architecture/`.

## Summary

| #   | Decision                                        | Recommendation (short)                                       | Unblocks                    |
| --- | ----------------------------------------------- | ------------------------------------------------------------ | --------------------------- |
| 1   | Where Space GTM settings live                   | GTM database now; export into Workspace Bundles later        | UI build plan Part 2        |
| 2   | Runs created before Space settings              | "No Space" group                                             | Part 2 data migration       |
| 3   | Who lands on Home                               | Everyone, with Sessions one click away                       | Part 1 routing              |
| 4   | What a campaign is                              | A named list of accounts in a Space                          | Part 3 campaigns, Journey 4 |
| 5   | First sending channel and provider              | Save approved drafts to the mailbox's drafts folder first    | FR-10                       |
| 6   | Research tools                                  | Self-hostable search plus the existing browser               | FR-8                        |
| 7   | Data providers and enrichment                   | None bundled; optional, user-keyed, cited as sources         | FR-8 signals, FR-9          |
| 8   | First CRM target                                | CSV first, then HubSpot                                      | FR-9                        |
| 9   | License                                         | Get legal review before changing; keep Apache 2.0 until then | Release, business model     |
| 10  | Desktop packaging of GTM libraries              | Bundle as wheels in the prebuilt runtime; verify on 3 OSes   | Base platform milestone     |
| 11  | First target segment                            | Founder-led and small B2B sales teams                        | Onboarding copy, metrics    |
| 12  | How to measure success in a local-first product | Opt-in, local-first telemetry plus user studies              | Success metrics             |

## 1. Where Space GTM settings live

**Context.** Part 2 of the UI build plan stores ICP, offer, brand voice and
send policy in the Brain's GTM store, keyed by `space_id`. Spaces already have
a folder with files, memory and automations, and Workspace Bundles export a
Space. Settings in the GTM database do not travel with a bundle.

**Options.**

| Option                               | For                                                               | Against                                                             |
| ------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| A. GTM database (SQLite), as planned | Matches the built GTM store; simple API; validation in one place  | Not in Workspace Bundles; not editable as a file                    |
| B. Files in the Space folder (YAML)  | Travels with bundles and Git; readable; matches "content is data" | Needs file watching or reload; concurrent edits; validation on read |
| C. Database now, add bundle export   | Ships Part 2 without waiting; keeps a path to portability         | Two formats to keep in step later                                   |

**Recommendation.** C. Build Part 2 on the GTM database as planned, with a
settings schema in `libs/contracts`, and add export and import of GTM
settings to Workspace Bundles as a follow-up.

**Unblocks.** UI build plan Part 2 backend (`/gtm/spaces/{space_id}/settings`);
US-20 to US-23.

**Owner.** Product owner.

## 2. Runs created before Space settings

**Context.** Runs, accounts and review items have no `space_id` today. Part 2
adds it. Existing records must appear somewhere.

**Options.**

| Option                      | For                                     | Against                                                       |
| --------------------------- | --------------------------------------- | ------------------------------------------------------------- |
| A. Show them in every Space | Nothing hidden                          | Breaks "two Spaces show different accounts" (FR-5 acceptance) |
| B. "No Space" group         | Honest; no guessing; user can move them | One more view state to build                                  |
| C. Move to the first Space  | Simple                                  | Silently assigns data that may belong elsewhere               |

**Recommendation.** B. Show old records under a "No Space" group in Accounts
and Review, with an action to move them into a Space. This is the only option
that keeps FR-5's acceptance criteria without guessing. Data volumes today are
small (development branch, not released), so the group will usually be empty
or short.

**Unblocks.** Part 2 migration and tests; US-22.

**Owner.** Product owner.

## 3. Does everyone land on Home, or only with a GTM Space?

**Context.** Part 1 makes Home the start page for everyone. Some users use
NorthGTM mainly for open-ended Sessions.

**Options.**

| Option                                 | For                                          | Against                                               |
| -------------------------------------- | -------------------------------------------- | ----------------------------------------------------- |
| A. Everyone lands on Home              | Matches GTM-first; one rule; simple to test  | Session-first users take one more click               |
| B. Only once a GTM Space exists        | No change for Session-first users            | Part 1 ships before Spaces have GTM settings (Part 2) |
| C. Everyone, with a "start on" setting | GTM-first default; Session users can opt out | One more setting                                      |

**Recommendation.** A for Part 1, with **Sessions** in the sidebar. Add C's
setting only if users ask for it. B cannot work in Part 1 because GTM Spaces
do not exist until Part 2.

**Unblocks.** Part 1 routing (index route to `/gtm?view=home`); US-16, US-28.

**Owner.** Product owner.

## 4. What a campaign is

**Context.** Part 3 assumes a campaign is a named group of accounts in a
Space. Campaign storage does not exist.

**Options.**

| Option                        | For                                                 | Against                                                         |
| ----------------------------- | --------------------------------------------------- | --------------------------------------------------------------- |
| A. Named list of accounts     | Simple; matches the plan; easy to link a Session to | Static; must be maintained by hand                              |
| B. Saved filter over Accounts | Updates itself                                      | Needs search and filter (Planned); membership changes underfoot |
| C. A playbook run over a list | Ties directly to output                             | Mixes "who" with "what to do"; one campaign, one playbook       |

**Recommendation.** A, with playbook runs started _for_ a campaign recorded
against it. That keeps C's traceability without merging the concepts. B can be
added later as a way to fill a list. Do not use "Campaign" as a name for a
Space ([brand and naming](../01-brand/brand-and-naming.md)).

**Unblocks.** Part 3 campaign links; Journey 4; US-36.

**Owner.** Product owner.

## 5. First sending channel and provider

**Context.** FR-10 sends approved drafts through a connected mailbox. Sending
raises the stakes on every earlier decision: deliverability, sender
reputation, email law (consent, unsubscribe), and the promise that a person
approves.

**Options.**

| Option                                        | For                                                                             | Against                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------- |
| A. Save to the mailbox's drafts folder (IMAP) | Person presses send in their own client; lowest risk; works with most providers | Not one-click; IMAP setup friction                  |
| B. Send over SMTP                             | Open protocol; any provider                                                     | App passwords; deliverability is on the user        |
| C. Gmail API or Microsoft Graph via OAuth     | Best fit for most work mailboxes; sent mail in the right place                  | Two integrations; OAuth app registration and review |
| D. Email sending service                      | Tracking, bounce handling                                                       | Cold outreach from a service domain; often paid     |
| E. LinkedIn                                   | Popular channel                                                                 | No suitable open API; automation breaks its terms   |

**Recommendation.** A first, then C. Saving approved drafts into the user's
own drafts folder keeps the human in the send step and tests the end-to-end
flow with the least risk. Before any direct send: per-Space daily limits, an
unsubscribe line policy, and a send record tied to the approval. Exclude D and
E for now.

**Unblocks.** FR-10; US-34, US-35; Journey 2 step 8.

**Owner.** Product owner, with legal input on email law.

## 6. Research tools: search API or browser

**Context.** GTM runs can only fetch pages by URL (capability `web_fetch`),
and the playbook declares only that. A playbook that requires `browser` or
`search` is refused until a tool provides them. The platform already has an embedded browser for
Sessions. The principle is free and open-source frameworks only.

**Options.**

| Option                                   | For                                                   | Against                                          |
| ---------------------------------------- | ----------------------------------------------------- | ------------------------------------------------ |
| A. Self-hostable open-source metasearch  | Free; local-first; no vendor key                      | Users must run it; result quality varies         |
| B. Commercial search API (user's key)    | Good results; easy                                    | Paid; data leaves the machine; vendor dependency |
| C. Headless browser only                 | Reads JavaScript-heavy pages; already in the platform | No discovery without search; slower              |
| D. A + C, with B as an optional provider | Free by default; better results for those who pay     | More to build and test                           |

**Recommendation.** D. A search tool interface with an open-source,
self-hostable default and optional user-keyed providers; a read-only browser
tool for pages fetch cannot render. Every page opened through either is
recorded as a source; search results that were not opened cannot be cited.

**Unblocks.** FR-8; US-05; Research depth phase.

**Owner.** Product owner, with engineering.

## 7. Data providers and enrichment

**Context.** Buying signals and contact data often come from paid data
providers. NorthGTM does not resell data and keeps data local.

**Options.**

| Option                                        | For                                      | Against                                         |
| --------------------------------------------- | ---------------------------------------- | ----------------------------------------------- |
| A. Public web only                            | Free; fully cited                        | Limited contact and firmographic data           |
| B. Optional providers through MCP, user's key | User choice; no lock-in; uses connectors | Each provider needs a preset and testing        |
| C. Bundle one provider                        | Easy start                               | Vendor lock-in; cost; conflicts with principles |

**Recommendation.** A by default, B as connector presets (ADR 0001 plans
`content/connector-presets/`; the folder does not exist yet). Provider data is shown as a **CRM** or **Web**
source with retrieval time like any other source; the claims rules do not
change.

**Unblocks.** FR-8 signals; FR-9 enrichment; US-06.

**Owner.** Product owner.

## 8. First CRM integration target

**Context.** FR-9 imports accounts from CSV or a CRM, and later writes back.

**Options.**

| Option             | For                                                   | Against                                      |
| ------------------ | ----------------------------------------------------- | -------------------------------------------- |
| A. CSV only        | Works with every CRM through export; no auth          | Manual; no write-back                        |
| B. HubSpot         | Free CRM tier common with founder-led and small teams | OAuth app; API limits                        |
| C. Salesforce      | Common in larger sales teams                          | Setup cost; less likely in the first segment |
| D. Open-source CRM | Fits open-source principle; self-hosted               | Small share of target users                  |

**Recommendation.** A first (ships with Research depth), then B, chosen to fit
the first segment ([decision 11](#11-first-target-segment)). Read-only import
first; write-back only after sending is stable.

**Unblocks.** FR-9; US-07, US-24.

**Owner.** Product owner.

## 9. License

**Context.** The repository's `LICENSE` is Apache License 2.0, the PRD states
Apache 2.0, and source files carry Apache 2.0 headers. The owner intends to
create a NorthGTM license. Code already distributed under Apache 2.0 stays
available under it, and Apache 2.0 requires keeping existing license and
notice text in redistributions. The license limits which business models in
the [product definition](../02-product/product-definition.md#business-model-hypotheses)
are possible.

**Options.**

| Option                                                               | For                                      | Against                                                                                                                       |
| -------------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| A. Keep Apache 2.0                                                   | Clear; permissive; known to contributors | No protection against others offering it as a service                                                                         |
| B. NorthGTM license for new code only, Apache kept for existing code | Owner control over new work              | Two licenses in one repository; contributor confusion                                                                         |
| C. Custom license for the whole repository                           | Single license                           | Not possible for code received under Apache 2.0 without keeping its terms; may stop being "open source" by common definitions |

**Recommendation.** Keep Apache 2.0 until a lawyer reviews the plan. Any new
license must keep the existing notices, apply only where the owner has the
right to set terms, and be checked against the "free and open-source" promise
in the product principles. Update the PRD, README and file headers together
when decided.

**Unblocks.** First release; contributor guide; business model.

**Owner.** Product owner, with legal review.

## 10. Desktop packaging approach

**Context.** Desktop packaging of the GTM libraries is configured
(`electron-builder.json` includes `libs/`) but has not been tested with a real
desktop build. The desktop app bundles a prebuilt Python 3.11 runtime. ADR
0001 phase D later moves `backend/` and `electron/`.

**Options.**

| Option                                                              | For                    | Against                                       |
| ------------------------------------------------------------------- | ---------------------- | --------------------------------------------- |
| A. Copy `libs/` source and install at first launch                  | Matches today's config | First-launch install can fail offline         |
| B. Build wheels and install into the prebuilt runtime at build time | Offline; reproducible  | Build pipeline change on three OSes           |
| C. Wait for phase D                                                 | One packaging change   | Blocks the first release on a high-risk phase |

**Recommendation.** B, verified on Windows, macOS and Linux before the first
release, independent of phase D. Add a smoke test that starts the packaged
Brain and calls `GET /gtm/playbooks`.

**Unblocks.** Base platform milestone (Partial today); first release.

**Owner.** Product owner, with engineering.

## 11. First target segment

**Context.** The PRD's personas cover founders, SDRs and AEs, PMMs and
RevOps. The first release has one playbook and no sending or CRM.

**Options.**

| Option                                   | For                                                                           | Against                                         |
| ---------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------- |
| A. Founder-led and small B2B sales teams | One person researches and reviews; values privacy and low cost; CSV is enough | Small budgets                                   |
| B. SDR teams at mid-market companies     | Volume; clear pain                                                            | Need CRM, sending and team review first         |
| C. Agencies doing outbound for clients   | Many Spaces per user fits the model                                           | Volume-driven; will push for autonomous sending |

**Recommendation.** A. The first release matches what they need: one
playbook, local data, a human who approves, no CRM required. Revisit after
measuring first-run completion and approval rate.

**Unblocks.** Onboarding copy, empty states, decision 8, success metric
targets.

**Owner.** Product owner.

## 12. How to measure success in a local-first product

**Context.** The [success metrics](../02-product/product-definition.md#success-metrics)
need data, but local-first means no default data collection.

**Options.**

| Option                                              | For                                      | Against                             |
| --------------------------------------------------- | ---------------------------------------- | ----------------------------------- |
| A. No telemetry; user studies only                  | Strongest privacy                        | Small samples; slow                 |
| B. Opt-in, anonymous product events                 | Real usage data                          | Needs a collector; low opt-in rates |
| C. Local metrics page the user can export and share | Data stays local unless the user chooses | Manual                              |

**Recommendation.** C plus A first: a local view of the metrics computed from
the GTM store, and structured user studies. Add B only as a clearly labelled
opt-in, off by default, with no account data, draft text or URLs.

**Unblocks.** Baselines for every metric marked "baseline needed".

**Owner.** Product owner.
