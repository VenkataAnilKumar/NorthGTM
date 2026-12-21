# Run a playbook over a campaign

A campaign is a named list of up to 1,000 accounts in a Space. Run **Account
research and outreach draft** or **Outbound sequence** over it, and each
account with a matching contact gets its own run and its own draft in
**Review**. Nothing is sent.

## Before you begin

- A Space, and a model under **Settings → Models**.
- Contacts imported from HubSpot, with job titles: a campaign writes to each
  account's first HubSpot contact whose title has one of the words you give.
  Accounts without one are skipped. See
  [Import accounts from HubSpot](researching-accounts.md#import-accounts-from-hubspot).

## Make a campaign

1. In the GTM sidebar, select **Accounts**.
2. Tick the accounts. **Select all** in the bar that appears ticks every
   account in the Space, including those not shown; with a search, **Select
   all {n} found** ticks every match. Unticking a row after **Select all**
   leaves out only that account.
3. Select **Add to campaign**, choose a campaign or **New campaign** and enter
   its name, then select **Add**.

An account can be in several campaigns. Adding more than 1,000 accounts says
"A campaign holds at most 1000 accounts." and adds none. Names are unique in a
Space, ignoring case.

**Campaigns** in the GTM sidebar lists them. On a campaign's page, **Campaign
actions** renames or deletes it, and the cross on a row removes that account.
Deleting a campaign cancels its run; accounts, runs and drafts stay, and their
drafts show "Campaign deleted" in **Review**.

## Start a run

1. On the campaign's page, select **Run playbook**.
2. Choose the playbook, and fill in **Who to write to** and **Offer** (they
   start with the Space's values).
3. Enter **Title words**, separated by commas, for example `RevOps, Sales`.
   Each account's contact is its first HubSpot contact whose title has one of
   them, tried in that order.
4. Choose a **Seniority** for the contacts. A title with VP, SVP, EVP or Vice
   President counts as at least VP; Chief, CEO, CFO, CTO, COO, CMO, CRO,
   President, Founder or Co-founder as C-level. A draft to a contact at or
   above the Space's **Write by hand from** (default VP) fails **Recipient
   not human-owned**.
5. Check the preview, for example "2 of 4 accounts have a matching contact.",
   then select **Start**. The button names the number of runs.

After the first run, **Accounts** in the dialog offers **All accounts** or
**Only accounts without a draft from this campaign**. With **All accounts**,
accounts researched before get a new run.

To run the campaign at set times, see
[Schedule runs](scheduled-runs.md#schedule-a-campaign-run).

## Watch it

The campaign page shows the run's state and eight counts: **Waiting**,
**Researching**, **In Review**, **Approved**, **Rejected**, **Failed**,
**Cancelled** and **No matching contact**, and each account's state, contact
and failure reason. Select the **In Review** count to open those drafts in
**Review**, or choose the campaign in **Review**'s campaign filter.

With the default limit of 2 runs at once, all campaigns together run one
account at a time, so you can still research an account by hand. With a
local model, where one run can take up to 30 minutes, 100 accounts can take
up to about two days. A cloud model is faster, and each run costs what a run
you start yourself costs.

**Pause** stops new accounts from starting; runs in progress finish.
**Resume** goes on with the model now selected. **Cancel run** cancels the
runs in progress and the waiting accounts; drafts already in **Review** stay.

When a run ends while NorthGTM is open, a notice gives the number of its
drafts in **Review** and of failed accounts, with **Open campaign**.

## If NorthGTM restarts

NorthGTM never stores your model's API key, so a campaign run can't go on by
itself after a restart. It's paused, the page says "NorthGTM restarted, so
this run is paused.", and a notice says so. The account being researched at
the time fails with "interrupted by a Brain restart". Select **Resume** to go
on; to retry the failed account later, run the campaign again with **Only
accounts without a draft from this campaign**.
