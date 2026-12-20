# Schedule runs

A schedule starts a campaign run or a HubSpot pipeline digest at set times
while NorthGTM is open. What it starts goes to **Review**, as a run you start
yourself does. Nothing is sent.

## Before you begin

- A model under **Settings → Models**. Each run uses the model selected in
  NorthGTM when it starts, not when you saved the schedule.
- For a campaign run: a campaign with accounts. See
  [Run a playbook over a campaign](campaigns.md).
- For a pipeline digest: HubSpot connected in the Space's settings, with the
  `crm.objects.deals.read` scope, and the stages marked on **Deals**. See
  [Write a pipeline digest](pipeline-digest.md). A digest from a CSV file
  can't be scheduled: NorthGTM can't fetch a new file by itself.
- NorthGTM open at the scheduled times. A time it's closed, or this computer
  is asleep, is recorded as **Missed** and doesn't run later.

## Schedule a campaign run

1. On the campaign's page, select **Schedule**. It's disabled while the
   campaign has no accounts.
2. Keep or change the **Name**.
3. Fill in the **Run playbook** fields: **Playbook**, **Who to write to**,
   **Offer**, **Title words**, **Seniority** and **Accounts**. **Accounts**
   starts at **Only accounts without a draft from this campaign**, so each
   run skips accounts that already have a draft from this campaign. The preview counts
   the campaign now; each run counts again when it starts.
4. Under **When**, choose **One Time**, **Daily**, **Weekly** or **Monthly**,
   then the date or days and the time. A repeating schedule can have an
   **Expiration Date**. Times are in this computer's time zone.
5. Select **Save**.

With a cloud model, each run costs what a campaign run you start yourself
costs.

## Schedule a pipeline digest

1. On **Deals**, select **Schedule digest**. It's disabled until HubSpot is
   connected.
2. Keep or change the **Name**, choose **When**, and select **Save**.

Each run loads the Space's deals from HubSpot, then runs **Pipeline digest**
on the new export, compared with the previous HubSpot export. The digest
goes to **Review**.

## Read a schedule

The **Schedules** section on the campaign page, or on **Deals**, lists each
schedule with **When**, **Next** and **Last run**. **Next** is the next time,
"Paused · {when}" when you paused it, **Turned off after 3 failures**, or **Ended**
for a one-time schedule that has run or a schedule past its end date.

**Last run** shows an outcome and a detail:

| Outcome         | Detail                                                                                                    |
| --------------- | --------------------------------------------------------------------------------------------------------- |
| **Running**     | A digest: "Loading deals from HubSpot…", then "Digest running…"                                           |
| **Started**     | A campaign run: "{count} accounts queued." A digest: "Digest in Review." with **Open in Review**          |
| **Failed**      | Why it couldn't start, for example "No account has a matching contact. Try other title words."            |
| **Missed**      | "NorthGTM or this computer wasn't running at {time}, so it didn't run."                                   |
| **Skipped**     | The campaign was still running or paused, it had no accounts without a draft, or a HubSpot load was going |
| **Interrupted** | "NorthGTM closed before the digest finished."                                                             |

**History** in a schedule's **More actions** menu lists its last 20 times,
newest first. A run a schedule started says "Started by the schedule
{schedule}." on the campaign page and in its notice.

## When a schedule fails

A failure while NorthGTM is open gives a notice: "{schedule} didn't run:
{reason}", with **Open schedule**. **Last run** shows "{count} of 3 failures
in a row".

Three failures in a row turn the schedule off. The notice says "{schedule}
didn't run and is turned off after 3 failures: {reason}", and the
**Schedules** section says why. Fix the cause, then select **Resume**; the
count starts again from 0. Missed, skipped and interrupted times don't count,
and give no notice.

For the reasons and their fixes, see
[Troubleshooting](troubleshooting.md#schedule-problems).

## Change, pause or delete a schedule

A schedule's **More actions** menu has **History**, **Edit**, **Pause** or
**Resume**, and **Delete**. Editing keeps its history and failure count.
Pausing, editing or deleting a schedule doesn't stop a run it already
started; stop that run from its own page. Deleting keeps the runs it
started, and their drafts and digests. Deleting a campaign deletes its
schedules.

NorthGTM allows 25 automations on at once, schedules and Session automations
together. Saving or resuming one more says "25 automations are on, the most
NorthGTM allows. Pause one first."

In a read-only Space, schedules show **History** only.

## In the Space's automations list

GTM schedules are also listed with the Space's other automations, labelled
**Campaign run** or **Pipeline digest from HubSpot**. **Edit** opens the
schedule on its campaign page or on **Deals**. **Run now** isn't offered:
**Run playbook** and **Run digest** start the same runs by hand.

In a Space with no Session, the sidebar's **Automations** opens this list on
the Space page. In an archived Space, a GTM schedule there has no actions;
select it to open its page.
