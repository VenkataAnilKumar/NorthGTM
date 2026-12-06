# Product documentation review

Status: Current · Updated: 2026-12-06

A review of NorthGTM's product documents judged only as the documentation of a
GTM agent platform. Three reviewers read the document set in parallel:
strategy and market, requirements and design, and trust, technical and
guides. Claims about code were checked against the repository; the most
serious ones were rechecked by hand. No document was changed by the review.

## Verdict

The documents are honest and precise about what is built. Status labels,
exact code references and the [review log](review-log.md) are unusually
strong. They are not yet enough to ship a GTM product:

1. **Contradictions between documents** on target user, model support, the
   Analyst phase and phase order.
2. **No go-to-market plan for NorthGTM itself:** positioning statement, launch,
   pricing, north-star metric, risk register.
3. **No compliance, sending-safety or data-protection requirements**, although
   users already copy approved drafts and send them.
4. **"Supported" means "cites an opened page", not "the page says this".** The
   core differentiator needs a stronger definition and a quality measure.
5. **Trust documents are missing:** threat model, retention and deletion,
   model-provider data use, outreach compliance.
6. **One security issue in code** (below), found while checking the security
   guide.

## Security issue found in code

The platform server publishes port 3001 on every network interface
(`server/docker-compose.yml`). `POST /api/v1/user/auto-login` needs no
credentials and returns a token for the most recent user
(`server/app/domains/user/api/login_controller.py`). The provider response
model `ProviderOut` inherits `api_key` from `ProviderIn`
(`server/app/model/provider/provider.py`), and `.env.example` sets
`secret_key=postgres`. Together these likely let anyone on the same network
read stored model API keys. **Fix in code:** bind 3001 to `127.0.0.1`, drop
`api_key` from `ProviderOut`, and require a generated `secret_key`.

## Findings by theme

Severity: **H** high, **M** medium, **L** low. IDs refer to the reviewer
reports: S (strategy), R (requirements and design), T (trust and guides).

### 1. Contradictions and stale statements

| ID                           | Sev | Where                                                            | Finding                                                                                                                     | Fix                                                                                          |
| ---------------------------- | --- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| S-1, R-32, S-16              | H   | Product overview, README, product definition, PRD, decision 11   | Target user differs: "revenue, marketing, sales and RevOps teams" vs founder-led small B2B; PRD has 4 personas, stories 6.  | One positioning statement for the first segment, reused everywhere; six personas in the PRD. |
| S-2                          | H   | Product overview (Current)                                       | Describes the GTM-first app as live; Home and GTM Sessions are Planned.                                                     | Future tense or Planned labels.                                                              |
| S-3, R-28                    | H   | Competitive landscape, market assessment, features and UI        | Say GTM runs need a local model; code accepts the user's own cloud key. Model counts disagree (20+ vs 23; 4 vs 5 local).    | One wording and count everywhere.                                                            |
| S-4, R-22                    | H   | Roadmap Phase 2 and 8, PRD FR-6, product definition, feature map | Analyst role placed in three phases.                                                                                        | Phase 8 only.                                                                                |
| S-5, R-20, R-21              | H   | Feature map, roadmap, PRD milestones                             | Recommended order puts research depth before the first release; PRD milestones use old placement; MCP server unphased.      | Align to the roadmap or record a decision.                                                   |
| R-9, R-19                    | M   | PRD, user stories, roadmap                                       | P0–P2 priorities collide with phase labels "P2"; first-release scope includes P1 stories.                                   | "Ph" for phases, "P" for priority; one source of truth for scope.                            |
| S-11, S-20, R-8              | M   | Overview roadmap, roadmap Phase 3, features and UI §8, US-05     | Stale: CRM and digest placement; "browser and search requirements" (now `web_fetch`).                                       | Update.                                                                                      |
| T-15, T-16, T-21, R-29, R-30 | L   | Glossary, approval policy, roadmap, stories                      | "Recipient not human owned" hyphen; Source and Unknown definitions predate non-web sources being dropped; "Signals column". | Update wording.                                                                              |

### 2. Wrong or overstated "Built" claims

