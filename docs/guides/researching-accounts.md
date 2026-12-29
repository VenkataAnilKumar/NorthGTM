# Research an account

Research a company from its public web pages and get a cited brief and an
outreach draft for review.

Desktop app only.

## Before you begin

Set up a model and start the local server, as described in
[Getting started](getting-started.md).

## Start a run

1. In the GTM sidebar, check that the Space switcher shows the Space you want
   the account in.
2. On **Home** or **Accounts**, select **Research account**.
3. Fill in the fields below.
4. Select **Start research**.

The run belongs to the current Space and uses its GTM settings. **Who to write
to** and **Offer** open filled in from the Space; see
[Set up a Space for GTM](space-gtm-settings.md). With no Space set up, the run
belongs to no Space and uses the default send policy.

**Start research** stays disabled until **Company website**, **Who to write
to** and **Contact name** have a value.

| Field           | Required | What to enter                                                                                  |
| --------------- | -------- | ---------------------------------------------------------------------------------------------- |
| Company website | Yes      | A domain or URL, such as `example.com`. NorthGTM keeps the domain and drops `www`.             |
| Who to write to | Yes      | The role you want to reach, such as `Head of Revenue Operations`. Filled in from the Space.    |
| Offer           | No       | What you want to say or sell. The draft connects it to cited claims. Filled in from the Space. |
| Contact name    | Yes      | The person the draft is addressed to.                                                          |
| Contact title   | No       | Their job title. If empty, the draft uses their seniority.                                     |
| Contact email   | No       | Stored with the run on your machine. Not sent to the model.                                    |
| Seniority       | Yes      | **Individual contributor**, **Manager**, **Director** (default), **VP** or **C-level**.        |

For an account with contacts imported from HubSpot, a **Contact** list
appears above the contact fields. Picking a contact fills **Contact name**,
**Contact title** and **Contact email**; choose **Seniority** yourself, since
HubSpot has no matching field. **Type a contact** keeps the fields for typing.

> **Drafts to VP and C-level contacts can't be approved by default.** They fail
> **Recipient not human-owned** while the Space's **Write by hand from** is
> **VP**. Write to those contacts yourself, or change the setting.

## What happens during a run

A run has two steps.

1. **Research.** The agent opens the company's public web pages and writes a
   research brief. Each claim must cite a page it opened. Anything it couldn't
   establish goes under **Unknowns**.
2. **Draft.** A second agent writes an email within the Space's word limit (90
   words by default) to your contact, using only claims from the brief, in the
   Space's brand voice. If you entered an **Offer**, the email connects it to
   those claims.

NorthGTM then checks the draft and puts it in **Review** as **Pending**.
NorthGTM doesn't send anything.

