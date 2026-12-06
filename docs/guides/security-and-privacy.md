# Security and privacy

Status: Draft · Updated: 2026-12-06

NorthGTM is local-first: it runs on your machine and keeps its data there. This
guide explains what is stored locally, what leaves your machine during GTM
research, how the research tool is restricted, how credentials are handled,
and the limits you should know about. It covers the GTM screens (Accounts and
Review). For the wider platform, see the [security policy](../../SECURITY.md).

## What stays on your machine

| Data                                                               | Where it is stored                                                                           |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| GTM runs: inputs, contact details, research briefs, drafts, checks | `~/.northgtm/gtm.sqlite3` (change it with `NORTHGTM_GTM_DB_PATH`)                            |
| Review decisions: status, reviewer name, time, reason              | The same file                                                                                |
| Your reviewer name for **Reviewing as**                            | The app's local storage on this device                                                       |
| Model settings, including API keys                                 | The local platform server's PostgreSQL database, in the Docker volume `server_postgres_data` |
| Agent working files for Sessions                                   | `~/.northgtm/workspace` by default (`NORTHGTM_WORKSPACE`)                                    |

There is no hosted NorthGTM service involved in GTM research. Runs and
decisions are never uploaded by NorthGTM.

To remove all GTM runs and decisions, quit NorthGTM and delete
`~/.northgtm/gtm.sqlite3`. There is no button for deleting a single run or
account yet.

## What leaves your machine

During a research run, two kinds of requests go out.

### Calls to your model provider

The run sends prompts to the model you set up under **Settings → Models**. The
prompts include:

- the inputs you entered: company website, **Who to write to** and **Offer**;
- the contact's name and title (or seniority);
- the text of every web page the agent opens;
- the research brief, when the draft is written.

If you use a cloud provider, this data goes to that provider under their terms.
If you use a local model, such as Ollama on `localhost`, it stays on your
machine. The contact email is stored locally but is not included in the
prompts.

### Web pages the agent opens

The research agent fetches public web pages, usually on the company's own
site. Those sites see a request from your network with the user agent
`NorthGTM-research`. The agent decides which pages to open; you don't approve
each page.

When you select a source link on the Account page or in **Evidence**, it opens
in your own browser like any other link.

### What never leaves

- **Nothing is sent to the contact.** NorthGTM has no sending capability yet.
  Approving a draft only records your decision.
- Nothing is written to a CRM. CRM connections are **Planned**.

## How the research tool is restricted

GTM agents get exactly one tool, a read-only page fetcher. It:

- only makes `GET` requests, over `http` or `https`;
- refuses private, loopback, link-local, reserved and multicast addresses, so
  the agent can't reach `localhost`, your router or other machines on your
  network;
- checks the address once and connects to that same address, so a site can't
  switch to an internal address between the check and the request;
- re-checks every redirect, and follows at most 4;
- reads at most 400,000 bytes of a page and passes at most 12,000 characters of
  text to the model;
- only reads HTML, plain text and JSON;
- gives up after 20 seconds.

The research step has the fetcher. The draft step has no tools at all.

`NORTHGTM_GTM_ALLOW_PRIVATE_FETCH=1` turns off the private address block. It
exists for automated tests that serve pages from `localhost`. Don't set it in
normal use.

### Checks on what the agent reports

- Every page the fetcher opens is recorded. A web source the agent cites but
  never opened is removed from the brief, and the removal is listed under
  **Unknowns**.
- A draft that relies on an unsourced claim fails **Claims cited** and can't be
  approved.
- A person must approve every draft. A playbook can't skip Review.

## Credentials

- You enter model API keys under **Settings → Models**. They are stored by the
  local platform server, in its database on your machine.
- When a run starts, the app passes the model settings to the Brain for that
  run. The API key is used for the run's model calls and is **not** saved with
  the run in `gtm.sqlite3`. The provider name, model name and endpoint address
  are saved.
- The desktop app protects the Brain's GTM endpoints with a random key that
  only the app's own window receives. Other programs on your machine can't call
  them without it.
- Treat `server/.env` and `.env.development` as private. Don't commit them.

## Limits to know about

- **Not a sandbox.** NorthGTM's protections reduce accidental and
  model-initiated risk. They are not an operating-system sandbox. Anything
  running as your user can read your files, including `gtm.sqlite3`.
- **Local files are not encrypted by NorthGTM.** `gtm.sqlite3` holds contact
  names, titles and emails in plain form. Rely on your disk encryption.
- **The local database uses default settings.** `server/docker-compose.yml`
  starts PostgreSQL with a default password and publishes it on port 5432, and
  Redis on port 6379. On a shared network, change the password in your copy
  and keep those ports closed to other machines.
- **Web pages are untrusted.** A page can contain text written to mislead the
  model. The tool limits above, the source checks and human review reduce the
  impact, but you should still read the **Evidence** before approving.
- **Reviewer names are typed, not verified.** Anyone using the app on this
  device can enter any name in **Reviewing as**. Signed-in reviewers are
  **Planned**.
- **Some model provider settings are skipped.** GTM runs use the model's direct
  settings and skip some provider-specific handling that Sessions use (effort
  settings, Azure and Bedrock handling).

## Report a vulnerability

Don't open a public issue for a security problem. Use GitHub's private
vulnerability reporting for
[VenkataAnilKumar/NorthGTM](https://github.com/VenkataAnilKumar/NorthGTM/security/advisories/new),
and include a description, steps to reproduce and the potential impact. The
[security policy](../../SECURITY.md) explains response times and disclosure.
