# Research an account

Research a company from its public web pages and get a cited brief and an
outreach draft for review.

Desktop app only.

## Before you begin

Set up a model and start the local server, as described in
[Getting started](getting-started.md).

## Start a run

1. In the Home sidebar, select **GTM**.
2. On **Accounts**, select **Research account**.
3. Fill in the fields below.
4. Select **Start research**.

**Start research** stays disabled until **Company website**, **Who to write
to** and **Contact name** have a value.

| Field           | Required | What to enter                                                                           |
| --------------- | -------- | --------------------------------------------------------------------------------------- |
| Company website | Yes      | A domain or URL, such as `example.com`. NorthGTM keeps the domain and drops `www`.      |
| Who to write to | Yes      | The role you want to reach, such as `Head of Revenue Operations`.                       |
| Offer           | No       | What you want to say or sell. The draft connects it to cited claims.                    |
| Contact name    | Yes      | The person the draft is addressed to.                                                   |
| Contact title   | No       | Their job title. If empty, the draft uses their seniority.                              |
| Contact email   | No       | Stored with the run on your machine. Not sent to the model.                             |
| Seniority       | Yes      | **Individual contributor**, **Manager**, **Director** (default), **VP** or **C-level**. |

> **Drafts to VP and C-level contacts can't be approved.** They always fail the
> **Recipient not human-owned** check. Write to those contacts yourself.

## What happens during a run

A run has two steps.

1. **Research.** The agent opens the company's public web pages and writes a
   research brief. Each claim must cite a page it opened. Anything it couldn't
   establish goes under **Unknowns**.
2. **Draft.** A second agent writes an email of up to 90 words to your
   contact, using only claims from the brief. If you entered an **Offer**, the
   email connects it to those claims.

NorthGTM then checks the draft and puts it in **Review** as **Pending**.
NorthGTM doesn't send anything.

The research agent can open a page only by its address. It usually starts at
the company website and follows links. It can't search the web or read your
CRM. Each step is capped at 20 model calls. A run that takes longer than 10
minutes fails. Up to 2 runs research at once; start another when one finishes
or after you cancel one.

Researching the same company again starts a new run. The account shows the
newest one.

## Track progress on Accounts

**Accounts** shows one row per company domain, from its newest run.

- **Status**: **Researching**, **Completed**, **Failed** or **Cancelled**.
- **Sources**: how many sources the brief cites.
- **Claims**: how many claims the brief makes.
- **Unknowns**: how many things the agent couldn't establish.
- **Last run**: when the newest run started.

The list refreshes every 3 seconds while a run is researching and every 15
seconds otherwise. It pauses while the window is hidden and refreshes when you
return. Accounts from runs older than the newest 200 don't appear.

## Cancel a run

Select **Cancel** on the account's row in **Accounts**, or **Cancel research**
on the account page. Both show while the run is **Researching**.

The account then shows **Research cancelled**, and no draft goes to
**Review**. To start over, research the account again.

## Read the account page

Select an account to open it. **All accounts** takes you back.

### Research brief

**Claims** lists each fact the agent found.

- **Supported**: the claim cites at least one page the agent opened during the
  run. Each source shows its title, link and **Retrieved** time.
- **No source**: nothing backs the claim. A draft that uses it fails **Claims
  cited**.

**Supported** means the agent opened the page. It doesn't prove the page says
what the claim says. Open the source and check before you rely on it.

**Unknowns** lists what the agent couldn't establish. It also lists any source
NorthGTM removed because the agent cited a page it never opened. Use unknowns
as your list of things to check before you reach out.

### Draft

**Draft** shows the channel, the number of claims used, the subject, the body,
each check as **Passed** or **Failed**, and the review status. Select **Open
in Review** to decide. You can't edit a draft in NorthGTM.

## If a run fails

A failed run shows "Research didn’t finish", the step it stopped at, and the
reason. Start a new run with **Research account**. For what each reason means,
see [Troubleshooting](troubleshooting.md#a-run-failed).

## Next steps

- [Review and approve drafts](reviewing-drafts.md)
- [Sources and citations](../06-technical/evidence-and-citation-model.md)
