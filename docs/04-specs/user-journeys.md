# NorthGTM user journeys

Status: Draft · Updated: 2026-12-06

This document walks through four end-to-end journeys: first run, daily
review, setting up a Space, and a campaign over a list of accounts. Each step
names the screen, what the user does, what the product does, and its status.
Each journey ends with the gaps between today and the target. Stories are in
[user stories](./user-stories.md); screens are in
[product features and user interface](../05-design/product-features-and-ui.md).

Status: **Built** (on the development branch, with tests, not released),
**Partial**, **Planned**.

## Journey 1: First run

**Persona:** founder-led sales. **Goal:** from first launch, see a cited brief
and a draft waiting in Review. **Stories:** US-30, US-32, US-33, US-01,
US-02, US-03, US-16.

### Target journey

| #   | Screen                      | User does                                      | Product does                                                      | Status                         |
| --- | --------------------------- | ---------------------------------------------- | ----------------------------------------------------------------- | ------------------------------ |
| 1   | Onboarding (existing steps) | Chooses language, profile, appearance          | Existing onboarding                                               | Built                          |
| 2   | Set up GTM, step 1          | Chooses a model (for example Local (Ollama))   | Checks the model connects; links to **Settings → Models** if none | Planned                        |
| 3   | Set up GTM, step 2          | Names the first GTM Space and who to write to  | Creates the Space and saves its ICP                               | Planned                        |
| 4   | Set up GTM, step 3          | Selects **Research account**                   | Opens the Research account dialog with persona from the Space     | Planned                        |
| 5   | Research account dialog     | Enters website and contact; **Start research** | Starts the run; returns at once                                   | Built                          |
| 6   | Home                        | Watches **Researching**                        | Polls every 3 seconds while researching                           | Planned                        |
| 7   | Home → Review               | Opens the draft under **Needs review**         | Shows draft, checks and evidence                                  | Planned (Home); Built (Review) |
| 8   | Review                      | Enters **Reviewing as**; approves or rejects   | Records the decision; nothing is sent                             | Built                          |

### Today's path

1. The app opens on the Session surface, not GTM.
2. The user must find **Settings → Models** without prompting and set up a
   model with their own key or a local model.
3. The user opens the **GTM** tab in the Home sidebar (`/gtm`), which opens
   Accounts.
4. **Research account** opens the dialog. If no model is set up, the dialog
   says so (Built).
5. The run appears as **Researching**, then **Completed** or **Failed**.
6. The user opens the account page or Review to see the draft and decide.

### Gaps in the first run

