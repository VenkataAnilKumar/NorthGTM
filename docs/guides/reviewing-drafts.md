# Reviewing drafts

Status: Draft · Updated: 2026-12-06

Every draft NorthGTM writes waits in **Review** until a person approves or
rejects it. This guide explains how to review a draft, what each check means
and what to do when one fails, and what a decision does today. Approving does
not send anything: sending is not available yet.

## Open Review

1. In the GTM sidebar, select **Review**.
   Or, on an Account page, select **Open in Review** next to the draft.
2. At the top, enter your name in **Reviewing as**.

**Reviewing as** is required before you can decide. Your name is attached to
every decision and is remembered on this device, so you set it once. Each card
shows "Decision will be recorded as" with your name.

> **Note:** The reviewer name is typed, not taken from a signed-in account.
> Using the signed-in user is **Planned**.

## Filter the queue

Use the filter to switch between:

- **Pending:** drafts waiting for a decision. This is where you work.
- **Approved:** drafts someone approved, with who and when.
- **Rejected:** drafts someone rejected, with who, when and the reason.

The queue refreshes every 10 seconds while Review is open, so drafts from runs
that finish elsewhere appear on their own.

Review shows drafts from all accounts. A queue per Space is **Planned**.

## Read a review card

Each card shows:

- the account domain and when the draft was created;
- the draft: channel, "Claims used", subject and body;
- **Checks**, each **Passed** or **Failed** with a detail;
- **Evidence**, which expands to the full research brief the draft relies on:
  claims, sources and unknowns.

Open **Evidence** before you approve. Check that each claim in the draft is
**Supported** and that the source says what the claim says.

## Draft checks

NorthGTM runs these checks on every draft before it reaches Review, in this
order. You can't change or rerun a check, and you can't edit the draft. If a
check fails, reject the draft and start a new run.

| Check                     | Passes when                                                             | If it fails                                                                                                                                                                                                                                               |
| ------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claims cited              | The draft uses at least one claim, and every claim it uses has a source | The draft relies on nothing, on a claim not in the brief, or on a **No source** claim. Open **Evidence** to see which. Reject it, then research again, ideally with a larger model.                                                                       |
| No banned phrases         | The draft contains none of the send policy's banned phrases             | The detail lists the phrases found. Reject and research again. The banned list is empty by default; setting it from a Space is **Planned**.                                                                                                               |
| Merge fields filled       | No `{{placeholder}}` is left in the subject or body                     | The detail lists the unfilled fields. Reject and research again.                                                                                                                                                                                          |
| Recipient not human-owned | The contact's seniority is below VP                                     | VP and C-level contacts are reserved for human-written mail by default. This check always fails for them. Reject the draft and write to that person yourself, or research again with a contact below VP. Changing the threshold per Space is **Planned**. |
| Length                    | The body is 90 words or fewer                                           | The detail shows the word count and limit. Reject and research again.                                                                                                                                                                                     |

## Approve a draft

1. Make sure **Reviewing as** has your name.
2. Check that every check shows **Passed**.
3. Read the draft and its **Evidence**.
4. Select **Approve**.

**Approve** is disabled when:

- any check failed. The card says "Approval is blocked until these checks pass"
  and names them;
- **Reviewing as** is empty. The card says "Enter your name to approve or
  reject."

There is no override. A draft with a failed check can only be rejected.

## Reject a draft

1. Select **Reject**.
2. Enter a **Reason for rejecting**. It is required.
3. Select **Reject draft**. Or select **Cancel** to go back.

Write a reason another person could act on, for example "Cites the 2021
headcount; out of date" rather than "Bad".

## Decisions are final

Once you approve or reject, the card moves to **Approved** or **Rejected** and
shows "Approved by" or "Rejected by" with the name and time, and the reason
for a rejection. You can't undo or change a decision.

If someone else decided on the same draft first, your decision fails with
"Couldn’t record the decision" and the item's current state. The queue refreshes
to show their decision.

## What approval does today

Approving records who approved the draft and when. That is all.

- **Built:** the decision is stored locally with the reviewer's name and time.
- **Planned:** sending approved drafts through a connected mailbox. Even then,
  nothing will be sent without approval.
- **Planned:** editing a draft before approving it.

To use an approved draft now, copy its subject and body from the card and send
it yourself from your own mail client.
