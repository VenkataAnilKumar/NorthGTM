<div align="center">

![NorthGTM](./docs/assets/readme-header.png)

**Research accounts, draft outreach and summarize your pipeline with AI agents
that run on your machine. Every claim cites a page the agent opened. A person
approves every draft. NorthGTM never sends anything.**

[Getting started](./docs/guides/getting-started.md) ·
[Guides](./docs/guides/README.md) ·
[Product overview](./docs/02-product/product-overview.md) ·
[Roadmap](./docs/07-implementation/roadmap.md) ·
[License](./LICENSE)

</div>

---

NorthGTM is an open-source desktop app for founders and small B2B sales teams.
Give it a company's website: it opens the company's pages, writes a research
brief in which each claim quotes the page it came from, and drafts a short
email from those claims. The draft waits in Review until a person approves it
with their typed name. To send, you copy the text or save it to your mailbox's
drafts folder and send it yourself.

It runs with a local model through Ollama, or with your own key for a cloud
provider. Briefs, drafts and decisions stay in a database on your computer.

## What it looks like

Results of test runs on 2026-12-17 with Qwen2.5 3B and 7B models served by
Ollama on a 4-core CPU with no GPU, shown in the app as of 2026-12-23. The deal
exports are example data.

### A brief where every claim shows its source

The agent opened cal.com. Each **Supported** claim quotes the page it came from,
with the URL and when it was read. A claim without a quote on an opened page is
marked **No source**: it can't go into a draft.

![Research brief for cal.com with quoted, sourced claims](./docs/assets/demo-account-brief.png)

### Checks that block a bad draft

The 3B model's draft relied on a claim with no source. **Claims cited** failed,
so Approve stays blocked until a person edits the draft or rejects it.

![Review showing a draft with the Claims cited check failed](./docs/assets/demo-review-draft.png)

### A pipeline digest with numbers worked out in code

Load two deal exports. NorthGTM computes open, new, won, lost, slipped and
closing deals from the rows, and the Analyst writes the summary. In this run
the 7B model wrote "14 deals" and "243,700"; the computed figures are 12 and
244,500. **Figures traced** caught both numbers.

![Pipeline digest in Review with the Figures traced check failed](./docs/assets/demo-digest-review.png)

Each figure lists the deals behind it.

![Pipeline digest figures: open deals, deals by stage, new, won](./docs/assets/demo-digest-figures.png)

### Five playbooks

![Playbooks page listing account outreach, battlecard, launch kit, sequence and pipeline digest](./docs/assets/demo-playbooks.png)

## What you can do

| Task                         | What NorthGTM does                                                                                                             |
| :--------------------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| **Account research + email** | Opens up to 12 pages, writes a brief with quoted claims, drafts an email from them. With search set up, runs up to 5 searches. |
| **Outbound sequence**        | Three emails for days 1, 4 and 8. Each follow-up must add a cited claim the earlier emails didn't use.                         |
| **Competitive battlecard**   | Cited claims from a competitor's own pages, set against your offer. Download as Markdown.                                      |
| **Launch kit**               | From your launch page: an announcement email, a one-pager and 5 to 8 slides. Download the slides as `.pptx`.                   |
| **Pipeline digest**          | Compares a deals export (CSV or HubSpot) with the previous one; each number in the summary must match a computed figure.       |
| **Review**                   | Approve, reject or edit. Approve needs every check to pass and your name. Each decision is recorded.                           |
| **Save to drafts**           | Puts an approved email in your mailbox's drafts folder over IMAP, with an unsubscribe line. Suppressed addresses are refused.  |
| **Account import**           | A CSV of up to 1,000 websites, or HubSpot, read-only: up to 10,000 companies and 50,000 contacts.                              |
| **Campaigns**                | Run a playbook over up to 1,000 accounts. Accounts queue and run one at a time by default; every draft goes to Review.         |
| **Scheduled runs**           | Starts a campaign run or a HubSpot pipeline digest once, daily, weekly or monthly, while NorthGTM is open.                     |
| **MCP server**               | Your own agent, such as Claude Code, reads the Spaces you tick and starts runs. It can't approve, delete or send.              |
| **Deleting data**            | Delete an account, a run or a Space's GTM data, or have a Space delete records past an age you set. Each deletion is logged.   |
| **Sessions**                 | Open-ended agent work with Researcher, Writer and Analyst roles, a browser, a terminal and files.                              |

Every outreach draft runs six checks: **Claims cited**, **No banned phrases**,
**Merge fields filled**, **Recipient not human-owned** (VP and C-level contacts
are left to a person by default), **Recipient not suppressed** and **Length**
(90 words by default).

## Models

- **Local:** Ollama, vLLM, SGLang, LM Studio or llama.cpp. With a local model a
  run opens up to 5 pages, runs up to 2 searches and has 30 minutes.
- **Cloud:** 23 providers, with your own API key.

The model must call tools. Small local models write weaker briefs and drafts,
as the screens above show; the checks stop a weak draft from being approved,
but they don't make it good.

## Get started

NorthGTM runs from source; there are no installers yet. You need
Node.js 18 to 22, [uv](https://docs.astral.sh/uv/), Docker Desktop and Git.

```bash
git clone https://github.com/VenkataAnilKumar/NorthGTM.git
```

Then set two secrets for the local server, start it with Docker and start the
app. The [getting started guide](./docs/guides/getting-started.md) has every
step, then walks you through choosing a model, creating a Space and
researching your first account.

Not tested yet:

- macOS and Windows. NorthGTM has been tested on Linux.
- Real HubSpot accounts and mailbox providers. Both were tested against
  stand-in services.

## How it's built

| Part            | Folder                                     | Runs                                                                                         |
| :-------------- | :----------------------------------------- | :------------------------------------------------------------------------------------------- |
| Desktop app     | [`src/`](./src), [`electron/`](./electron) | Electron and React. Accounts, Review, Deals, Campaigns, Sessions.                            |
| Brain           | [`backend/`](./backend)                    | Python agent runtime on `127.0.0.1`, first free port from 5001. Runs playbooks, opens pages. |
| GTM library     | [`libs/`](./libs)                          | Evidence, checks, review and the playbook runner. Agents run on CAMEL-AI.                    |
| Platform server | [`server/`](./server)                      | FastAPI, PostgreSQL and Redis on `127.0.0.1:3001`. Accounts, models, history.                |

Everything listens on `127.0.0.1` only. What leaves your machine: requests to
the pages a run opens, to your search server, to your model provider if you
use a cloud model, to HubSpot or your mailbox if you connect them, and to
GitHub to check for updates when the app starts. If you turn on the MCP
server, what your agent reads goes to its own provider. See
[Security and privacy](./docs/guides/security-and-privacy.md).

## Documentation

- [Guides](./docs/guides/README.md): research, playbooks, review, campaigns,
  scheduled runs, pipeline digest, connecting an agent over MCP, deleting
  data, troubleshooting.
- [Documentation index](./docs/README.md): product, specs, architecture and
  roadmap.
- [Contributing](./CONTRIBUTING.md) and [Security policy](./SECURITY.md).

## License

[Apache License 2.0](./LICENSE).
