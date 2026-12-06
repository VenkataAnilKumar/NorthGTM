# NorthGTM user stories

Status: Draft · Updated: 2026-12-06

This document lists NorthGTM's user stories with acceptance criteria, priority
and status, linked to the [PRD](./prd.md) requirement each one serves.
Personas are defined in the
[product definition](../02-product/product-definition.md#personas-and-jobs-to-be-done).
Status follows the PRD: **Built** (in the code on the development branch,
with tests, not released), **Partial** (the gap is stated), **Planned**.

Priority:

- **P0:** the first release cannot ship without it.
- **P1:** next after the first release, or a fast follow.
- **P2:** later; documented so today's design does not block it.

Visible wording follows the [terminology contract](../product-terminology.md):
Space, Session, Task. A **run** is one playbook execution, not a Session.

## Summary

| ID    | Area       | Story (short)                                   | Priority | Status  | PRD             |
| ----- | ---------- | ----------------------------------------------- | -------- | ------- | --------------- |
| US-01 | Research   | Research an account from its website            | P0       | Built   | [FR-1], [FR-8]  |
| US-02 | Research   | Every claim cites an opened source              | P0       | Built   | [FR-2]          |
| US-03 | Research   | See what could not be found                     | P0       | Built   | [FR-2]          |
| US-04 | Research   | See all researched accounts and their state     | P0       | Built   | —               |
| US-05 | Research   | Research with search and a browser              | P1       | Planned | [FR-8]          |
| US-06 | Research   | See buying signals                              | P1       | Planned | [FR-8]          |
| US-07 | Research   | Import accounts from CSV or a CRM               | P1       | Planned | [FR-9]          |
| US-08 | Research   | Re-run research and see earlier runs            | P2       | Planned | —               |
| US-09 | Review     | Approve a draft with my name                    | P0       | Built   | [FR-3]          |
| US-10 | Review     | Approval blocked while a check fails            | P0       | Built   | [FR-2], [FR-3]  |
| US-11 | Review     | Reject a draft with a reason                    | P0       | Built   | [FR-3]          |
| US-12 | Review     | See the evidence behind a draft                 | P0       | Built   | [FR-3]          |
| US-13 | Review     | See past decisions with who, when and why       | P1       | Built   | [FR-3]          |
| US-14 | Review     | Edit a draft before approving                   | P1       | Planned | [FR-3]          |
| US-15 | Review     | Reviewer identity from the signed-in user       | P2       | Planned | [FR-3]          |
| US-16 | Home       | Open the app on the work that needs me          | P0       | Planned | [FR-4]          |
| US-17 | Playbooks  | Add a playbook as a file without code changes   | P1       | Built   | [FR-1]          |
| US-18 | Playbooks  | Browse and start playbooks from a library       | P1       | Planned | [FR-1]          |
| US-19 | Playbooks  | Run a competitive battlecard playbook           | P1       | Planned | [FR-1]          |
| US-20 | Space      | Set ICP and offer once per Space                | P0       | Planned | [FR-5]          |
| US-21 | Space      | Set a send policy per Space                     | P0       | Partial | [FR-5], [FR-2]  |
| US-22 | Space      | Keep each Space's accounts and reviews separate | P0       | Planned | [FR-5]          |
| US-23 | Space      | Set a brand voice per Space                     | P1       | Planned | [FR-5]          |
| US-24 | Space      | Connect a CRM and mailbox to a Space            | P1       | Planned | [FR-9]          |
| US-25 | Sessions   | Start a Session for an account                  | P1       | Planned | [FR-6]          |
| US-26 | Sessions   | Continue an account's Session later             | P1       | Planned | [FR-6]          |
| US-27 | Sessions   | Add Researcher, Writer or Analyst to a Session  | P1       | Planned | [FR-6]          |
| US-28 | Sessions   | Keep open-ended Sessions available              | P0       | Built   | [FR-4], [FR-6]  |
| US-29 | Sessions   | See which role produced each output             | P2       | Planned | —               |
| US-30 | Onboarding | Reach a first draft from first launch           | P0       | Planned | [FR-7]          |
| US-31 | Onboarding | Every empty view says what to do next           | P0       | Planned | [FR-7]          |
| US-32 | Models     | Use my own model, cloud or local                | P0       | Partial | —               |
| US-33 | Models     | Be told clearly when no model is set up         | P0       | Built   | —               |
| US-34 | Sending    | Send an approved draft through my mailbox       | P1       | Planned | [FR-10]         |
| US-35 | Sending    | Never send an unapproved or failing draft       | P0       | Partial | [FR-10]         |
| US-36 | Campaigns  | Research and draft for a list of accounts       | P1       | Planned | [FR-6]          |
| US-37 | Analyst    | Get a weekly pipeline digest                    | P2       | Planned | [FR-1], [FR-11] |
| US-38 | Automation | Start runs on a schedule or a signal            | P2       | Planned | [FR-11]         |

## Research

### US-01: Research an account from its website

- **Persona:** SDR / BDR, founder-led sales
- **Story:** As an SDR, I want to enter a company website and a contact and
  get a research brief and an email draft, so that I start from evidence
  instead of a blank page.
- **Priority / status:** P0 · Built
- **PRD:** [FR-1], [FR-8]
- **Acceptance criteria:**
  - [x] The Research account dialog requires company website, who to write
        to, contact name, title, email and seniority; offer is optional.
  - [x] The website is normalised to a domain (`https://www.acme.example/` →
        `acme.example`).
  - [x] **Start research** returns at once; the account shows **Researching**
        and updates without a reload.
  - [x] A completed run produces a research brief and a draft in Review.
  - [x] A failed step stops the run with the step and reason, and creates no
        review item.
  - [x] The dialog states that nothing is sent.

### US-02: Every claim cites an opened source

- **Persona:** SDR / BDR, reviewer
- **Story:** As an SDR, I want every claim in the brief to cite a page the
  agent actually opened, so that I can check it before I put my name on it.
- **Priority / status:** P0 · Built
- **PRD:** [FR-2]
- **Acceptance criteria:**
  - [x] Each claim is tagged **Supported** or **No source**.
  - [x] Each source shows kind, title, link and retrieval time; only `http`
        and `https` links are clickable.
  - [x] A cited page that was not opened during the run is removed and
        recorded as an unknown.

### US-03: See what could not be found

- **Persona:** SDR / BDR, AE
- **Story:** As an AE, I want the brief to list what the agent looked for and
  could not establish, so that I know what to ask on a call instead of
  trusting a guess.
- **Priority / status:** P0 · Built
- **PRD:** [FR-2]
- **Acceptance criteria:**
  - [x] The account page lists unknowns with what was sought and why it is
        unknown.
  - [x] Unknowns never appear as claims in the draft.

### US-04: See all researched accounts and their state

- **Persona:** SDR / BDR
- **Story:** As an SDR, I want one list of every company I researched with
  its latest state, so that I can pick up where I left off.
- **Priority / status:** P0 · Built (global; Space scoping is US-22)
- **PRD:** none; see [PRD §3](./prd.md#3-information-architecture)
- **Acceptance criteria:**
  - [x] One row per domain from its newest run, with status, claims, unknowns
        and last run time.
  - [x] Loading, empty, error with **Try again**, and auto-refresh every
        3 seconds while a run is researching.
  - [ ] **Planned:** search, filter and sort.

### US-05: Research with search and a browser

- **Persona:** SDR / BDR
- **Story:** As an SDR, I want the Researcher to search the web and browse
  pages, not only fetch the URL I give it, so that the brief covers news,
  hiring and pages beyond the home page.
- **Priority / status:** P1 · Planned
- **PRD:** [FR-8]
- **Acceptance criteria:**
  - [ ] The playbook's `browser` and `search` requirements are met.
  - [ ] Every page opened through search or the browser is recorded as a
        source with retrieval time.
  - [ ] Search results that were not opened cannot be cited.
  - [ ] Private and internal addresses are still refused.

### US-06: See buying signals

- **Persona:** SDR / BDR, founder-led sales
- **Story:** As a founder, I want to see hiring, funding and launch signals
  for an account, so that I reach out when there is a reason.
- **Priority / status:** P1 · Planned (the Signals column counts sources
  today)
- **PRD:** [FR-8]
- **Acceptance criteria:**
  - [ ] Runs record signals separately from claims, each with a source.
  - [ ] The Signals column counts signals, not sources.

### US-07: Import accounts from CSV or a CRM

- **Persona:** RevOps / admin, SDR / BDR
- **Story:** As an SDR, I want to import a list of accounts, so that I do not
  type each website by hand.
- **Priority / status:** P1 · Planned
- **PRD:** [FR-9]
- **Acceptance criteria:**
  - [ ] A CSV with a domain column imports into the active Space; invalid rows
        are listed with a reason and skipped.
  - [ ] Duplicate domains are merged, not doubled.
  - [ ] CRM import uses a connector set up for the Space; failed
        authentication shows a recovery step.

### US-08: Re-run research and see earlier runs

- **Persona:** AE
- **Story:** As an AE, I want to re-run research for an account and see
  earlier runs, so that I can compare what changed.
- **Priority / status:** P2 · Planned
- **PRD:** none; see [account page](../05-design/product-features-and-ui.md#54-account-page)
- **Acceptance criteria:**
  - [ ] The account page lists earlier runs with time and status.
  - [ ] Re-run uses the same inputs and the Space's current settings.

## Review

### US-09: Approve a draft with my name

- **Persona:** Reviewer / manager
- **Story:** As a reviewer, I want to approve a draft with my name attached,
  so that there is a record of who decided.
- **Priority / status:** P0 · Built
- **PRD:** [FR-3]
- **Acceptance criteria:**
  - [x] **Reviewing as** is required before any decision and is remembered on
        this device.
  - [x] Approve records the reviewer name and time; decisions are final.
  - [x] Approving does not send anything, and the UI says so.

### US-10: Approval blocked while a check fails

- **Persona:** Reviewer / manager
- **Story:** As a reviewer, I want approval blocked while any check fails, so
  that an uncited or off-policy draft cannot go out by mistake.
- **Priority / status:** P0 · Built
- **PRD:** [FR-2], [FR-3]
- **Acceptance criteria:**
  - [x] Checks: claims cited, no banned phrases, merge fields filled,
        recipient not human-owned, length.
  - [x] Approve is disabled while any check fails, with the reason announced
        to screen readers.
  - [x] The Brain rejects an approval request for a failing draft (409), not
        only the UI.

### US-11: Reject a draft with a reason

- **Persona:** Reviewer / manager
- **Story:** As a reviewer, I want to reject a draft with a reason, so that the
  writer of the next draft (person or agent) knows what was wrong.
- **Priority / status:** P0 · Built
- **PRD:** [FR-3]
- **Acceptance criteria:**
  - [x] Reject requires a reason.
  - [x] Rejected items show who, when and the reason.

### US-12: See the evidence behind a draft

- **Persona:** Reviewer / manager
- **Story:** As a reviewer, I want the research brief next to the draft, so
  that I can check claims without leaving Review.
- **Priority / status:** P0 · Built
- **PRD:** [FR-3]
- **Acceptance criteria:**
  - [x] **Evidence** expands to the brief the draft relied on.
  - [x] The draft lists the claims it used.

### US-13: See past decisions with who, when and why

- **Persona:** Reviewer / manager
- **Story:** As a manager, I want to filter approved and rejected drafts, so
  that I can see what the team decided and why.
- **Priority / status:** P1 · Built
- **PRD:** [FR-3]
- **Acceptance criteria:**
  - [x] Pending, Approved and Rejected filters.
  - [x] The queue refreshes every 10 seconds while open.

### US-14: Edit a draft before approving

- **Persona:** SDR / BDR, reviewer
- **Story:** As an SDR, I want to edit a draft before approving it, so that I
  can fix wording without rejecting and re-running.
- **Priority / status:** P1 · Planned
- **PRD:** [FR-3]
- **Acceptance criteria:**
  - [ ] Checks re-run on the edited text before Approve is enabled.
  - [ ] The record keeps the original and edited text and who edited.
  - [ ] A new factual claim typed by a person is marked as added by that
        person, not as cited evidence.

### US-15: Reviewer identity from the signed-in user

- **Persona:** Reviewer / manager
- **Story:** As a manager, I want decisions tied to the signed-in user, so
  that a typed name cannot be faked.
- **Priority / status:** P2 · Planned
- **PRD:** [FR-3]
- **Acceptance criteria:**
  - [ ] The reviewer name comes from the signed-in account when one exists.
  - [ ] Local use without an account still works with a typed name.

## Home

### US-16: Open the app on the work that needs me

- **Persona:** Founder-led sales, SDR / BDR
- **Story:** As a founder, I want the app to open on drafts waiting for
  review and research in progress, so that I see what needs me without
  navigating.
- **Priority / status:** P0 · Planned
- **PRD:** [FR-4]; [UI build plan, Part 1](../05-design/ui-build-plan.md#part-1-home)
- **Acceptance criteria:**
  - [ ] A fresh start opens on Home (`/gtm?view=home`).
  - [ ] Home shows Needs review, Researching and Recent accounts, at most
        5 rows each, with links to the full views.
  - [ ] Each section loads and fails on its own; a failed section shows
        **Try again** and the rest of Home works.
  - [ ] The sidebar shows the pending Review count with an accessible label.
  - [ ] Existing Session routes and `new-project` keep working.

## Playbooks

### US-17: Add a playbook as a file without code changes

- **Persona:** RevOps / admin
- **Story:** As an admin, I want to add a playbook by adding a YAML file, so
  that new workflows do not need a release.
- **Priority / status:** P1 · Built
- **PRD:** [FR-1]
- **Acceptance criteria:**
  - [x] Playbooks are discovered from `content/playbooks/` without a
        hard-coded list.
  - [x] Playbooks are validated against the playbook schema.
  - [x] The only allowed send policy is `human_approval`.
  - [x] Every run records the agent and prompt version for each output.

### US-18: Browse and start playbooks from a library

- **Persona:** Founder-led sales, PMM
- **Story:** As a PMM, I want a list of playbooks with what each produces, so
  that I can pick the right one.
- **Priority / status:** P1 · Planned
- **PRD:** [FR-1]
- **Acceptance criteria:**
  - [ ] Playbooks view lists name, description, inputs and outputs.
  - [ ] Starting a playbook opens a form built from its inputs.
  - [ ] Planned playbooks are not shown as available.

### US-19: Run a competitive battlecard playbook

- **Persona:** PMM
- **Story:** As a PMM, I want a cited battlecard for a competitor, so that
  sales has current, checkable objection handling.
- **Priority / status:** P1 · Planned
- **PRD:** [FR-1]
- **Acceptance criteria:**
  - [ ] Every competitive claim cites an opened source.
  - [ ] The battlecard goes to Review before it is shared.
  - [ ] It runs end to end with a local model.

## Space setup

### US-20: Set ICP and offer once per Space

- **Persona:** RevOps / admin, founder-led sales
- **Story:** As an admin, I want to set who we write to and what we offer once
  per Space, so that every run starts from the same target.
- **Priority / status:** P0 · Planned
- **PRD:** [FR-5]; [UI build plan, Part 2](../05-design/ui-build-plan.md#part-2-space-as-a-gtm-workspace)
- **Acceptance criteria:**
  - [ ] The Space has a **GTM** tab with persona, target companies and offer.
  - [ ] The Research account dialog opens with the Space's persona and offer
        filled in.
  - [ ] Unsaved changes are kept on save error and warned about when leaving.

### US-21: Set a send policy per Space

- **Persona:** RevOps / admin
- **Story:** As an admin, I want to set the word limit, banned phrases and the
  seniority reserved for people per Space, so that drafts follow our rules.
- **Priority / status:** P0 · Partial (checks apply a send policy and the run
  API accepts one; nothing sets it from a Space yet)
- **PRD:** [FR-5], [FR-2]
- **Acceptance criteria:**
  - [x] Draft checks apply word limit, banned phrases and human-owned
        seniority (defaults: 90 words, none, VP).
  - [ ] The policy is saved per Space and applied to every run in it.
  - [ ] A banned phrase set in a Space produces a failed **No banned
        phrases** check and blocks approval.
  - [ ] Word limit accepts whole numbers from 10 to 500 only.

### US-22: Keep each Space's accounts and reviews separate

- **Persona:** RevOps / admin, founder-led sales
- **Story:** As a founder selling to two segments, I want each Space to have
  its own accounts, runs and review items, so that work does not mix.
- **Priority / status:** P0 · Planned
- **PRD:** [FR-5]
- **Acceptance criteria:**
  - [ ] Runs and review items record `space_id`.
  - [ ] Two Spaces show different accounts and review items.
  - [ ] Runs created before this change are handled as decided in
        [open decision 2](../07-implementation/open-decisions.md).

### US-23: Set a brand voice per Space

- **Persona:** PMM, founder-led sales
- **Story:** As a PMM, I want to set tone, preferred words and an example
  email, so that drafts sound like us.
- **Priority / status:** P1 · Planned
- **PRD:** [FR-5]
- **Acceptance criteria:**
  - [ ] The Writer receives the brand voice as instructions.
  - [ ] The run records the new prompt version.

### US-24: Connect a CRM and mailbox to a Space

- **Persona:** RevOps / admin
- **Story:** As an admin, I want to connect our CRM and a mailbox to a Space,
  so that accounts come in and approved drafts can go out from the right
  place.
- **Priority / status:** P1 · Planned
- **PRD:** [FR-9]
- **Acceptance criteria:**
  - [ ] Connections are set up through the existing Connectors page.
  - [ ] Secrets stay in encrypted per-Space storage and are never logged.
  - [ ] The GTM tab shows each connection's state and a recovery step when
        authentication fails.

## Sessions with agent roles

### US-25: Start a Session for an account

- **Persona:** AE
- **Story:** As an AE, I want to start a Session from an account page with the
  brief already attached, so that I can ask follow-up questions from the
  cited evidence.
- **Priority / status:** P1 · Planned
- **PRD:** [FR-6]; [UI build plan, Part 3](../05-design/ui-build-plan.md#part-3-sessions-with-gtm-framing-and-agent-roles)
- **Acceptance criteria:**
  - [ ] **Open session** on the account page creates a Session linked to the
        account.
  - [ ] The first message carries the account's brief as context.
  - [ ] The Session header shows the account label.
  - [ ] Session identifiers (`Project`, `project_id`) are not renamed or
        aliased.

### US-26: Continue an account's Session later

- **Persona:** AE
- **Story:** As an AE, I want to reopen earlier Sessions from the account
  page, so that work on an account stays together.
- **Priority / status:** P1 · Planned
- **PRD:** [FR-6]
- **Acceptance criteria:**
  - [ ] The **Open session** menu lists earlier Sessions for the account.
  - [ ] The Session list shows the account label.
  - [ ] If the link fails to save, the Session still opens and a toast says
        so.

### US-27: Add Researcher, Writer or Analyst to a Session

- **Persona:** AE, PMM, RevOps / admin
- **Story:** As a PMM, I want to add a Researcher or Writer to a Session with
  the right tools already chosen, so that I do not configure workers by hand.
- **Priority / status:** P1 · Planned
- **PRD:** [FR-6]
- **Acceptance criteria:**
  - [ ] The existing **Add worker** dialog offers the three presets.
  - [ ] Researcher: browser, search and fetch; Writer: documents; Analyst:
        terminal and files.
  - [ ] Presets create ordinary custom workers; no new worker type.

### US-28: Keep open-ended Sessions available

- **Persona:** RevOps / admin, AE
- **Story:** As a RevOps analyst, I want open-ended Sessions to stay one click
  away, so that I can still use the agent platform for ad-hoc work.
- **Priority / status:** P0 · Built (must stay true after Home ships)
- **PRD:** [FR-4], [FR-6]
- **Acceptance criteria:**
  - [x] Sessions, Dev mode and Information density work as today.
  - [ ] **Sessions** is in the GTM-first sidebar.

### US-29: See which role produced each output

- **Persona:** Reviewer / manager
- **Story:** As a reviewer, I want to see that the Researcher wrote the brief
  and the Writer wrote the draft, so that I know where to look when something
  is wrong.
- **Priority / status:** P2 · Planned (the run records agent and prompt
  version; the UI does not show the role)
- **PRD:** none; see [account page](../05-design/product-features-and-ui.md#54-account-page)
- **Acceptance criteria:**
  - [ ] The account page and Review show the role name, not the agent id.

## Onboarding

### US-30: Reach a first draft from first launch

- **Persona:** Founder-led sales
- **Story:** As a new user, I want to be guided to a model, a GTM Space and a
  first researched account, so that I see the product work without reading
  documentation.
- **Priority / status:** P0 · Planned
- **PRD:** [FR-7]; [UI build plan, Part 4](../05-design/ui-build-plan.md#part-4-onboarding-and-empty-states)
- **Acceptance criteria:**
  - [ ] GTM steps are added to the existing onboarding flow: choose a model,
        create a GTM Space, research the first account.
  - [ ] With no model, step 1 links to **Settings → Models** and blocks
        step 3.
  - [ ] **Skip** at any step lands on Home with the matching empty state.
  - [ ] Returning users never see the GTM steps again.
  - [ ] A new user with Ollama running reaches a draft in Review without
        leaving onboarding and Home.

### US-31: Every empty view says what to do next

- **Persona:** All
- **Story:** As a new user, I want each empty GTM view to tell me the one next
  action, so that I am never stuck.
- **Priority / status:** P0 · Planned (Accounts empty state is Built)
- **PRD:** [FR-7]
- **Acceptance criteria:**
  - [ ] Home, Accounts, Review, Space GTM and the account Sessions menu each
        have an empty state with one primary action.
  - [ ] Copy exists in all 11 UI languages.

## Models

### US-32: Use my own model, cloud or local

- **Persona:** All
- **Story:** As a privacy-conscious founder, I want GTM runs to use the model
  I set up, including a local model, so that my data stays where I choose.
- **Priority / status:** P0 · Partial (GTM runs use a model set up under
  **Settings → Models** with the user's own key or a local model;
  platform-provided cloud and subscription models are not offered to GTM runs;
  GTM runs skip some provider-specific adjustments Sessions use)
- **PRD:** none directly; see [PRD §1](./prd.md#1-vision-and-positioning)
- **Acceptance criteria:**
  - [x] A run uses the first valid provider from **Settings → Models**.
  - [x] Local models through Ollama complete a run end to end.
  - [ ] GTM runs apply the same provider adjustments as Sessions (effort,
        Azure, Bedrock).
  - [ ] The UI lists tested models and known limits per model size.

### US-33: Be told clearly when no model is set up

- **Persona:** All
- **Story:** As a new user, I want a clear message when no model is set up,
  so that I know what to fix.
- **Priority / status:** P0 · Built
- **PRD:** none
- **Acceptance criteria:**
  - [x] The Research account dialog says to set up a model under
        **Settings → Models** and does not start a run.

## Sending

### US-34: Send an approved draft through my mailbox

- **Persona:** SDR / BDR, founder-led sales
- **Story:** As an SDR, I want to send an approved draft from my own mailbox,
  so that I do not copy and paste.
- **Priority / status:** P1 · Planned
- **PRD:** [FR-10]
- **Acceptance criteria:**
  - [ ] Only approved drafts with all checks passing can be sent.
  - [ ] Sending uses the Space's connected mailbox; the first channel is
        [open decision 5](../07-implementation/open-decisions.md).
  - [ ] The send is recorded with who approved, who sent and when.
  - [ ] A failed send shows the reason and does not retry silently.

### US-35: Never send an unapproved or failing draft

- **Persona:** Reviewer / manager
- **Story:** As a manager, I want a guarantee that nothing is sent without
  approval, so that I can let the team use agents.
- **Priority / status:** P0 · Partial (true today because nothing sends; the
  guard must be built with sending)
- **PRD:** [FR-10]; [PRD §5](./prd.md#5-non-functional-requirements)
- **Acceptance criteria:**
  - [x] No code path sends today.
  - [ ] When sending ships, the send path refuses any item that is not
        approved or has a failing check, enforced in the Brain, with tests.
  - [ ] Automations and playbooks cannot bypass Review.

## Campaigns, Analyst and automation

### US-36: Research and draft for a list of accounts

- **Persona:** SDR / BDR, founder-led sales
- **Story:** As an SDR, I want to run the research playbook over a list of
  accounts, so that I can prepare a week of outreach at once and review it in
  one queue.
- **Priority / status:** P1 · Planned (definition of a campaign is
  [open decision 4](../07-implementation/open-decisions.md))
- **PRD:** [FR-6]
- **Acceptance criteria:**
  - [ ] A campaign belongs to one Space and names its accounts.
  - [ ] Each account gets its own run and review item.
  - [ ] The campaign shows progress: researching, in Review, decided.
  - [ ] A failure on one account does not stop the others.

### US-37: Get a weekly pipeline digest

- **Persona:** RevOps / admin
- **Story:** As a RevOps analyst, I want a weekly digest of pipeline health
  from a CSV or CRM export, so that I stop building it by hand.
- **Priority / status:** P2 · Planned (needs the Analyst role)
- **PRD:** [FR-1], [FR-11]
- **Acceptance criteria:**
  - [ ] Every figure in the digest traces to rows in the export.
  - [ ] The digest goes to Review before it is shared.

### US-38: Start runs on a schedule or a signal

- **Persona:** RevOps / admin
- **Story:** As an admin, I want playbook runs to start on a schedule or a
  signal, so that research is ready when we need it.
- **Priority / status:** P2 · Planned
- **PRD:** [FR-11]
- **Acceptance criteria:**
  - [ ] Automations start playbook runs through the existing triggers.
  - [ ] Their drafts go to Review like any other run.

[FR-1]: ./prd.md#fr-1-playbooks--partial
[FR-2]: ./prd.md#fr-2-evidence-and-draft-checks--built
[FR-3]: ./prd.md#fr-3-review--built
[FR-4]: ./prd.md#fr-4-gtm-first-home-and-navigation--planned
[FR-5]: ./prd.md#fr-5-space-as-a-gtm-workspace--planned
[FR-6]: ./prd.md#fr-6-account-and-campaign-sessions-with-agent-roles--planned
[FR-7]: ./prd.md#fr-7-gtm-onboarding-and-empty-states--planned
[FR-8]: ./prd.md#fr-8-research-tools--partial
[FR-9]: ./prd.md#fr-9-connectors-for-crm-mailbox-and-enrichment--planned
[FR-10]: ./prd.md#fr-10-sending--planned
[FR-11]: ./prd.md#fr-11-signal-driven-and-scheduled-runs--planned
