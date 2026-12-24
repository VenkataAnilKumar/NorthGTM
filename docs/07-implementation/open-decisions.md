# NorthGTM open decisions

Status: Draft · Updated: 2026-12-09

Product and technical decisions not yet made. The owner is the product owner
unless stated. When a decision is made, record the choice and date here and
update the affected docs; structural choices also get an ADR in
`docs/architecture/`.

## 1. Where Space GTM settings live

**Question.** Where are a Space's ICP, offer, brand voice and send policy
stored?

**Options.**

- A. GTM SQLite store, keyed by `space_id`: matches the built store; not in
  Workspace Bundles.
- B. YAML files in the Space folder: travel with bundles and Git; need reload
  and validation on read.
- C. A now, with bundle export and import later.

**Recommendation.** C, with a settings schema in `libs/contracts`.

**Unblocks.** Phase 2 Part 2 (built); US-20 to US-23; a per-Space send policy
in place of the request's `send_policy`.

**Decided.** 2026-12-07: C. Settings go in the GTM SQLite store keyed by `space_id`, with a schema in `libs/contracts`; bundle export and import come later. **Status.** Decided.

## 2. Runs created before Space settings

**Question.** Where do runs, accounts and review items without a `space_id`
appear once Spaces scope GTM data?

**Options.**

- A. In every Space: breaks "two Spaces show different accounts".
- B. A "No Space" group with an action to move items into a Space.
- C. Moved into the first Space: assigns data silently.

**Recommendation.** B.

**Unblocks.** Phase 2 Part 2 migration; US-22.

**Decided.** 2026-12-07: B. Items without a Space appear in a "No Space" group with an action to move them into a Space. **Status.** Decided.

## 3. Does everyone land on Home, or only with a GTM Space?

**Question.** Who sees Home as the start page?

**Options.**

- A. Everyone, with **Sessions** in the sidebar.
- B. Only once a GTM Space exists: impossible in Part 1, which ships before
  Space GTM settings.
- C. Everyone, with a "start on" setting.

**Recommendation.** A. Add C's setting only if users ask.

**Unblocks.** Phase 2 Part 1 routing (built); US-16, US-28.

**Decided.** 2026-12-07: A. Everyone lands on Home; Sessions stay in the sidebar. **Status.** Decided.

## 4. What a campaign is

**Question.** What object is a campaign?

**Options.**

- A. A named list of accounts in a Space.
- B. A saved filter over Accounts: needs server-side search first.
- C. A playbook run over a list: mixes who with what to do.

**Recommendation.** A, with playbook runs started for a campaign recorded
against it. "Campaign" never names a Space.

**Unblocks.** Phase 7; Journey 4; US-36.

**Decided.** 2026-12-09: A. A campaign is a named list of accounts in a Space; playbook runs started for it are recorded against it. "Campaign" never names a Space. **Status.** Decided.

## 5. First sending channel and provider

**Question.** How do approved drafts leave NorthGTM first?

**Options.**

- A. Save to the mailbox's drafts folder (IMAP): the person presses send.
- B. SMTP: any provider; app passwords; deliverability on the user.
- C. Gmail API or Microsoft Graph over OAuth: two integrations and app
  review.
- D. An email sending service: cold outreach from a service domain.
- E. LinkedIn: no suitable API; automation breaks its terms.

**Recommendation.** A, then C. Exclude D and E. Before any direct send:
suppression list, unsubscribe line, stop-on-reply, address verification,
bounce handling, per-mailbox daily caps, and a send record tied to the
approval.

**Unblocks.** Phase 5; FR-10, FR-14; US-34, US-35.

**Decided.** 2026-12-09: A, then C. Approved drafts first go to the mailbox's drafts folder over IMAP and the person presses send; Gmail API and Microsoft Graph over OAuth come later. D and E are excluded. Every safeguard listed above ships before any direct send. **Status.** Decided; legal input on email law still needed before C.

## 6. Research tools: search API or browser

**Question.** What gives GTM runs search and browsing? Today they have only
`web_fetch`, and a playbook that requires `search` or `browser` is refused.

**Options.**

- A. A self-hostable metasearch: no vendor key; the user runs it.
- B. A commercial search API with the user's key: better results; paid.
- C. A headless browser only: renders pages; no discovery.
- D. A and C by default, B as an optional provider.

**Recommendation.** D. Every opened page is a source; unopened search
results can't be cited. Ship with robots.txt rules and per-site rate limits.

**Unblocks.** Phase 3; FR-8; US-05.

**Decided.** 2026-12-09: D. A self-hosted metasearch and a headless browser by default; a commercial search API is an optional provider with the user's own key. Only opened pages can be cited, and every fetch follows robots.txt and a per-site rate limit. **Status.** Decided.

## 7. Data providers and enrichment

**Question.** Where do contact data and buying signals come from?

**Options.**

