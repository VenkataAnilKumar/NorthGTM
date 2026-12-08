# Review and approve drafts

Approve or reject the drafts NorthGTM writes. Every draft waits in **Review**
until a person decides.

Approving records your decision. It doesn't send anything: copy the approved
draft into your own mail client, and check
[Outreach compliance](outreach-compliance.md) before you send.

## Open Review

1. In the GTM sidebar, select **Review**. Or select **Open Review** on
   **Home**, or **Open in Review** on an account page.
2. Enter your name in **Reviewing as**.

Your name is saved on this device and attached to every decision you make. It
is a typed name, not a signed-in account. If the field is empty and your
sign-in has a profile name, Review fills it in; you can change it. The desktop
app's automatic local sign-in has none, so you type your name.

Use the filter to switch between **Pending**, **Approved** and **Rejected**.
The queue refreshes every 10 seconds and shows the newest 200 items.

Review shows the current Space's drafts. The number next to **Review** in the
GTM sidebar counts its pending drafts, and **Home** lists up to 5 of them
under **Needs review**. Drafts of accounts listed under **No Space** appear
once you move the account into the Space; see
[Move older accounts into a Space](space-gtm-settings.md#move-older-accounts-into-a-space).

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

You can't edit a draft. Each draft is checked against the send policy of its
Space, set on the Space's **GTM** tab. When you save that policy, or move an
account into a Space, its pending drafts are checked again, so a draft that
failed **No banned phrases**, **Recipient not human-owned** or **Length** can
pass under the new policy. Otherwise, reject the draft and start a new run.

| Check                     | Fails when                                                                  | What to do                                                      |
| ------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Claims cited              | The draft uses no claim, a claim not in the brief, or a **No source** claim | Research again, ideally with a larger model.                    |
| No banned phrases         | The draft contains one of the Space's **Banned phrases**                    | Research again, or remove the phrase from the Space's policy.   |
| Merge fields filled       | A `{{placeholder}}` is left in the subject or body                          | Research again.                                                 |
| Recipient not human-owned | The contact is at or above the Space's **Write by hand from** (default VP)  | Write to this person yourself, or raise **Write by hand from**. |
| Length                    | The body is over the Space's **Word limit** (default 90 words)              | Research again, or raise the **Word limit**.                    |

To let drafts to VP contacts be approved, set **Write by hand from** to
**C-level**. Drafts to C-level contacts always fail. See
[Set up a Space for GTM](space-gtm-settings.md#set-the-send-policy).

The rules behind each check are in
[Draft checks and approval](../06-technical/approval-and-send-policy.md).

## Next steps

- [Outreach compliance](outreach-compliance.md)
- [Troubleshooting](troubleshooting.md)
