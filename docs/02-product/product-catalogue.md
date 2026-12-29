# Features

What NorthGTM does today. For who it's for and how the pieces fit, see the
[product overview](product-overview.md).

## GTM

Desktop app only. The app opens on **Home**, and **Home** on the app rail
always brings you back. **Agents** in the GTM sidebar opens the Session area;
select **GTM** in its sidebar to come back.

### Home

**Home** shows the current Space's GTM work on one screen. Its headline says
how many drafts wait for you and how many accounts are being researched; the
cabin's windows light up while research runs. Below are **Needs review** (each
draft marked **Ready to approve** or **Blocked** with the checks that failed),
**Researching** and **Recent accounts**, up to 5 rows each. **Research account**
opens the research form, and **Start from a playbook** lists all five playbooks.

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

Saving checks the Space's pending drafts again. The same settings are under
**Settings** > **Space GTM settings**. A Space whose settings were never saved
starts with the **Who to write to** and **Offer** you set under **GTM defaults
for new Spaces** in **Settings** > **General**. See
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
every 3 seconds while a run is researching, every 15 seconds otherwise. It
covers every account in the Space, 100 at a time with **Show more**, and
searches by website or company name; an account imported from HubSpot shows
its company name. See
[Research an account](../guides/researching-accounts.md).

### Account page

The account page shows the newest run's research brief, draft and checks, with
a link to the draft in Review. A failed run shows the step it stopped at and
why. A run that is researching can be cancelled from **Accounts** or the
account page. **Activity** lists the account's runs, Sessions and review
decisions, newest first; select a Session to reopen it. See
[Research an account](../guides/researching-accounts.md#read-the-account-page).

### Account Sessions

**New session** on the account page starts a Session about the account. You
say what it should work on and pick its Space; the account's newest research
brief, with its sources, goes into the first message. The Session runs as a
team of agents. The menu next to **New session** lists the account's
**Earlier sessions** so you can reopen them. Sessions started this way are
grouped under the account's domain at the top of the **Agents** sidebar and
show "Account: {domain}" in their header.

An account Session always runs in **Ask me first**, or **Read only** when its
Space does. Any tool call that can send a message to another person, such as
an email, a Slack message or a calendar invite, waits for your approval, one
call at a time. **Full access** and saved **Always allow** rules don't skip
it. See [account Sessions](../06-technical/approval-and-send-policy.md#account-sessions)
and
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
the brief, and connects your offer to them. Six checks run on every draft:
**Claims cited**, **No banned phrases**, **Merge fields filled**, **Recipient
not human-owned**, **Recipient not suppressed** and **Length**. A failing check blocks approval. See
[Draft checks and approval](../06-technical/approval-and-send-policy.md).

### Review

**Review** holds every draft in the current Space until a named person
approves or rejects it, with the brief under **Evidence**. Decisions are
final. It shows one draft at a time: the list on the left, the draft in the
middle, its checks and your decision on the right. The list shows 100 drafts at a
time with **Show more** and refreshes every 10 seconds.
See [Review and approve drafts](../guides/reviewing-drafts.md).

### Notifications

When a run finishes while the app is open, a notice names the account:
"Draft ready for review", "Research failed" with the reason, or "Research
cancelled". **Open Review** or **Open account** on the notice switches to the
run's Space and opens it. Notices come for runs in every Space.

### Search

Global search (Cmd/Ctrl+K) finds the current Space's accounts by website or
company name, the claims in each account's newest brief, and its drafts,
across every record in the Space. An account or claim opens the
account page; a pending draft opens **Review**, and a decided one its account
page.

### Usage

**Settings** > **Usage** shows, per Space, the accounts researched, runs by
state and drafts by review status, counted on this device. Model calls and
tokens aren't counted. **All Spaces** shows each Space's accounts and pending
drafts.

### Deleting GTM data

**Delete account** on an account page, **Delete** for ticked accounts on
**Accounts**, and **Delete run** on a run delete them with their briefs,
drafts, decisions, contacts and linked Sessions, after showing counts and
taking a typed name. **Delete old records** in a Space's settings deletes runs
older than 30 to 3,650 days, once a day while NorthGTM is open; it's off by
default. **Delete Space** also deletes the Space's GTM data and the mailbox
password and HubSpot key stored for it. **Deleted records** lists each
deletion with counts, the name and the time, without content. Deleted text
can't be read back from the database file. See
[Delete GTM data](../guides/deleting-gtm-data.md).

### MCP server

An agent on the same computer, such as Claude Code, reads the Spaces you allow
and starts runs through 14 tools. It connects with a local address and a
token. Its runs use the model selected in NorthGTM, count toward a daily limit
of 20 by default, and say "Started by an MCP agent."; the drafts go to
**Review**. It can't approve, delete or send. **Calls** lists the newest 500
calls. Off by default. See
[Connect an agent over MCP](../guides/connecting-agents.md) and the
[MCP server reference](../06-technical/mcp-server-reference.md).

## Agent workspace

Open-ended agent work, organised as **Spaces** that hold **Sessions**. A
Space is a market or team you sell to. **Agents** in the GTM sidebar opens
the Session area.

### Sessions

A Session is a conversation with agents about one piece of work, with its own
files, history and window. Sessions belong to a Space. A new Session offers
four GTM starters: **Research an account**, **Prepare for a call**, **Answer a
reply** and **Compare a competitor**. Each fills in a prompt for you to edit
and send.

### Agents and tools

Run a single agent or a team of agents. New Sessions start as a team. The
first new Session adds **Researcher** and **Writer** agents to your agent
list; one you remove isn't added again. Add your own agents with **Add
agent**, or connect remote agents under
**Settings** > **Agent roles**. Under **Start from a role**, **Researcher**
fills in a research agent with the Search toolkit and **Writer** a writing
agent with the File Write toolkit; both are told to cite only research and
never send. Agents use toolkits for files,
documents, spreadsheets, slides, code and search, plus **Skills** you add.
Each agent step is capped at 200 model calls.

### Browser and terminal

Agents can use an embedded browser and a terminal, shown as panes in the
Session.

### MCP tools and connectors

Add local or remote MCP servers under **Settings** > **Connectors**. Built-in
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
can create a **Save point** from the Space menu. Git tracking and the remote
policy are under **Advanced** on the Space's **Space settings** tab, and **Use
a local folder** under **Advanced** when you create a Space.

### Approval modes

Choose how much an agent can do without asking: **Read only**, **Ask me
first**, **Approve for me** or **Full access**. The mode applies to new tasks.
Account Sessions always use **Ask me first**, or **Read only** when the Space
does.

## Models

Use your own API key for one of 23 cloud providers, or a local model served by
Ollama, vLLM, SGLang, LM Studio or llama.cpp. GTM runs use the model marked
**Set as default** under **Settings** > **Models**, or the first valid one.
Models offered through a NorthGTM account can't be used for GTM research. See
[Getting started](../guides/getting-started.md#set-up-a-model) and
[model capabilities](../model-capabilities.md).

## Desktop app

NorthGTM runs as a desktop app on Windows 11, macOS 15 or later and Ubuntu 22.04
and 24.04, in light and dark themes and 11 languages. The installer includes the
local server that stores settings and chat history on your machine. A dusk picture
frames the window; **Scene** under **Settings** > **General** turns it off. See [Getting started](../guides/getting-started.md).

## Not available yet

These are on the [roadmap](../07-implementation/roadmap.md):

- Sending approved drafts from NorthGTM.
- CRM connections other than importing from HubSpot.
- Buying signals.
- GTM research in the web build.
