<div align="center">

<picture>
  <source media="(max-width: 600px)" srcset="./docs/assets/scene-hero-phone.svg">
  <img alt="NorthGTM: AI outreach, with receipts. For founders and small B2B sales teams." src="./docs/assets/scene-hero.svg" width="100%">
</picture>

**[Download](https://github.com/VenkataAnilKumar/NorthGTM/releases/latest)** ·
[Get started](#get-started) ·
[See it catch a mistake](#it-caught-two-wrong-numbers) ·
[Guides](./docs/guides/README.md) ·
[Roadmap](./docs/07-implementation/roadmap.md)

</div>

NorthGTM is an open-source desktop app. Give it a company's website. You get a
research brief and a short email written from it, with a quote from the page
behind each claim or a **No source** mark. You read it, approve it and send it.

## From a website to a draft you can stand behind

<picture>
  <source media="(max-width: 600px)" srcset="./docs/assets/scene-steps-phone.svg">
  <img alt="Research: opens up to 12 of the company’s public pages. Quote: puts the exact words from the page behind each claim. Check: blocks a draft that uses a claim with no source. You decide: approve under your name, then send it yourself." src="./docs/assets/scene-steps.svg" width="100%">
</picture>

Each claim shows its page, its quote and when it was read. A claim with no quote
is marked **No source**, and a draft that uses it can't be approved.

## It caught two wrong numbers

<picture>
  <source media="(max-width: 600px)" srcset="./docs/assets/scene-receipt-phone.svg">
  <img alt="A receipt from a real run on 17 December 2026. The model wrote 14 open deals and 243,700. NorthGTM computed 12 and 244,500. Approval blocked." src="./docs/assets/scene-receipt.svg" width="100%">
</picture>

A local 7B model, on a 4-core CPU with no GPU, summarized a pipeline of example
deals. NorthGTM had already worked out the real figures from the rows, so it
named both mistakes and blocked approval
([see the screen](./docs/assets/readme-caught.png)).

## What you can do with it

<table>
<tr>
<td width="50%" valign="top"><a href="./docs/assets/demo-account-brief.png"><img alt="Research brief for cal.com. Claims are marked Supported with a quote, or No source." src="./docs/assets/screen-brief.webp"></a><br><b>Know the account before you write</b><br>A brief with quoted claims, plus a list of what the agent couldn't find.</td>
<td width="50%" valign="top"><a href="./docs/assets/demo-review-draft.png"><img alt="An email draft in Review. The Claims cited check has failed." src="./docs/assets/screen-review.webp"></a><br><b>Write one email or three</b><br>A short email, or a sequence for days 1, 4 and 8. Each follow-up has to add something new.</td>
</tr>
<tr>
<td width="50%" valign="top"><a href="./docs/assets/demo-digest-review.png"><img alt="A pipeline digest in Review." src="./docs/assets/screen-digest.webp"></a><br><b>See what changed in your pipeline</b><br>New, won, lost and slipped deals from a CSV file or HubSpot, with the deals behind each figure.</td>
<td width="50%" valign="top"><a href="./docs/assets/demo-playbooks.png"><img alt="The Playbooks page." src="./docs/assets/screen-playbooks.webp"></a><br><b>Prepare for a competitor or a launch</b><br>A battlecard from a competitor's own pages. An announcement, a one-pager and slides.</td>
</tr>
<tr>
<td width="50%" valign="top"><b>Work through a list</b><br>Run up to 1,000 accounts as a campaign, now or on a schedule. Every draft still waits for you.</td>
<td width="50%" valign="top"><b>Bring your own agent</b><br>Claude Code and other MCP clients can read the Spaces you pick and start runs. They can't approve or send.</td>
</tr>
</table>

[All features](./docs/02-product/product-catalogue.md)

## Is it for you?

| A good fit if                                           | Not a fit if                           |
| :------------------------------------------------------ | :------------------------------------- |
| You want to check what AI writes before anyone reads it | You want emails sent without a person  |
| You'd rather keep prospect data on your own computer    | You need a built-in contact database   |
| You use Windows 11, macOS 15 or later, or Ubuntu        | You need it in a browser or on a phone |

There's no account to buy and no per-seat price. You pay your model provider if
you use one, or nothing with a local model.

## Get started

You need a model: Ollama on your computer, or your own key for one of 23 cloud
providers.

**Install it.** One [download](https://github.com/VenkataAnilKumar/NorthGTM/releases/latest)
each for Windows, macOS and Ubuntu, with nothing else to set up:
[install the app](./docs/guides/getting-started.md#install-the-app). The
installers aren't signed yet, so Windows and macOS warn first; the guide has the
steps.

**Or run it from source.** This also needs Node.js 22.12 or later in the 22
series, [uv](https://docs.astral.sh/uv/), Docker Desktop and Git.

```bash
git clone --branch v1.2.0 https://github.com/VenkataAnilKumar/NorthGTM.git
```

This gets [release 1.2.0](https://github.com/VenkataAnilKumar/NorthGTM/releases/tag/v1.2.0).
Then follow [run from source](./docs/guides/getting-started.md#run-from-source).

The installers are tested on GitHub's Windows, macOS and Ubuntu machines, not
yet on a person's own Windows computer or Mac. NorthGTM hasn't been tested with
real HubSpot accounts and mailbox providers.

<details>
<summary><b>Where your data goes</b></summary>
<br>

Briefs, drafts and decisions stay in a database on your computer, and everything
listens on `127.0.0.1` only. These requests leave it: the pages a run opens, your
search server, your model provider if you use a cloud model, HubSpot or your
mailbox if you connect them, and GitHub to check for updates. If you turn on the
MCP server, what your agent reads goes to its own provider.

[Security and privacy](./docs/guides/security-and-privacy.md)

</details>

<details>
<summary><b>The checks every outreach draft has to pass</b></summary>
<br>

**Claims cited**, **No banned phrases**, **Merge fields filled**, **Recipient not
human-owned** (VP and C-level contacts are left to a person by default),
**Recipient not suppressed** and **Length** (90 words by default).

Small local models write weaker drafts. The checks stop a bad one from being
approved; they don't make it good.

</details>

<details>
<summary><b>How it's built</b></summary>
<br>

| Part            | Folder                                     | What it is                                                                |
| :-------------- | :----------------------------------------- | :------------------------------------------------------------------------ |
| Desktop app     | [`src/`](./src), [`electron/`](./electron) | Electron and React                                                        |
| Brain           | [`backend/`](./backend)                    | Python agent runtime on `127.0.0.1`, first free port from 5001            |
| GTM library     | [`libs/`](./libs)                          | Evidence, checks, review and the playbook runner. Agents run on CAMEL-AI. |
| Platform server | [`server/`](./server)                      | FastAPI, PostgreSQL and Redis on `127.0.0.1`; port 3001 from source       |

</details>

<br>

<a href="https://github.com/VenkataAnilKumar/NorthGTM/releases/latest">
<picture>
  <source media="(max-width: 600px)" srcset="./docs/assets/scene-end-phone.svg">
  <img alt="Research your first account. Download free." src="./docs/assets/scene-end.svg" width="100%">
</picture>
</a>

[Documentation](./docs/README.md) · [Contributing](./.github/CONTRIBUTING.md) ·
[Security policy](./.github/SECURITY.md) · [Apache License 2.0](./LICENSE)