| ID         | Sev | Where                                   | Finding                                                                                                                                     | Fix                                                                                     |
| ---------- | --- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| T-1, T-13  | H   | Approval policy, security guide, README | "No code path sends" is true for GTM runs only; Session connectors (Gmail, LinkedIn, Slack) can send.                                       | Scope to GTM runs and `/gtm`; describe how Session connectors are gated.                |
| R-5        | H   | US-17, PRD FR-1                         | New playbooks "without a release" is false: the runner accepts only research → draft.                                                       | Restate; add a general step runner as a Phase 4 prerequisite.                           |
| R-7        | M   | PRD FR-13, glossary, roadmap            | "GTM never imports CAMEL": `backend/app/gtm/service.py` does; the import contract covers `libs/` only.                                      | Move model construction behind the engine and extend the contract, or narrow the claim. |
| R-16, T-8  | M   | US-04, features and UI §5.2, API ref    | Accounts and Review are built from the newest 200 items; older ones disappear silently.                                                     | Document the limit; plan a server-side query.                                           |
| S-9, R-14  | M   | Feature map, PRD FR-3                   | "Ahead of market" ignores open-source tools; area 23 Built though packaging is untested; FR-3 Built with a typed, unauthenticated reviewer. | Qualify; mark Partial.                                                                  |
| R-17, R-18 | M   | Features and UI §7, PRD                 | Stop, replay and resume apply to Sessions, not GTM runs; "desktop and web" though GTM is desktop-only.                                      | Scope the claims; add GTM run cancel, timeout and concurrency requirements.             |
| R-26, R-27 | L   | US-01, US-32                            | Contact title and email are optional; GTM uses the default model first.                                                                     | Fix acceptance criteria.                                                                |

### 3. Evidence quality

| ID              | Sev | Finding                                                                                                                                                      | Fix                                                                                                                                |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| R-4, S-8        | H   | "Supported" only means the claim lists an opened source. A wrong fact pinned to a real page still shows Supported; the "100% catch rate" metric is circular. | Require a quoted excerpt per claim checked against fetched text, or rename to "Source opened"; add a sampled claim-accuracy audit. |
| S-7             | H   | The advantage is framed against chat assistants that "don't cite"; research modes do cite. The real difference is enforcement and the audit record.          | Reword the positioning; add research-mode assistants to the comparison and test E2.                                                |
| T-4             | M   | Prompt injection from fetched pages can steer GET requests to attacker hosts (leaking inputs) and plant false "Supported" claims.                            | Threat model section and mitigations.                                                                                              |
| T-5, T-11, R-25 | M   | Source title and time are written by the model; opened pages are not saved; provenance lacks model identity and Space settings version.                      | State the limits; add page snapshots, model identity and settings version to provenance.                                           |
| R-12            | M   | "Runs end to end with a local model" has no reference model, fixtures or pass threshold.                                                                     | Define an eval set and thresholds.                                                                                                 |

### 4. Requirements a GTM platform needs

| ID                   | Sev | Finding                                                                                                                                                                | Fix                                                                                                   |
| -------------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| R-1, T-3             | H   | No requirements for opt-out, suppression, unsubscribe, CAN-SPAM, GDPR (lawful basis, Art. 14, erasure), PECR, CASL or the EU AI Act.                                   | Compliance and data-protection requirements; Phase 5 exit criteria; an outreach compliance guide now. |
| R-2, S-14            | H   | PRD has no goals, success metrics, north star or non-goals.                                                                                                            | Add them, with local measurement (decision 12).                                                       |
| R-3, S-6, R-13, S-18 | H   | Sending, CRM and signals requirements are one line each. Sequences are planned without stop-on-reply or unsubscribe detection; no email verification or bounce checks. | Split into requirements with acceptance criteria; gate sequences on reply detection.                  |
| R-6                  | H   | Non-functional requirements omit performance, cost per run, reliability, scale, retention, WCAG AA and right-to-left.                                                  | Add measurable rows.                                                                                  |
| R-10, R-11           | M   | Stories with no requirement (Accounts, model setup); no screen specs for library, import, campaign, send and signals screens.                                          | Add requirements; extend the UI build plan per phase.                                                 |
| R-15                 | M   | Unclear whether pending drafts are re-checked when a Space's send policy changes.                                                                                      | Decide and state it.                                                                                  |
| R-23                 | M   | Accessibility gaps: focus after decisions, live region for run state, blocked reason on a disabled button.                                                             | Specify in the UI build plan.                                                                         |
| R-24                 | M   | Glossary lacks Campaign, Signal, Home, Offer, Persona and the input name mapping (Offer ↔ `angle`).                                                                    | Add rows.                                                                                             |

### 5. Strategy and go-to-market

