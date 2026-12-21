# Run a playbook

Start any of NorthGTM's five playbooks from **Playbooks** in the GTM sidebar.
The first four research pages they open and write something; **Pipeline
digest** works from a deals export. Each puts its result in **Review**.
Nothing is sent or shared.

| Playbook                                | Needs                                       | Writes                                                                 |
| --------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------- |
| **Account research and outreach draft** | Company website, who to write to, a contact | A research brief and one draft                                         |
| **Outbound sequence**                   | Company website, who to write to, a contact | A research brief and 3 emails, for day 1, day 4, day 8                 |
| **Competitive battlecard**              | Competitor website                          | A research brief and a battlecard                                      |
| **Launch kit**                          | Your launch page                            | A research brief, an announcement email, a one-pager and 5 to 8 slides |
| **Pipeline digest**                     | A deals export on **Deals**                 | Figures from the export and a summary of them                          |

The playbooks are YAML files in `content/playbooks/`.

## Start a playbook

1. In the GTM sidebar, select **Playbooks**.
2. On the playbook's card, select **Start**.
3. Fill in the form and select **Start research** or **Start**.

**Account research and outreach draft** and **Outbound sequence** open
**Research account**, with the playbook chosen in its **Playbook** field. The
others open a form with one field per input. Fields named for the Space's
persona and Offer start with the Space's values. A required field left empty
says "Enter {field}." and nothing starts.

When a playbook can't run here, its card says why instead of showing
**Start**, for example "Needs web search. Set it up in Settings > Connectors >
Web search."

To run **Account research and outreach draft** or **Outbound sequence** over
many accounts, see [Run a playbook over a campaign](campaigns.md). For
**Pipeline digest**, see [Write a pipeline digest](pipeline-digest.md).

Select **Runs** on a card to list the playbook's runs in the current Space,
newest first, with their state and review status: 100 at a time, with
**Show {n} more runs** for the rest.

## Read the result

An outreach draft or sequence shows on the account page, like any research;
starting one from **Playbooks** opens that page.
A battlecard or launch kit run has its own page: select its competitor or
launch page in the playbook's run list. A notice opens it when the run
finishes.

### Email sequence

Three emails under **Day 1**, **Day 4** and **Day 8**, each with its own
checks. Emails 2 and 3 must each use a claim the earlier emails didn't
(**Adds a claim**), so follow-ups don't repeat the first email.

### Battlecard

| Section                          | What it holds                                                            |
| -------------------------------- | ------------------------------------------------------------------------ |
| **Overview**                     | Claims from the competitor's pages                                       |
| **Products and pricing**         | Claims from the competitor's pages                                       |
| **Who they sell to**             | Claims from the competitor's pages                                       |
| **Recent changes**               | The brief's buying signals                                               |
| **How we position against them** | Up to 3 points, each quoting your Offer and naming the claims it answers |
| **Objections and answers**       | Up to 3, each quoting your Offer and naming the claims it answers        |

Facts about the competitor are claims with sources. Facts about you come only
from your Space's **Offer**, shown under **From your Space settings**. A quote
that isn't in the Offer is shown under **Not in your Offer** instead, and
**Claims cited** fails. Without an Offer, the
last two sections are left out and the battlecard asks you to add one.

### Launch kit

An **Announcement email**, a **One-pager** of up to 400 words and 5 to 8
**Slides** of up to 4 bullets of up to 15 words. Every paragraph and bullet
names the claims it uses, and each piece runs **Claims cited**, **No banned
phrases**, **Merge fields filled** and **Length**. A slide with no bullets
cites nothing, so **Claims cited** fails.

## Review and use it

All five kinds wait in **Review**; see
[Review and approve drafts](reviewing-drafts.md). Once approved:

| Kind       | Copy                                                | Download                     |
| ---------- | --------------------------------------------------- | ---------------------------- |
| Draft      | **Copy**: subject and body                          | None                         |
| Sequence   | **Copy**: the 3 emails, each headed by its day      | None                         |
| Battlecard | **Copy**: the Markdown file's text                  | **Download**: `.md`          |
| Launch kit | **Copy email**, **Copy one-pager**, **Copy slides** | **Download slides**: `.pptx` |
| Digest     | **Copy**: the Markdown file's text                  | **Download**: `.md`          |

If the item was edited, copies and downloads use the edited version. The
battlecard file lists its sources and says who approved it and when, and who
edited it. The
slides use PowerPoint's default template and end with a **Sources** slide.
