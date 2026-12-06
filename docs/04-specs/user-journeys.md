# NorthGTM user journeys

Status: Draft · Updated: 2026-12-06

Four end-to-end journeys. Stories are in [user stories](./user-stories.md),
screens in [Screens and interactions](../05-design/product-features-and-ui.md),
phases in the [roadmap](../07-implementation/roadmap.md). GTM runs in the
desktop app only.

## Journey 1: First run

Founder, from first launch to a cited draft in Review. Stories US-01 to
US-03, US-16, US-30, US-32, US-33.

| #   | Step                                                                      | Today                                                                                           |
| --- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1   | Finish the existing onboarding (language, profile, appearance).           | Works.                                                                                          |
| 2   | Choose a model in the GTM onboarding step.                                | Gap (Phase 2). The user must find **Settings** > **Models** unprompted.                         |
| 3   | Name the first GTM Space and who to write to.                             | Gap (Phase 2). Runs aren't tied to a Space.                                                     |
| 4   | Open **Research account**, enter website and contact, **Start research**. | Works from the **GTM** tab in the Home sidebar. With no model, the dialog says so.              |
| 5   | Watch the run on Home as **Researching**.                                 | Gap (Phase 2). The app opens on Sessions; Accounts shows the run instead, refreshing every 3 s. |
| 6   | Open the draft, see checks and evidence.                                  | Works from the account page or Review.                                                          |
| 7   | Enter **Reviewing as**, then approve or reject.                           | Works. Nothing is sent.                                                                         |

Other gaps: research fetches pages by URL only, so a first brief can be thin
(Phase 3). Small local models can cite unopened pages; the checks block
approval, and a new user may read a blocked draft as a failure.

## Journey 2: Daily review

Reviewer or founder clearing the drafts waiting for a decision. Stories US-09
to US-14, US-16.

| #   | Step                                                      | Today                                                                        |
| --- | --------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1   | Open the app and see **Needs review** with a count.       | Gap (Phase 2). The reviewer navigates to the **GTM** tab and **Review**.     |
| 2   | Open Review on **Pending**.                               | Works. Refreshes every 10 s; shows the newest 200 items.                     |
| 3   | Confirm **Reviewing as**.                                 | Works. A typed name, remembered on this device.                              |
| 4   | Read the draft and each check with its reason.            | Works.                                                                       |
| 5   | Expand **Evidence** to see claims, sources and unknowns.  | Works.                                                                       |
| 6   | Approve a passing draft, or reject with a reason.         | Works. **Approve** is disabled while a check fails.                          |
| 7   | Fix a small wording problem before approving.             | Gap (unscheduled). The draft must be rejected and the account re-researched. |
| 8   | Review past decisions under **Approved** or **Rejected**. | Works.                                                                       |
| 9   | Send the approved draft.                                  | Gap (Phase 5). Copy the draft into your mail client.                         |

Other gaps: the queue is global, not per Space (Phase 2). Drafts to VP or
C-level contacts can't be approved, because the UI sends an empty send policy.

## Journey 3: Setting up a Space

Admin or founder making every run in a Space follow the team's ICP, voice and
send policy. Stories US-20 to US-24. All of it is Phase 2 unless noted;
storage is [open decision 1](../07-implementation/open-decisions.md#1-where-space-gtm-settings-live).

| #   | Step                                                                                 | Today                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Create a Space.                                                                      | Works.                                                                                                                                          |
| 2   | Open the Space's **GTM** tab and see the defaults (90 words, no banned phrases, VP). | Gap. No GTM tab.                                                                                                                                |
| 3   | Set who to write to, target companies and offer.                                     | Gap.                                                                                                                                            |
| 4   | Set tone and an example email.                                                       | Gap.                                                                                                                                            |
| 5   | Set word limit (10 to 500), banned phrases and human-owned seniority.                | Gap. Checks use the defaults on every run.                                                                                                      |
| 6   | Connect a CRM and mailbox through **Connectors**.                                    | Gap (Phases 5 and 6). Connectors exist for Sessions only.                                                                                       |
| 7   | Start a run in the Space with persona and offer filled in.                           | Gap. Runs have no `space_id`; older runs follow [open decision 2](../07-implementation/open-decisions.md#2-runs-created-before-space-settings). |
| 8   | See **No banned phrases** fail on a draft that uses a Space's banned phrase.         | Gap. The check works; nothing sets the phrases.                                                                                                 |
| 9   | Switch Space and see only that Space's accounts and review items.                    | Gap.                                                                                                                                            |

## Journey 4: Campaign over a list of accounts

SDR preparing outreach for a list of accounts and reviewing it together.
Stories US-07, US-25, US-34, US-36. Assumes a campaign is a named list of
accounts in a Space
([open decision 4](../07-implementation/open-decisions.md#4-what-a-campaign-is)).

| #   | Step                                                                | Today                                                                     |
| --- | ------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 1   | Import a CSV of 40 domains; see skipped rows and merged duplicates. | Gap (Phase 3).                                                            |
| 2   | Select accounts and create a campaign.                              | Gap (Phase 7).                                                            |
| 3   | Run the research playbook for the campaign.                         | Gap (Phase 7). Each run is started by hand; no concurrency cap or cancel. |
| 4   | Watch researching, in Review, decided and failed counts.            | Gap (Phase 7).                                                            |
| 5   | Filter Review to the campaign and decide each draft.                | Partly. Decisions work; the campaign filter doesn't exist.                |
| 6   | Open a campaign Session and ask which accounts mention hiring.      | Gap (Phase 7).                                                            |
| 7   | Send approved drafts.                                               | Gap (Phase 5).                                                            |