| ID                           | Sev | Finding                                                                                                                                                                                                                        | Fix                                                                                              |
| ---------------------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| S-26                         | H   | No launch plan, segment definition, pricing and packaging, metrics spec, single risk register, interview log, or messaging against the top alternatives.                                                                       | Write them, starting with launch plan, segment and risk register.                                |
| S-12                         | H   | Licence is undecided but positioning relies on "open source".                                                                                                                                                                  | Decide before release (decision 9).                                                              |
| S-13                         | M   | Business model contradicts itself and ignores existing account credits and subscriptions in the app.                                                                                                                           | Reconcile; write pricing and packaging.                                                          |
| S-15, S-19                   | M   | Discovery tests E1–E8 do not gate the roadmap; decisions and phases have no dates, owners or sizing.                                                                                                                           | Discovery gate before first-release scope is frozen; decide-by dates.                            |
| S-10, S-17, S-23, S-24, S-25 | M–L | Capabilities mapped to phases that don't deliver them; regulated segment needs SSO and audit export with no phase; customer analytics mixed with product metrics; comparison set incomplete; facts need "last verified" dates. | Correct the mapping; add an enterprise-readiness track or drop the segment; refresh market docs. |

### 6. Trust, guides and API

| ID                    | Sev | Finding                                                                                                                                                                | Fix                                                |
| --------------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| T-2, T-12             | H   | Security guide is stale on the local server (password, `secret_key`, port 3001, auto-login, plaintext keys); getting started misses first launch and server hardening. | Rewrite; fix the code issue above.                 |
| T-6                   | M   | Deletion steps miss SQLite WAL files, the Postgres volume and chat history; no per-contact erasure or retention period.                                                | Retention and deletion section.                    |
| T-7, T-8              | M   | API reference: auth works only inside the desktop app (curl example cannot run); missing 403 and 503 errors; no versioning, limits or pagination.                      | Correct auth, errors and limits.                   |
| T-9, T-10             | M   | No model-provider data-use guidance (training, retention, DPA, region); no robots.txt, throttling or site-terms guidance for research.                                 | Add guidance; mark robots and rate limits Planned. |
| T-14                  | M   | `SECURITY.md` has no agent or GTM scope.                                                                                                                               | Add scope and links.                               |
| T-17–T-20, T-22, T-23 | L   | Small accuracy issues: model capabilities link applies to Sessions only; "read-only" should be "GET only"; log path missing; review log lists not updated.             | Fix.                                               |

## Missing documents

| Document                                  | Area              | Priority       |
| ----------------------------------------- | ----------------- | -------------- |
| Outreach compliance guide                 | Guides            | Now            |
| Threat model                              | 06 Technical      | Now            |
| Data flow and data inventory              | 06 Technical      | Now            |
| Retention and deletion                    | Guides            | Now            |
| Local server hardening checklist          | Guides            | Now            |
| Positioning and first-segment definition  | 02 Product        | Before release |
| Launch plan                               | 02 Product        | Before release |
| Pricing and packaging                     | 02 Product        | Before release |
| Metrics and event specification           | 02 Product        | Before release |
| Risk register                             | 07 Implementation | Before release |
| Model-provider data use                   | Guides            | Before release |
| Audit trail specification                 | 06 Technical      | Before release |
| Secrets management                        | 06 Technical      | Before release |
| Sending and deliverability readiness spec | 04 Specs          | Before Phase 5 |
| Responsible web research policy           | 06 Technical      | Before Phase 3 |
| Playbook authoring guide (general runner) | 06 Technical      | Before Phase 4 |
| Discovery interview log                   | 03 Market         | Ongoing        |

## What is strong

- Honest Built, Partial and Planned labels, a "code wins" rule and a review
  log of every mismatch.
- Exact code references, error strings, defaults and test files in the
  technical documents; spot checks matched.
- A clear differentiator stated consistently: citations limited to opened
  pages, approval blocked on failing checks, local-first, bring your own model.
- Sourced, hedged market research with testable hypotheses (E1–E8).
- A UI build plan that follows the design system and terminology contract,
  with states, primitives, i18n keys and validation per part.
- Decision records with options, recommendation and what each unblocks.

## Recommended actions

1. **Fix the security issue in code** and rewrite the local-server section of
   the security guide.
2. **One consistency pass** across overview, PRD, roadmap, feature map, market
   documents and stories: target user, model support, Analyst phase, phase
   order and labels, wrong Built claims.
3. **Compliance and sending safety:** outreach compliance guide now;
   requirements and Phase 5 exit criteria for suppression, unsubscribe,
   stop-on-reply, verification, bounces, caps and retention.
4. **Make the PRD testable:** goals, north star, non-goals, measurable
   non-functional requirements and an agent-quality eval set.
5. **Strengthen evidence:** excerpt-checked claims or a renamed status, a
   claim-accuracy audit, page snapshots and fuller provenance; positioning
   around enforcement and audit.
6. **Close decisions 1–4, 9 and 11 with dates**, then write the positioning,
   launch, pricing and risk documents.
