# Researching accounts

Status: Draft · Updated: 2026-12-06

This guide explains how to research a company with the **Research account**
dialog, what the agent does during a run, and how to read the Account page it
produces. Research ends with a draft in Review; nothing is ever sent.

Before you start, set up a model and open GTM as described in
[Getting started](./getting-started.md).

## Start a research run

1. In the GTM sidebar, select **Accounts**.
2. Select **Research account**.
3. Fill in the fields below.
4. Select **Start research**. The button reads **Starting…** while the run is
   being created.

**Start research** stays disabled until the three required fields have a value.

### Fields

| Field           | Required | What to enter                                                                                                 |
| --------------- | -------- | ------------------------------------------------------------------------------------------------------------- |
| Company website | Yes      | The company's domain or URL, for example `example.com`. NorthGTM reduces it to the domain and drops `www.`.   |
| Who to write to | Yes      | The role you want to reach, for example `Head of Revenue Operations`. The agent researches for this audience. |
| Offer           | No       | What you want to say or sell. If empty, the agent writes without a stated offer.                              |
| Contact name    | Yes      | The person the draft is addressed to.                                                                         |
| Contact title   | No       | Their job title. If empty, the draft uses their seniority instead.                                            |
| Contact email   | No       | Stored with the contact. Not used for sending, because sending is not available.                              |
| Seniority       | Yes      | Individual contributor, Manager, Director (default), VP or C-level.                                           |

> **Seniority matters.** By default, contacts at **VP** or **C-level** are
> reserved for human-written mail. A draft to them always fails the **Recipient
> not human-owned** check, so you can't approve it. Changing this threshold is
> part of the per-Space send policy, which is **Planned**.

Each run is a new contact. Researching the same company again starts a fresh
run; the Account page shows the newest one.

## What a run does

A run executes the **Account research and outreach draft** playbook, stored in
[`content/playbooks/account-outreach.yaml`](../../content/playbooks/account-outreach.yaml).
It has two steps:

1. **Research (Researcher).** The agent reads the company's public web pages
   and writes a research brief. Every claim must cite a source, and anything it
   could not establish goes into **Unknowns**.
2. **Draft (Writer).** A second agent writes a short email to your contact
   using only claims from the brief, and lists the claims it used.

After the draft is written, NorthGTM runs the [draft checks](./reviewing-drafts.md#draft-checks)
and puts the draft in Review as **Pending**.

What the research can and can't do today:

- **Built:** the agent can open a web page by its URL. Every page it opens is
  recorded.
- **Built:** after research, any web source the agent cited but never opened is
  removed. Claims that relied only on it become **No source**, and the removal
  is listed under **Unknowns**.
- **Planned:** web search and the browser tool. The agent can only open pages
  whose address it knows or finds in links, usually starting from the company
  website.
- **Planned:** CRM, file and enrichment sources.
- **Planned:** inputs that default from the Space's ICP, offer, brand voice and
  send policy. Every run uses the default send policy today.

Playbooks are loaded from `content/playbooks/`. See the
[playbooks README](../../content/playbooks/README.md) for the file format.

## Account statuses

The **Accounts** table shows one row per company domain, from its newest run.

| Status      | Meaning                                                     |
| ----------- | ----------------------------------------------------------- |
| Researching | The run is in progress.                                     |
| Completed   | The brief and draft are ready. The draft is in Review.      |
| Failed      | The run stopped. No draft reaches Review from a failed run. |

The other columns:

- **Sources:** the number of sources the newest brief rests on. Buying
  signals (hiring, funding, launches) are **Planned**.
- **Claims:** how many claims the brief makes.
- **Unknowns:** how many things the agent could not establish.
- **Last run:** when the newest run started.

Accounts are shared across the whole app, not tied to a Space yet
(**Planned**).

### Refreshing

- While any run is **Researching**, the Accounts table and Account page refresh
  every 3 seconds on their own. You don't need to reload.
- When nothing is running, they still refresh every 15 seconds while GTM is
  open, and again as soon as you return to the NorthGTM window. Refreshing
  pauses while the window is hidden or minimised.
- If loading fails, you see "Couldn’t load accounts" with the reason. Select
  **Try again**.

## Read the Account page

Select an account to open its page. **All accounts** takes you back.

At the top you see the domain, its status and when the run started, and the
note: "Nothing is sent. Approving records your decision only; sending isn’t
connected yet."

### While researching

The page shows **Researching** and "This page updates when the brief is
ready."

### Research brief

**Claims** lists each fact the agent found:

- **Supported:** the claim cites at least one source the agent opened. Under
  it, each source shows its kind (**Web**, **CRM**, **File** or **Person**),
  title, link and "Retrieved" time. Only `http` and `https` links open; other
  addresses are shown as plain text.
- **No source:** the claim cites nothing. Don't rely on it. A draft that uses
  it fails the **Claims cited** check.

If the brief has no claims, you see "This brief has no claims."

**Unknowns** lists what the agent looked for and could not establish, each
with a short note. Unknowns are useful: they tell you what to check yourself
before you reach out. If there are none, you see "No unknowns were recorded."

### Draft

**Draft** shows:

- the channel (**Email**) and "Claims used", the number of brief claims the
  draft relies on;
- the subject and body;
- **Checks**, each marked **Passed** or **Failed**, with a short detail;
- the draft's review status (**Pending**, **Approved** or **Rejected**) and
  **Open in Review**.

You can't edit a draft. Editing before approval is **Planned**.

## When a run fails

A failed run shows "Research didn’t finish", "Stopped at" with the step name
(`research` or `draft`), and the reason.

Common reasons:

| What you see                                                     | What it means                                                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| "returned output that is not a valid ResearchBrief" (or `Draft`) | The model's answer did not match the required format. Common with small local models. |
| "produced no answer (iteration limit … may have been reached)"   | The agent used its step limit without finishing.                                      |
| "research is about account …, expected …"                        | The model wrote the brief for a different domain than the one you entered.            |
| "interrupted by a Brain restart"                                 | The app or Brain stopped while the run was in progress.                               |
| "unexpected error: …"                                            | Something else went wrong, for example the model provider could not be reached.       |

To try again, start a new run with **Research account**. Re-running from the
Account page is **Planned**. For fixes, see
[Troubleshooting](./troubleshooting.md).

If the run never starts, the dialog shows an error instead:

- "Set up a model under Settings → Models first. Cloud and subscription models
  aren’t available for GTM yet." Set up a model as described in
  [Getting started](./getting-started.md#5-set-up-a-model).
- "Research didn’t start" with a reason, for example a missing required input
  or an unknown model platform. The reason is a short message from the Brain,
  such as "inputs.company_domain: Field required". When the Brain gives no
  reason, you see the HTTP status instead, for example "HTTP 503 Service
  Unavailable".
