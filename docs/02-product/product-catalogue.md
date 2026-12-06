# Features

What NorthGTM does today. For who it's for and how the pieces fit, see the
[product overview](product-overview.md).

## GTM

Desktop app only. Open **GTM** in the Home sidebar.

### Accounts

**Accounts** lists each company you've researched, one row per domain, with
its status and source, claim and unknown counts. It refreshes every 3 seconds
while a run is researching, every 15 seconds otherwise, and covers the newest
200 runs. See [Research an account](../guides/researching-accounts.md).

### Account page

The account page shows the newest run's research brief, draft and checks, with
a link to the draft in Review. A failed run shows the step it stopped at and
why. A run that is researching can be cancelled from **Accounts** or the
account page. See [Research an account](../guides/researching-accounts.md#read-the-account-page).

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

The agent writes an email of up to 90 words using only claims from the brief,
and connects your offer to them.
Five checks run on every draft: **Claims cited**, **No banned phrases**,
**Merge fields filled**, **Recipient not human-owned** and **Length**. A
failing check blocks approval. See
[Draft checks and approval](../06-technical/approval-and-send-policy.md).

### Review

**Review** holds every draft until a named person approves or rejects it, with
the brief under **Evidence**. Decisions are final. The queue refreshes every 10
seconds and shows the newest 200 items. See
[Review and approve drafts](../guides/reviewing-drafts.md).

## Agent workspace

Open-ended agent work, organised as **Spaces** that hold **Sessions**.

### Sessions

A Session is a conversation with agents about one piece of work, with its own
files, history and window. Sessions belong to a Space.

### Agents and tools

Run a single agent or a team of agents. Add your own workers with **Add
worker**, or connect remote sub-agents. Agents use toolkits for files,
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