- A. Public web only.
- B. Optional providers through MCP connectors, with the user's key.
- C. One bundled provider: lock-in and cost.

**Recommendation.** A by default, B as connector presets. Provider data is a
source with retrieval time; the claim rules don't change.

**Unblocks.** Phases 3 and 6; FR-8 signals, FR-9; US-06.

**Decided.** 2026-12-09: A by default, B as connector presets. Research uses the public web; data providers are optional connectors with the user's own key, and nothing is bundled. Provider data is a source with a retrieval time, under the same claim rules. **Status.** Decided.

## 8. First CRM integration target

**Question.** Which CRM does NorthGTM import from first?

**Options.**

- A. CSV only: works with every CRM export; no write-back.
- B. HubSpot: common with founders and small teams; OAuth app.
- C. Salesforce: larger teams; higher setup cost.
- D. A self-hosted open-source CRM: small share of target users.

**Recommendation.** A in Phase 3, then B in Phase 6. Read-only first;
write-back after sending is stable.

**Unblocks.** Phase 6; FR-9; US-07, US-24.

**Decided.** 2026-12-09: A in Phase 3, then B in Phase 6. CSV import first; HubSpot read-only import next; write-back only after sending is stable. **Status.** Decided.

## 9. License

**Question.** What licence does NorthGTM ship under? `LICENSE` and file
headers are Apache 2.0 today; the owner intends a NorthGTM licence. Code
already distributed under Apache 2.0 stays available under it, and its
notices must be kept.

**Options.**

- A. Keep Apache 2.0.
- B. A NorthGTM licence for new code, Apache 2.0 for existing code: two
  licences in one repository.
- C. One custom licence for everything: not possible for code received under
  Apache 2.0 without keeping its terms.

**Recommendation.** Keep Apache 2.0 until a lawyer reviews the plan. Update
the README, file headers and docs together when decided.

**Unblocks.** First release; contributor guide; business model.

**Decided.** 2026-12-09: A. NorthGTM stays under Apache 2.0, and its notices are kept. A different licence needs a lawyer's review first. **Status.** Decided.

## 10. Desktop packaging approach

**Question.** How do the GTM libraries get into the desktop app?
`electron-builder.json` includes `libs/`, but no packaged build has run a
playbook.

**Options.**

- A. Copy `libs/` source and install at first launch: fails offline.
- B. Build wheels and install them into the prebuilt Python 3.11 runtime at
  build time.
- C. Wait for ADR phase D: blocks the release on a high-risk move.

**Recommendation.** B, verified on Windows, macOS and Linux, with a smoke test
that starts the packaged Brain and calls `GET /gtm/playbooks`.

**Unblocks.** Phase 0 exit; first release.

**Decided.** 2026-12-09: B. Wheels built at build time and installed into the bundled Python 3.11 runtime, verified on Windows, macOS and Linux with the smoke test above. **Status.** Decided. [ADR 0015](../architecture/0015-installers.md) copies the libraries' source beside the Brain instead of building wheels, and tests more than this.

## 11. First target segment

**Question.** Who is the first release for?

**Options.**

- A. Founders and small B2B sales teams who research and write their own
  outreach.
- B. SDR teams at mid-market companies: need CRM, sending and team review
  first.
- C. Agencies doing outbound for clients: will push for autonomous sending.

**Recommendation.** A, as in the
[positioning statement](../02-product/product-overview.md). Revisit after
measuring first-run completion and approval rate.

**Unblocks.** Phase 2 onboarding copy and empty states; decision 8; metric
targets.

**Decided.** 2026-12-07: A. Founders and small B2B sales teams who research and write their own outreach. **Status.** Decided.

## 12. How to measure success in a local-first product

**Question.** How are the [success metrics](../04-specs/prd.md#success-metrics)
collected without default telemetry?

**Options.**

- A. User studies only.
- B. Opt-in anonymous product events: needs a collector.
- C. A local metrics view computed from the GTM store, which the user can
  export and share.

**Recommendation.** C plus A. Add B only as an opt-in, off by default, with
no account data, draft text or URLs.

**Unblocks.** Baselines for every metric in the PRD.

**Decided.** 2026-12-09: C plus A. A local metrics view the user can export and share, plus user studies. Anonymous events only ever as an opt-in, off by default, with no account data, draft text or URLs. **Status.** Decided.

## 13. Business model

**Question.** How does NorthGTM make money, and what happens to the app's
calls to credit and subscription endpoints that `server/` doesn't serve?

**Options.**

- A. Free, local-first, open source for now; remove the credit and
  subscription calls.
- B. Keep the calls for a planned paid tier.
- C. Decide later.

**Decided.** 2026-12-09: A. NorthGTM is free for now; the app stops calling
the credit and subscription endpoints (review log issue 37). Pricing is
revisited later as a new decision. **Status.** Decided.
