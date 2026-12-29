# Review and approve drafts

Approve or reject what NorthGTM writes: drafts, email sequences, battlecards,
launch kits and pipeline digests. Each waits in **Review** until a person
decides.

Approving records your decision. It doesn't send anything: copy the approved
text into your own mail client, and check
[Outreach compliance](outreach-compliance.md) before you send.

![An email draft in Review, with the list of drafts on the left and the checks and decision on the right](../assets/demo-review-draft.png)

## Open Review

1. In the GTM sidebar, select **Review**. Or select **Open Review** on
   **Home**, or **Open in Review** on an account page.
2. Choose a draft from the list. It opens on the first one, or on the
   one you came for.

The list shows each draft's account, kind and time, and **Ready to approve** or
**Blocked** with the checks that failed. With the keyboard, Tab to the list,
then use Up, Down, Home and End. In a narrow window the draft and the decision
move below the list.

Use the filter to switch between **Pending**, **Approved** and **Rejected**.
Each filter lists its newest 100 drafts; **Show {n} more drafts** adds the
next 100, up to every draft in the Space. The list refreshes every 10
seconds; drafts you loaded stay and new ones appear at the top.

Review shows the current Space's drafts. The number next to **Review** in the
GTM sidebar counts its pending drafts, and **Home** lists up to 5 of them
under **Needs review**. Drafts of accounts listed under **No Space** appear
once you move the account into the Space; see
[Move older accounts into a Space](space-gtm-settings.md#move-older-accounts-into-a-space).

## Check the draft

1. Under **Checks**, confirm every check shows **Passed**.
2. Read the subject and body.
3. Open **Evidence** to see the research brief behind the draft.
4. For each claim the draft uses, open its source and confirm the page says
   what the claim says.

**Supported** means the agent opened the page and the claim's quote is on it,
not that the page supports the claim. Step 4 is your job.

## Approve a draft

1. Enter your name in **Reviewing as**.
2. Select **Approve**.

Your name is attached to every decision you make. It is a typed name, not a
signed-in account. After your first decision, Review remembers the name on
this device and fills it in next time; you can change it.

The draft leaves the list and stays on screen with "Approved by", your name and
the time. **Copy email** copies its subject and body; other kinds have
**Copy**, and a battlecard or launch kit can be downloaded. See
[Review and use it](running-playbooks.md#review-and-use-it).

- **While drafts are waiting**, select **Next draft** to go on.
- **After the last one**, "Approved. Nothing was sent." fills the page with the
  same buttons. **Back to Review** closes it.

You'll find the draft again under **Approved**.

**Approve** is disabled when a check failed ("Approval is blocked until these
checks pass") or **Reviewing as** is empty ("Enter your name to approve or
reject."). There's no override. For a sequence or launch kit, each failed
check names its piece, for example "Day 4: Adds a claim". One failing email
blocks the whole sequence.

## Save to drafts

An approved email draft or sequence can be saved to the drafts folder of the
Space's mailbox. You send it from your mail app; NorthGTM never sends. This
needs the desktop app, a name in **Reviewing as**, a
[mailbox](space-gtm-settings.md#connect-a-mailbox) and an
[unsubscribe line](space-gtm-settings.md#set-the-send-policy). When one is
missing, **Save to drafts** is disabled and says which.

1. Select **Save to drafts**.
2. Check **From**, **To**, **Folder**, the subject and the unsubscribe line
   added at the end.
3. If the contact has no valid address, enter one in **To**.
4. Select **Save**.

The item shows "Saved to drafts by {name}, {time}." Each email is plain text,
ends with the Space's unsubscribe line and has a `List-Unsubscribe` header to
your sender address.

**A sequence** saves three drafts in day order, with subjects as written. The
day isn't in the email: the dialog and the item show when to send each one, Day 1,
Day 4 and Day 8 counted from the save. If one fails, the others stay saved and
the dialog marks each day **Saved** or **Not saved**. **Save the rest** saves
only the missing days, to the address the first days went to.

**Saving again** asks first: "Saved to drafts by {name}, {time}. Save another
copy?"

Before saving, the checks run again with the current send policy and
suppression list. A failing check or a suppressed address stops the save.

**Suppress recipient** on a saved item adds its recipient to the Space's
suppression list after a confirmation. Use it when someone replies to
unsubscribe.

## Edit before approving

You can change any pending item before you decide on it: a draft's subject
and body, each email of a sequence, a battlecard's points and objections, a
launch kit's email, one-pager and slides, or a pipeline digest's summary.

1. Enter your name in **Reviewing as**.
2. Select **Edit**. The output becomes a form; **Checks** and **Evidence**
   stay on screen.
3. Change the text. Under each piece, open **Claims used** and tick the claims
   the piece relies on. It lists the brief's claims that have a source.
4. Select **Save edit**.

A pipeline digest has only the summary to edit and no **Claims used**; its
figures can't be edited.

The checks run again on your version, and **Approve** stays blocked until
they pass. You can't type a new claim or source, and on a battlecard you can
only remove claims from **Overview**, **Products and pricing** and **Who they
sell to**. A claim with no source shows in **Claims used**, marked **No
source**, only while the piece still uses it, so you can untick it.

After a save, the item shows **Edited** and "Edited by", your name and the
time. **Version** switches between **Edited** and **Original**, the model's
version, shown without checks. **Approve**, **Copy** and **Download** use the
edited version. **Discard edit** goes back to the original and runs its
checks again. Only the original and your latest save are kept.

Text you add isn't cited evidence. Each claim still links to its source, but
the words around it are yours to check.

If someone else edits or decides the item while your form is open, the save
is refused with "This item changed after you opened it." Your text stays in
the form so you can copy it; select **Reload** to see the current version.
Choosing another draft or filter with unsaved changes asks before it discards
them. Leaving **Review** or switching Space closes the form without asking.

## Reject a draft

1. Select **Reject**.
2. Enter a **Reason for rejecting**.
3. Select **Reject draft**. The next draft opens.

Write a reason someone else could act on, such as "Cites 2021 headcount; out of
date" rather than "Bad". If you look at another draft first, the reason you
typed is still there when you come back.

Decisions are final. You can't undo or change one. If someone decided first,
you see "Couldn’t record the decision" and the list shows their decision.

## Fix a failing check

Edit the item (see [Edit before approving](#edit-before-approving)), or
change the policy. Each draft is checked against the send policy of its
Space, set on the Space's **GTM** tab. When you save that policy, or move an
account into a Space, its pending drafts are checked again, so a draft that
failed **No banned phrases**, **Recipient not human-owned**, **Recipient not
suppressed** or **Length** can
pass under the new policy. Otherwise, reject the draft and start a new run.

| Check                     | Fails when                                                                  | What to do                                                      |
| ------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Claims cited              | The draft uses no claim, a claim not in the brief, or a **No source** claim | Research again, ideally with a larger model.                    |
| No banned phrases         | The draft contains one of the Space's **Banned phrases**                    | Research again, or remove the phrase from the Space's policy.   |
| Merge fields filled       | A `{{placeholder}}` is left in the subject, body or a launch-kit piece      | Research again.                                                 |
| Recipient not human-owned | The contact is at or above the Space's **Write by hand from** (default VP)  | Write to this person yourself, or raise **Write by hand from**. |
| Recipient not suppressed  | The contact's address or domain is on the Space's **Suppression list**      | Remove the entry if it's wrong; otherwise don't write to them.  |
| Length                    | The body is over the Space's **Word limit** (default 90 words)              | Research again, or raise the **Word limit**.                    |
| Adds a claim              | Email 2 or 3 of a sequence uses no claim the earlier emails didn't          | Research again.                                                 |

To let drafts to VP contacts be approved, set **Write by hand from** to
**C-level**. Drafts to C-level contacts always fail. See
[Set up a Space for GTM](space-gtm-settings.md#set-the-send-policy).

The rules behind each check are in
[Draft checks and approval](../06-technical/approval-and-send-policy.md).

## Next steps

- [Connect a mailbox](space-gtm-settings.md#connect-a-mailbox)
- [Outreach compliance](outreach-compliance.md)
- [Troubleshooting](troubleshooting.md)
