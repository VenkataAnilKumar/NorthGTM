# Review and approve drafts

Approve or reject the drafts NorthGTM writes. Every draft waits in **Review**
until a person decides.

Approving records your decision. It doesn't send anything: copy the approved
draft into your own mail client, and check
[Outreach compliance](outreach-compliance.md) before you send.

## Open Review

1. In the GTM sidebar, select **Review**. Or, on an account page, select
   **Open in Review**.
2. Enter your name in **Reviewing as**.

Your name is saved on this device and attached to every decision you make. It
is a typed name, not a signed-in account.

Use the filter to switch between **Pending**, **Approved** and **Rejected**.
The queue refreshes every 10 seconds and shows the newest 200 items.

## Check the draft

Each card shows the account, the draft, its **Checks** and **Evidence**.

1. Confirm every check shows **Passed**.
2. Read the subject and body.
3. Open **Evidence** to see the research brief behind the draft.
4. For each claim the draft uses, open its source and confirm the page says
   what the claim says.

**Supported** means the agent opened the page, not that the page supports the
claim. Step 4 is your job.

## Approve a draft

1. Select **Approve**.

The card moves to **Approved** with "Approved by", your name and the time.

**Approve** is disabled when a check failed ("Approval is blocked until these
checks pass") or **Reviewing as** is empty ("Enter your name to approve or
reject."). There's no override.

## Reject a draft

1. Select **Reject**.
2. Enter a **Reason for rejecting**.
3. Select **Reject draft**.

Write a reason someone else could act on, such as "Cites 2021 headcount; out of
date" rather than "Bad".

Decisions are final. You can't undo or change one. If someone decided first,
you see "Couldn’t record the decision" and the queue shows their decision.

## Fix a failing check

You can't edit a draft or rerun a check. Reject the draft and start a new run.

| Check                     | Fails when                                                                  | What to do                                                     |
| ------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Claims cited              | The draft uses no claim, a claim not in the brief, or a **No source** claim | Research again, ideally with a larger model.                   |
| No banned phrases         | The draft contains a banned phrase                                          | Research again.                                                |
| Merge fields filled       | A `{{placeholder}}` is left in the subject or body                          | Research again.                                                |
| Recipient not human-owned | The contact is VP or C-level                                                | Write to this person yourself, or research a contact below VP. |
| Length                    | The body is over 90 words                                                   | Research again.                                                |

The rules behind each check are in
[Draft checks and approval](../06-technical/approval-and-send-policy.md).

## Next steps

- [Outreach compliance](outreach-compliance.md)
- [Troubleshooting](troubleshooting.md)
