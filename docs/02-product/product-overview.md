# NorthGTM product overview

For founders and small B2B sales teams who research and write their own
outreach, NorthGTM is a local-first GTM agent platform that researches an
account, cites a source for every claim, and blocks any draft a person hasn't
approved. Unlike AI SDRs and data platforms, it enforces evidence and human
approval and keeps data on your machine.

## What NorthGTM does

You give NorthGTM a company website, the role you want to reach and a contact.
An agent reads the company's public web pages and writes a research brief. Each
claim in the brief cites a page the agent opened during the run. Anything it
couldn't establish is listed as an unknown, not guessed.

A second agent writes a short email from the brief, using only cited claims.
NorthGTM then runs six checks on the draft. A draft that fails any check can't
be approved.

Each Space holds its own GTM settings: who you write to, your offer, your
brand voice and the send policy its drafts are checked against. Its accounts
and drafts stay apart from other Spaces'.

Every draft waits in **Review** until a named person approves or rejects it.
The decision is recorded with the reviewer's name and time, and it is final.
NorthGTM doesn't send email: copy the approved draft into your own mail client.

Your runs, briefs, drafts and decisions are stored on your machine. Model calls
go to the provider you choose, or stay local if you run a local model. Your own
agent can read your accounts and start runs through a
[local MCP server](../guides/connecting-agents.md); it can't approve or send.

## How it works

1. Set who you write to, your offer and your send policy on a Space's **GTM**
   tab.
2. The app opens on **Home**. Select **Research account**.
3. The agent researches the account from its public web pages.
4. You get a research brief: claims with sources, and unknowns.
5. The agent writes a draft from the cited claims, and NorthGTM checks it.
6. The draft goes to **Review**, and **Home** shows it under **Needs review**.
7. You read the draft and its evidence, then approve or reject it.

See [Set up a Space for GTM](../guides/space-gtm-settings.md),
[Research an account](../guides/researching-accounts.md) and
[Review and approve drafts](../guides/reviewing-drafts.md).

## What you need

- The NorthGTM desktop app on Windows, macOS or Linux. GTM research doesn't
  run in the web build.
- Docker Desktop, for the local server that stores your settings.
- A model that can call tools: your own API key for one of 23 cloud providers,
  or a local model served by Ollama, vLLM, SGLang, LM Studio or llama.cpp.

Models offered through a NorthGTM account can't be used for GTM research.
[Getting started](../guides/getting-started.md) covers installation and model
setup.

## Beyond GTM

The same app runs open-ended agent work in **Sessions**: agents with a browser,
a terminal, MCP tools, triggers and memory. A new Session starts as a team
with **Researcher** and **Writer** agents and offers GTM starters such as
**Prepare for a call** and **Answer a reply**. Start a Session from an account
page to work on that account with its research brief attached. Such a Session
always asks first, and any message to another person waits for your approval.
See [Features](product-catalogue.md).

## Learn more

- [Features](product-catalogue.md)
- [Getting started](../guides/getting-started.md)
- [Security and privacy](../guides/security-and-privacy.md)
- [Outreach compliance](../guides/outreach-compliance.md)
- [Release notes](../guides/release-notes.md)

What's planned next is on the [roadmap](../07-implementation/roadmap.md).
