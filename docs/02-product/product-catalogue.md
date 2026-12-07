# Features

What NorthGTM does today. For who it's for and how the pieces fit, see the
[product overview](product-overview.md).

## GTM

Desktop app only. The app opens on **Home**. From **Sessions**, select
**GTM** in the sidebar to come back.

### Home

**Home** shows the current Space's GTM work on one screen: **Needs review**
(drafts waiting, each marked **Ready to approve** or with how many checks
failed), **Researching** (runs in progress) and **Recent accounts**. Each
section shows up to 5 rows and links to **Review** or **Accounts**. **Research
account** and **Account research and outreach** under **Start from a playbook**
both open the research form.

### Setup on Home

When you have no GTM research yet, in any Space, **Home** shows **Set up
GTM** with three steps: **Choose a model** (set one up in place, or open
**Settings** > **Models**; **Ollama** is offered first), **Create your GTM
Space** (name a Space, then save who it writes to, target companies and
offer) and **Research your first account**, which ends at **Open Review** or
**Open brief**. Each step checks what is already set up, so setup resumes
where you left off. **Skip for now** leaves an empty Home with **Research
account** and **Set up this Space**. Whether setup is finished is kept on
this device only. See
[Getting started](../guides/getting-started.md#set-up-gtm-on-home).

### Spaces and GTM settings

GTM work belongs to a Space. The Space switcher at the top of the GTM sidebar
picks the current Space, and **Home**, **Accounts** and **Review** show only
its runs, accounts and drafts. The pending count on **Review** counts only its
drafts.

Each Space has a **GTM** tab with its settings:

- **Ideal customer profile**: **Who to write to**, **Target companies** and
  **Offer**. **Research account** opens with **Who to write to** and **Offer**
  filled in.
- **Brand voice**: **Tone** and an **Example email**. Drafts follow the
  example's style and length, never its facts.
- **Send policy**: **Word limit** (10 to 500, default 90), **Banned phrases**
  (up to 100) and **Write by hand from** (default **VP**).

Saving checks the Space's pending drafts again. See
[Set up a Space for GTM](../guides/space-gtm-settings.md).

### No Space

Runs researched before Spaces had GTM settings, or while no Space existed,
belong to no Space. They are
listed in a **No Space** group on **Accounts** and **Review** until you select
**Move to** the current Space. Their drafts are then checked against that
Space's send policy and appear in its **Review** and on **Home**.

### Accounts

**Accounts** lists each company the current Space has researched, one row per
domain, with its status and source, claim and unknown counts. It refreshes
every 3 seconds while a run is researching, every 15 seconds otherwise, and
covers the Space's newest 200 runs. See
[Research an account](../guides/researching-accounts.md).

### Account page

The account page shows the newest run's research brief, draft and checks, with
a link to the draft in Review. A failed run shows the step it stopped at and
why. A run that is researching can be cancelled from **Accounts** or the
account page. See [Research an account](../guides/researching-accounts.md#read-the-account-page).

### Account Sessions

**New session** on the account page starts a Session about the account. You
say what it should work on and pick its Space; the account's newest research
brief, with its sources, goes into the first message. The Session runs as a
team of agents. The menu next to **New session** lists the account's
**Earlier sessions** so you can reopen them. Sessions started this way show
the account's domain in the Session list and "Account: {domain}" in their
header. See
[Research an account](../guides/researching-accounts.md#work-on-an-account-in-a-session).

### Research an account

**Research account** starts a run from a company website, the role to write
to, an optional offer and a contact. The agent can open public web pages only;
private and local network addresses are blocked, and so are addresses that
contain the role or the offer. Each agent step is capped at 20 model calls, a
run at 10 minutes, and 2 runs research at once. See
[Research an account](../guides/researching-accounts.md).

### Research briefs

Each claim in a brief is **Supported** when it cites a page the agent opened
during the run, or **No source** otherwise. Cited pages the agent never opened
are removed and listed under **Unknowns**, with everything else the agent
couldn't establish. See
[Sources and citations](../06-technical/evidence-and-citation-model.md).

### Drafts and checks

The agent writes an email within the Space's word limit using only claims from
the brief, and connects your offer to them. Five checks run on every draft:
**Claims cited**, **No banned phrases**, **Merge fields filled**, **Recipient
not human-owned** and **Length**. A failing check blocks approval. See
[Draft checks and approval](../06-technical/approval-and-send-policy.md).

### Review

**Review** holds every draft in the current Space until a named person
approves or rejects it, with the brief under **Evidence**. Decisions are
final. The queue refreshes every 10 seconds and shows the newest 200 items.
See [Review and approve drafts](../guides/reviewing-drafts.md).

## Agent workspace

Open-ended agent work, organised as **Spaces** that hold **Sessions**.

### Sessions

A Session is a conversation with agents about one piece of work, with its own
files, history and window. Sessions belong to a Space.

### Agents and tools

Run a single agent or a team of agents. Add your own agents with **Add
agent**, or connect remote sub-agents. Under **Start from a role**,
**Researcher** fills in a research agent with the Search toolkit and
**Writer** a writing agent with the File Write toolkit; both are told to cite
only research and never send. Agents use toolkits for files,
documents, spreadsheets, slides, code and search, plus **Skills** you add.
Each agent step is capped at 200 model calls.

### Browser and terminal

Agents can use an embedded browser and a terminal, shown as panes in the
Session.

### MCP tools and connectors

Add local or remote MCP servers under **Settings** > **MCP & Tools**. Built-in
connectors include Gmail, Google Calendar, Notion, Slack, LinkedIn and GitHub.
Connectors you enable in a Session can send messages or post on your behalf.

### Triggers

Start agent tasks on a schedule, from a webhook, or from Slack, and see each
run in the activity log. Webhook triggers need the local server to be
reachable from the internet.

### Memory

**Space Memory** and **Session memory** keep notes agents can reuse. **Auto
Memory** saves notes for you; you can confirm, archive and consolidate them.

### Git checkpoints

A Space's files are tracked in Git. Each task records a **Checkpoint**, and you
can create a **Save point** from the Space menu.

### Approval modes

Choose how much an agent can do without asking: **Read only**, **Ask me
first**, **Approve for me** or **Full access**. The mode applies to new tasks.

## Models

Use your own API key for one of 23 cloud providers, or a local model served by
Ollama, vLLM, SGLang, LM Studio or llama.cpp. GTM runs use the model marked
**Set as default** under **Settings** > **Models**, or the first valid one.
Models offered through a NorthGTM account can't be used for GTM research. See
[Getting started](../guides/getting-started.md#set-up-a-model) and
[model capabilities](../model-capabilities.md).

## Desktop app

NorthGTM runs as a desktop app on Windows, macOS and Linux, in light and dark
themes and 11 languages. A local server on your machine stores settings and
chat history. See [Getting started](../guides/getting-started.md).

## Not available yet

These are on the [roadmap](../07-implementation/roadmap.md):

- Sending approved drafts from NorthGTM.
- CRM connections.
- Buying signals.
- Campaigns.
- Playbooks other than account research and outreach.
- GTM research in the web build.
