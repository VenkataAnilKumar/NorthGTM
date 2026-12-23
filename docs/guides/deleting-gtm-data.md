# Delete GTM data

Delete an account, selected accounts, a run or a Space's GTM data, or have a
Space delete records past an age. Each deletion is listed under **Deleted
records** in the Space's settings, without the deleted content.

Desktop app only. An archived or legacy Space has no delete controls.

## What a delete removes

| You delete  | What goes                                                                                                                                                                                                                               |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An account  | Every run for its website in the Space, with briefs, drafts, decisions and records of saves to a drafts folder; its import, company name, HubSpot contacts and campaign places; Sessions linked to it; its search entries               |
| A run       | The run, its brief, its draft and decision, and records of saves to a drafts folder. A pipeline digest's deals go with it                                                                                                               |
| A Space     | All of the above for every account in the Space, its campaigns, deal exports, schedules and their history, settings, suppression list and deletion log, the mailbox password and HubSpot key stored for it, and MCP calls that named it |
| Old records | Runs that started more than the set number of days ago, with their drafts                                                                                                                                                               |

These stay:

- Emails already saved to a mailbox's drafts folder, and files you exported
  or downloaded.
- The suppression list, unless you delete the Space.
- Records in other Spaces, including the same website's.

Deleted records can't be brought back. NorthGTM overwrites the space they
used in its database file, so their text can't be read back from it.

## Delete an account

1. Open the account's page.
2. Select **Account actions** (the three dots), then **Delete account**.
3. Check the list under **This deletes:**. It counts the runs, drafts and
   contacts, and names any linked Sessions.
4. In **Deleting as**, enter your name.
5. Select **Delete**.

The page returns to **Accounts**. An account in **No Space** is deleted the
same way.

## Delete several accounts

1. On **Accounts**, tick the accounts, or select **Select all**. With a
   search, **Select all {n} found** ticks every match; untick any you want to
   keep.
2. In the selection bar, select **Delete**.
3. Enter your name in **Deleting as** and select **Delete**.

NorthGTM deletes 500 accounts at a time. If a run starts on a selected account
part-way through, the delete stops and the dialog says why; accounts already
deleted stay deleted and are listed under **Deleted records**.

## Delete a run

Either:

- On an account's page, under **Activity**, select the bin on the run's row.
- On a run's page in **Playbooks**, select **Delete run**.

Then enter your name in **Deleting as** and select **Delete**. The account
stays and shows its newest remaining run. If it was the account's only run and
the account wasn't imported, the account goes too and the page returns to
**Accounts**.

A schedule whose run was deleted says "Its run was deleted." in its history.

## Linked Sessions

Sessions linked to an account are deleted before the account: each is
stopped, and its chat history and files are deleted. If one can't be deleted,
the dialog says "The Session {name} couldn't be deleted, so nothing was
deleted." The local server keeps each deleted Session's name.

## When a delete has to wait

The dialog shows one of these and offers only **Close**:

| Message                                                                        | What to do                                         |
| ------------------------------------------------------------------------------ | -------------------------------------------------- |
| A run here is still researching. Wait for it to end or cancel it, then delete. | Cancel the run on its page, or wait for it to end. |
| A draft here is being saved to a mailbox. Try again when the save ends.        | Wait for **Save to drafts** to finish.             |
| A HubSpot import is running in this Space. Try again when it ends.             | Wait for the import to end.                        |

An account waiting in a running or paused campaign run is taken out of it.

## Delete old records

A Space can delete runs older than a number of days. It's off by default.

1. Open the Space's GTM settings; see
   [Set up a Space for GTM](space-gtm-settings.md#open-a-spaces-gtm-settings).
2. Under **Delete old records**, turn the switch on.
3. In **Older than (days)**, enter 30 to 3650. It starts at 90.
4. Select **Save**.
5. Check how many runs and drafts go now, then select **Turn on** (or
   **Save** when you change the number of days).

NorthGTM deletes them at once, then when it starts and once a day while it's
open. It keeps runs with a pending draft, runs in a campaign run that is
running or paused, runs still researching, and drafts being saved to a
mailbox. Each pass that deletes something adds one line to **Deleted
records**, by **Delete old records**.

To stop, turn the switch off and select **Save**. Nothing more is deleted.

## Delete a Space

Select **Delete Space** in the Space's menu and confirm. NorthGTM stops the
Space's HubSpot import, deals load, campaign runs and runs, waits for them
and for its saves to a drafts folder (up to 30 seconds for the import, the
load, a scheduled digest and a save), then deletes the Space's GTM data, its Sessions and the
Space.

If the GTM data can't be deleted, nothing is: "This Space's GTM data couldn't
be deleted, so the Space wasn't deleted. Retry to finish deleting." A Space
that a Workspace Bundle was made from can't be deleted.

## See what was deleted

Open the Space's GTM settings and go to **Deleted records**. Each line shows
**When**, **What** (the website, the run, or "Older than {n} days"),
**Deleted** (counts of runs, drafts, contacts and Sessions) and **By** (the
name entered). 100 lines show at a time. Deletions in **No Space** are listed
under **Settings** > **Usage**, in the **No Space** section.

To delete everything NorthGTM holds on this computer at once, see
[Delete your data](security-and-privacy.md#delete-your-data).