- No GTM onboarding; the existing onboarding slides describe the general
  agent platform (Part 4 of the [UI build plan](../05-design/ui-build-plan.md#part-4-onboarding-and-empty-states)).
- No Home; the start page is the Session surface
  ([Part 1](../05-design/ui-build-plan.md#part-1-home)).
- No GTM Space step; runs are not tied to a Space.
- Research fetches only pages by URL, so a first brief can be thin.
- Platform-provided cloud models are not offered to GTM runs; the user needs
  their own key or a local model.
- Small local models may produce drafts with uncited claims. The checks block
  approval, but a first-time user may see a blocked draft as a failure. The
  copy should explain why.

## Journey 2: Daily review

**Persona:** reviewer / manager, or a founder reviewing their own drafts.
**Goal:** clear the drafts waiting for a decision. **Stories:** US-09 to
US-13, US-16.

| #   | Screen      | User does                                    | Product does                                                   | Status  |
| --- | ----------- | -------------------------------------------- | -------------------------------------------------------------- | ------- |
| 1   | Home        | Opens the app; sees **Needs review (3)**     | Lists pending drafts with check state; sidebar shows the count | Planned |
| 2   | Review      | Opens Review (from Home or the sidebar)      | Shows the Pending filter; refreshes every 10 seconds           | Built   |
| 3   | Review      | Confirms **Reviewing as**                    | Remembers the name on this device                              | Built   |
| 4   | Review item | Reads draft and checks                       | Shows each check with Passed or Failed and a reason            | Built   |
| 5   | Review item | Expands **Evidence**                         | Shows the brief: claims with sources, unknowns                 | Built   |
| 6a  | Review item | Approves a draft with all checks passing     | Records reviewer and time; decision is final; nothing is sent  | Built   |
| 6b  | Review item | Sees **Approve** disabled on a failing draft | States which checks block approval; screen readers announce it | Built   |
| 6c  | Review item | Rejects with a reason                        | Records reviewer, time and reason                              | Built   |
| 7   | Review      | Switches to Approved or Rejected             | Shows past decisions with who, when and why                    | Built   |
| 8   | Mailbox     | Sends the approved draft                     | Sends through the Space's mailbox, only if approved            | Planned |

### Gaps in daily review

- No Home; the reviewer must navigate to the GTM tab and Review.
- No edit before approving: a draft with a small wording problem must be
  rejected (US-14).
- Approved drafts are not sent; the user copies them into their mail client.
- The review queue is global, not per Space.
- The reviewer name is typed, not taken from the signed-in user.
- No way to re-run a rejected draft with the rejection reason as input.

## Journey 3: Setting up a Space

**Persona:** RevOps / admin, or a founder setting up a second segment.
**Goal:** every run in the Space follows the team's ICP, voice and send
policy. **Stories:** US-20 to US-24. **Status:** Planned end to end.

| #   | Screen                     | User does                                              | Product does                                                          | Status                                     |
| --- | -------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------------------ |
| 1   | Space switcher / New Space | Creates a Space ("Acme EMEA")                          | Creates the Space (existing `NewSpaceDialog`)                         | Built                                      |
| 2   | Space → **GTM** tab        | Opens the GTM tab                                      | Shows defaults (90 words, no banned phrases, VP and above by hand)    | Planned                                    |
| 3   | GTM tab: ICP               | Sets who to write to, target companies, offer          | Validates; enables **Save GTM settings**                              | Planned                                    |
| 4   | GTM tab: Brand voice       | Sets tone and an example email                         | Stores it for the Writer                                              | Planned                                    |
| 5   | GTM tab: Send policy       | Sets word limit, banned phrases, human-owned seniority | Rejects a word limit outside 10–500                                   | Planned                                    |
| 6   | GTM tab: Connections       | Selects **Set up in Connectors** for CRM and mailbox   | Opens the existing Connectors page                                    | Planned (link); connectors for GTM Planned |
| 7   | GTM tab                    | **Save GTM settings**                                  | Saves; keeps edits on save error; warns on leaving with unsaved edits | Planned                                    |
| 8   | Research account dialog    | Starts a run in this Space                             | Prefills persona and offer; run records `space_id`                    | Planned                                    |
| 9   | Review                     | Sees a draft that used a banned phrase                 | **No banned phrases** fails; approval blocked                         | Planned (Space source); Built (check)      |
| 10  | Space switcher             | Switches to another Space                              | Accounts and Review show only that Space's items                      | Planned                                    |

### Gaps in Space setup

- None of the GTM tab exists. The send policy check exists, but its values
  are defaults or whatever the run request supplies.
- Where settings are stored is open
  ([open decision 1](../07-implementation/open-decisions.md)): GTM database or
  files in the Space folder that travel with Workspace Bundles.
- Existing runs have no Space
  ([open decision 2](../07-implementation/open-decisions.md)).
- CRM and mailbox connections for GTM do not exist; the tab can only link to
  Connectors.

## Journey 4: Campaign over a list of accounts

**Persona:** SDR / BDR, founder-led sales. **Goal:** prepare outreach for a
list of accounts and review it together. **Stories:** US-07, US-36, US-25,
US-34. **Status:** Planned end to end. This journey assumes a campaign is a
named list of accounts in a Space, as the
[UI build plan](../05-design/ui-build-plan.md#37-backend-and-api) does; the
definition is [open decision 4](../07-implementation/open-decisions.md).

| #   | Screen           | User does                                                                | Product does                                                       | Status                              |
| --- | ---------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------ | ----------------------------------- |
| 1   | Accounts         | Imports a CSV of 40 domains                                              | Validates rows; lists skipped rows with reasons; merges duplicates | Planned                             |
| 2   | Accounts         | Selects accounts; **New campaign** ("Q1 logistics")                      | Creates the campaign in the active Space                           | Planned                             |
| 3   | Home → campaign  | Starts the account research playbook for the campaign                    | Starts one run per account within the model's limits               | Planned                             |
| 4   | Campaign view    | Watches progress                                                         | Shows researching, in Review, decided and failed counts            | Planned                             |
| 5   | Review           | Filters to the campaign; decides each draft                              | Same rules as Journey 2                                            | Planned (filter); Built (decisions) |
| 6   | Campaign Session | Opens a Session for the campaign to ask "which accounts mention hiring?" | Session linked to the campaign, with briefs as context             | Planned                             |
| 7   | Mailbox          | Sends approved drafts                                                    | Sends only approved, passing drafts; records each send             | Planned                             |

### Gaps in campaigns

- No import, no campaign object, no bulk runs, no campaign view.
- Running many accounts with a local model may be slow; how many runs run at
  once is not decided.
- Research depth: without search and browser tools, briefs for many accounts
  may be thin.
- Sending is not built; first channel is
  [open decision 5](../07-implementation/open-decisions.md).