NorthGTM opens the company's homepage before research starts. The agent can
then open more pages: by address with its page reader, in a hidden browser
that runs the page's scripts (desktop app), and, with search set up, find
pages through a web search (see [Set up search](#set-up-search)). It can't
read your CRM. A run opens at most 12 pages and makes at most 5 searches;
with a local model, 5 pages and 2 searches. Every page obeys the site's
`robots.txt` and request spacing; see
[Security and privacy](security-and-privacy.md#what-websites-see). Each step is capped at 20 model calls. A run that takes longer than 10
minutes fails, or 30 minutes with a local model. Up to 2 runs research at once; start another when one finishes
or after you cancel one.

Researching the same company again starts a new run. The account shows the
newest one.

## Track progress on Accounts

**Accounts** shows one row per company domain in the current Space, from its
newest run. Accounts that belong to no Space are listed apart, under **No
Space**; see [Move older accounts into a Space](space-gtm-settings.md#move-older-accounts-into-a-space).

- **Status**: **Researching**, **Completed**, **Failed**, **Cancelled**, or
  **Not researched** for an imported account.
- **Signals**: how many buying signals the brief found.
- **Sources**: how many sources the brief cites.
- **Claims**: how many claims the brief makes.
- **Unknowns**: how many things the agent couldn't establish.
- **Last run**: when the newest run started; for an imported account,
  **Imported** or **From HubSpot** and when.

An account imported from HubSpot shows its company name after the website.

The list covers every account in the Space, newest first, 100 at a time;
**Show {n} more accounts** adds the next 100. The count above the table is
the Space's total.

To find an account, type in **Search by website or company name**. The list
shows only the matches and the count reads "{n} found". With none, it says
"No accounts match" with **Clear search**; Escape also clears the field. The
search stays while you open an account and come back, and clears when you
switch Space. Changing the search clears the ticked rows.

The list refreshes every 3 seconds while a run is researching and every 15
seconds otherwise. Rows you loaded with **Show more** stay; an account
researched or imported elsewhere appears at the top. The list pauses while
the window is hidden and refreshes when you return.

**Home** shows the same runs in short lists: up to 5 under **Researching** and
5 under **Recent accounts**, with **All accounts** to open the full list.

## Set up search

Research searches the web through a [SearXNG](https://docs.searxng.org/)
instance you run, or through Google Programmable Search with your own key.
NorthGTM doesn't start SearXNG.

1. In your SearXNG `settings.yml`, add `json` under `search.formats`, then
   restart it.
2. In **Settings** > **Connectors** > **Web search**, enter its address under
   **SearXNG address**, such as `http://127.0.0.1:8888`.
3. Select **Save Changes**. NorthGTM runs a test search and says whether it
   connected.

Without search, research opens the company website and the pages it links
to.

## Buying signals

A brief can list up to 10 buying signals: **Funding**, **Hiring**,
**Leadership change**, **Pricing change** or **Other**. Each cites a page the
agent opened, with its date when the page gives one. They show under
**Signals** on the account page. Drafts don't use them yet.

## Import accounts from a CSV file

1. On **Accounts**, select **Import CSV**.
2. Select **Choose file** and pick a CSV file with a `domain` or `website`
   column, up to 1,000 rows after the header and 1 MB.
3. Select **Import**.

NorthGTM adds each domain the Space doesn't have yet and lists every skipped
row with its number and reason: empty, not a domain, a private or local
address, or a repeat of an earlier row. Importing starts no research; open
an imported account and select **Research account**, with its website filled
in.

To take an import back, select **Undo import** on the result. It removes the
accounts the import added, except any you've started researching. It's
offered only until you close the result. After that, remove an account that
was never researched with the remove button on its row, or **Remove account**
on its page. To delete a researched account with its runs and drafts, see
[Delete GTM data](deleting-gtm-data.md#delete-an-account).

## Import accounts from HubSpot

First connect HubSpot in the Space's settings; see
[Connect HubSpot](space-gtm-settings.md#connect-hubspot). Desktop app only.

1. On **Accounts**, select **Import from HubSpot**.
2. Select **Import**.

NorthGTM reads every company in HubSpot, 100 at a time, and adds each
company's domain the Space doesn't have yet as an account. For each company
that is an account in the Space, it stores up to 100 of its contacts: name,
job title and email. A contact without a name isn't stored, and an email that
isn't a valid address is stored as **No email**. Importing starts no research.

An import reads at most 10,000 companies and 50,000 contacts, and at most 10
requests a second. It runs in NorthGTM, not in the dialog: close the dialog
and the import goes on, and the list refreshes when it ends. Select **Import
from HubSpot** again to see its progress. **Cancel import** stops it before
its next request; what it already stored stays. Only one import runs in a
Space at a time.

The result shows how many accounts were added, how many were already in the
Space, how many contacts were stored, each skipped company with its reason
(no domain, not a domain, or an IP address or `localhost`), how many
companies had more than 100 contacts, and how the import ended if it didn't
finish.

Importing again refreshes contacts: an account's contacts are replaced with
the ones HubSpot has now, and a contact removed in HubSpot goes. A contact
linked to several companies with the same domain is stored once.

**Undo import** removes the accounts the import added, except any you've
started researching, and their contacts. Contacts it refreshed on accounts
that were already in the Space stay. It's offered only until you select
**Done**.

## Cancel a run

Select **Cancel** on the account's row in **Accounts**, or **Cancel research**
on the account page. Both show while the run is **Researching**.

The account then shows **Research cancelled**, and no draft goes to
**Review**. To start over, research the account again.

## Read the account page

Select an account to open it. **All accounts** takes you back.

### Research brief

The brief lists each fact the agent found.

- **Supported**: the claim cites at least one page the agent opened during the
  run, and its quote appears on that page. The quote is highlighted under the
  claim, beside its source's title, link and **Retrieved** time.
- **No source**: nothing backs the claim. These are listed together after the
  supported ones. A draft that uses it fails **Claims
  cited**.

The agent copies a quote of 20 to 300 characters from the page for each claim
and signal. NorthGTM looks for it in the text the agent read, ignoring letter
case, spacing, curly quotes, dash styles and web addresses. A claim whose quote
isn't there loses its sources, and a signal is removed.

**Supported** means the quote is on the page. It doesn't prove the page means
what the claim says. Open the source and check before you rely on it.

**Unknowns** lists what the agent couldn't establish. It also lists any source
NorthGTM removed because the agent cited a page it never opened, and any claim
or signal whose quote wasn't on its page. Use unknowns
as your list of things to check before you reach out.

### Contacts

For an account with contacts from HubSpot, **Contacts** lists their name,
title and email, and when they were imported. It shows the first 10;
**Show all {n}** shows the rest.

**Delete contacts** deletes the account's contacts from NorthGTM only;
importing from HubSpot again brings them back. It's refused while a HubSpot
import runs in the Space. Removing an account deletes its contacts too.

### Draft

**Draft** shows the channel, the number of claims used, the subject, the body,
each check as **Passed** or **Failed**, and the review status. Select **Open
in Review** to edit it or decide; see
[Edit before approving](reviewing-drafts.md#edit-before-approving).

### Activity

**Activity** lists the account's runs, Sessions and review decisions, newest
first: 100 runs at a time, with **Show {n} more runs** for the rest. A run
shows its contact and status. A decision shows who approved or
rejected the draft, and the reason for a rejection. Select a Session's name to
reopen it.

## Work on an account in a Session

Start an open-ended Session about an account, for example to look into
pricing or prepare for a call.

1. Open the account page.
2. Select **New session**.
3. Under **What should this session work on?**, describe the task.
4. Under **Space**, choose the Space to hold the Session. It starts on the
   current Space.
5. Select **Start session**.

The Session opens with your request as its first message, followed by the
account's newest research brief with its sources. Its agents are told to treat
only those claims, and pages opened in the Session, as facts, and to send
nothing. In the **Agents** sidebar the Session is listed under the account's
domain, above your other Sessions, and its header shows "Account: " and the
domain.

Starting the Session switches the app to the Space you chose. If the Session
doesn't start, the app goes back to the Space and Session you were in.

To reopen a Session, select it in the **Agents** sidebar, or open the
account page, open the menu next to **New session**, and select it under
**Earlier sessions**. If it was deleted, you
see "This session no longer exists. It may have been deleted."

### Add Researcher and Writer agents

The first new Session adds **Researcher** and **Writer** to your agents, and
new Sessions start as a team. If you removed one, add it again:

1. In the Session, open the agents menu and select **Add agent**.
2. Under **Start from a role**, select **Researcher** or **Writer**.
3. Select **Save changes**.

**Researcher** gets the Search toolkit and instructions to cite the page each
finding came from. **Writer** gets the File Write toolkit and instructions to
state only cited research and write drafts for a person to review. Both are
ordinary agents you can edit. The Session header lists the roles that worked
on a task, such as "Researcher · Writer".

**Start from a role** also offers **Analyst**, for sales data such as deal
exports. See [Analyse files in a Session](pipeline-digest.md#analyse-files-in-a-session).

> **An account Session asks before it sends.** It always runs in **Ask me
> first**, and any tool call that can send a message to another person, such
> as an email, a Slack message or a calendar invite, waits for your approval.
> GTM runs never send. See
> [account Sessions](../06-technical/approval-and-send-policy.md#account-sessions).

## If a run fails

A failed run shows "Research didn’t finish", the step it stopped at, and the
reason. Start a new run with **Research account**. For what each reason means,
see [Troubleshooting](troubleshooting.md#a-run-failed).

## Next steps

- [Review and approve drafts](reviewing-drafts.md)
- [Set up a Space for GTM](space-gtm-settings.md)
- [Sources and citations](../06-technical/evidence-and-citation-model.md)
