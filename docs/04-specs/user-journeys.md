# NorthGTM user journeys

Status: Draft · Updated: 2026-12-21

Four end-to-end journeys. Stories are in [user stories](./user-stories.md),
screens in [Screens and interactions](../05-design/product-features-and-ui.md),
phases in the [roadmap](../07-implementation/roadmap.md). GTM runs in the
desktop app only.

## Journey 1: First run

Founder, from first launch to a cited draft in Review. Stories US-01 to
US-03, US-16, US-30, US-32, US-33.

| #   | Step                                                                      | Today                                                                                                                            |
| --- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Finish the existing onboarding (language, profile, appearance).           | Works.                                                                                                                           |
| 2   | Choose a model in **Set up GTM** on Home.                                 | Works. **Set up model** opens the model dialog in place, starting on Ollama.                                                     |
| 3   | Name the first GTM Space and who to write to.                             | Works. Step 2 creates the Space in place and saves **Who to write to**, **Target companies** and **Offer**.                      |
| 4   | Open **Research account**, enter website and contact, **Start research**. | Works from step 3 of setup or from **Home**, with persona and offer filled in from the Space. With no model, the dialog says so. |
| 5   | Watch the run on Home as **Researching**.                                 | Works. The app opens on Home.                                                                                                    |
| 6   | Open the draft, see checks and evidence.                                  | Works from the account page or Review.                                                                                           |
| 7   | Enter **Reviewing as**, then approve or reject.                           | Works. Nothing is sent.                                                                                                          |

Other gaps: research fetches pages by URL only, so a first brief can be thin
(Phase 3). Small local models can cite unopened pages; the checks block
approval, and a new user may read a blocked draft as a failure.

## Journey 2: Daily review

Reviewer or founder clearing the drafts waiting for a decision. Stories US-09
to US-14, US-16.

| #   | Step                                                      | Today                                                                                                |
| --- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 1   | Open the app and see **Needs review** with a count.       | Works. **Review** in the GTM sidebar also shows the count.                                           |
| 2   | Open Review on **Pending**.                               | Works. Refreshes every 10 s; lists 100 at a time with **Show more**.                                 |
| 3   | Confirm **Reviewing as**.                                 | Works. A typed name, remembered on this device.                                                      |
| 4   | Read the draft and each check with its reason.            | Works.                                                                                               |
| 5   | Expand **Evidence** to see claims, sources and unknowns.  | Works.                                                                                               |
| 6   | Approve a passing draft, or reject with a reason.         | Works. **Approve** is disabled while a check fails.                                                  |
| 7   | Fix a small wording problem before approving.             | Works. **Edit**, then the checks run again.                                                          |
| 8   | Review past decisions under **Approved** or **Rejected**. | Works.                                                                                               |
| 9   | Send the approved draft.                                  | Outside NorthGTM. Copy the draft, or save it to your mailbox's drafts folder and send it from there. |

In a Space, the queue lists only that Space's drafts, checked against its
send policy.

## Journey 3: Setting up a Space

Admin or founder making every run in a Space follow the team's ICP, voice and
send policy. Stories US-20 to US-24. All of it is Phase 2 unless noted;
storage is [ADR 0002](../architecture/0002-space-gtm-settings.md).

| #   | Step                                                                                 | Today                                                                     |
| --- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| 1   | Create a Space.                                                                      | Works.                                                                    |
| 2   | Open the Space's **GTM** tab and see the defaults (90 words, no banned phrases, VP). | Works. Desktop app only.                                                  |
| 3   | Set who to write to, target companies and offer.                                     | Works.                                                                    |
| 4   | Set tone and an example email.                                                       | Works.                                                                    |
| 5   | Set word limit (10 to 500), banned phrases and human-owned seniority.                | Works. Saving checks pending drafts again.                                |
| 6   | Connect a CRM and mailbox through **Connectors**.                                    | Gap (Phases 5 and 6). Connectors exist for Sessions only.                 |
| 7   | Start a run in the Space with persona and offer filled in.                           | Works. Older runs are in a **No Space** group with **Move to** the Space. |
| 8   | See **No banned phrases** fail on a draft that uses a Space's banned phrase.         | Works.                                                                    |
| 9   | Switch Space and see only that Space's accounts and review items.                    | Works. The switcher is at the top of the GTM sidebar.                     |

## Journey 4: Campaign over a list of accounts

SDR preparing outreach for a list of accounts and reviewing it together.
Stories US-07, US-25, US-34, US-36. Assumes a campaign is a named list of
accounts in a Space
([open decision 4](../07-implementation/open-decisions.md#4-what-a-campaign-is)).

| #   | Step                                                                | Today                                                                     |
| --- | ------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 1   | Import a CSV of 40 domains; see skipped rows and merged duplicates. | Gap (Phase 3).                                                            |
| 2   | Select accounts and create a campaign.                              | Gap (Phase 7).                                                            |
| 3   | Run the research playbook for the campaign.                         | Gap (Phase 7). Runs are started by hand, 2 at once, and can be cancelled. |
| 4   | Watch researching, in Review, decided and failed counts.            | Gap (Phase 7).                                                            |
| 5   | Filter Review to the campaign and decide each draft.                | Partly. Decisions work; the campaign filter doesn't exist.                |
| 6   | Open a campaign Session and ask which accounts mention hiring.      | Gap (Phase 7).                                                            |
| 7   | Send approved drafts.                                               | Gap (Phase 5).                                                            |
