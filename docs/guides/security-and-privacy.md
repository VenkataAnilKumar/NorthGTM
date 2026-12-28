# Security and privacy

NorthGTM runs on your machine and stores its data there. Your model provider
sees what the agent reads and writes during a run, and websites see the pages
the agent opens.

## What stays on your machine

| Data                                                                   | Where it's stored                                                                   |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| GTM runs: inputs, contacts, research briefs, drafts, checks, decisions | `~/.northgtm/gtm.sqlite3`, or the path in `NORTHGTM_GTM_DB_PATH`                    |
| Accounts and contacts imported from HubSpot                            | `~/.northgtm/gtm.sqlite3`, or the path in `NORTHGTM_GTM_DB_PATH`                    |
| Deal exports and pipeline digests                                      | `~/.northgtm/gtm.sqlite3`, or the path in `NORTHGTM_GTM_DB_PATH`                    |
| Mailbox password and HubSpot key, encrypted with the OS keychain       | `~/.northgtm/secure/workspace-secret-vault.v1.json`                                 |
| Your **Reviewing as** name, **GTM defaults for new Spaces**            | The app's local storage on this device                                              |
| Account, model settings and API keys, Session chat history             | The local server's PostgreSQL database, in the Docker volume `server_postgres_data` |
| MCP settings, the token as a hash, and the newest 500 calls            | `~/.northgtm/gtm.sqlite3`, or the path in `NORTHGTM_GTM_DB_PATH`                    |
| Session working files                                                  | `~/.northgtm/workspace`, or the path in `NORTHGTM_WORKSPACE`                        |

These are the source version's places. The installed app keeps everything in
one folder, `.northgtm-desktop` in your home folder: on Windows
`C:\Users\{you}\.northgtm-desktop`, on macOS and Ubuntu
`~/.northgtm-desktop`. The `~/.northgtm` paths above are inside it, as
`.northgtm-desktop/.northgtm`, and its PostgreSQL database is in `server`. It
doesn't read or change the source version's data.

NorthGTM has no hosted service. It doesn't upload your runs, drafts or
decisions anywhere.

Model API keys aren't saved with GTM runs. The local server stores them and
returns them to the app when a run or Session needs them. A campaign run
holds its model key in the Brain's memory until it ends, is paused or
NorthGTM closes, and a scheduled digest until its run ends or NorthGTM
closes; neither is written to the GTM database or returned. A schedule
stores its run settings on the local server, without a model key. While the
MCP server is on, the Brain also holds the selected model's key in memory,
until you turn the server off, sign out or close NorthGTM. A
request the Brain refuses as invalid is logged without the values sent, so a
key in it isn't logged.

## What your model provider sees

If you use a cloud model, the provider receives everything in the run's
prompts:

- the company website, **Who to write to** and **Offer**;
- the contact's name and title, or their seniority;
- the text of every page the agent opens, up to 12,000 characters per page;
- search result titles, addresses and snippets;
- the research brief, when the draft is written.

The contact email isn't sent to the model. A contact picked from HubSpot, or
matched by a campaign's title words, is sent like a typed one; other imported
contacts aren't sent. With a local model, such as Ollama
on `localhost`, none of this leaves your machine.

For a pipeline digest, the provider receives the figures and up to 10 deals
per figure: their IDs, names, stages, amounts and close dates, and their
values before for a change. The other deals aren't sent.

Each provider has its own rules for logging, retention and training on API
data. Read your provider's data-use terms before you research real contacts.

## What websites see

The agent requests pages from your network with the user agent
`NorthGTM-research`. It chooses which pages to open; you don't approve each
one. NorthGTM doesn't save copies of the pages it opens.

- **robots.txt:** before each page, and each redirect, the agent reads the
  site's `robots.txt` and obeys the rules for `NorthGTM`, or for `*`. If
  `robots.txt` answers 429 or 5xx, or doesn't answer in 10 seconds, the run
  opens nothing on that site. Answers are kept for 1 hour.
- **Request spacing:** requests to one site start at least 2 seconds apart,
  across all runs, or the site's `Crawl-delay` if longer, up to 30 seconds.
- **Browser:** in the desktop app, the agent can open a page in a hidden
  browser that runs the page's scripts. Each page gets a fresh in-memory
  session that is cleared afterwards. The browser refuses every request,
  scripts and frames included, to a private or local address, and stops a
  page after 20 seconds.
- **Search:** with search set up, the agent's search queries go to your
  SearXNG instance, and from there to the search engines it uses, or to
  Google with your key. A query that contains any run field except
  **Company website**, such as the contact's name or the **Offer**, is
  refused. Search results aren't sources: the agent
  can cite only pages it opened.

If you set a proxy under **Settings** > **General** > **Network Proxy**, the
agent opens pages through it, and the proxy sees every page address the agent
requests. Without that setting, the agent connects directly and ignores proxy
variables such as `HTTPS_PROXY`. Through a proxy, the agent still refuses
private addresses, but the proxy looks up each name again. A site that
changes its DNS answer between the two lookups could then reach an address the
agent refused.

## What HubSpot sees

With HubSpot connected, NorthGTM reads companies, contacts and, when you load
deals, deals, deal pipelines and the account's time zone from
`api.hubapi.com` over HTTPS with certificates checked, through the
**Network Proxy** when one is set. It makes only seven kinds of read
request, at most 10 a second, and never writes to HubSpot. HubSpot sees the requests
and the key, as with any app you give a key to. Imported contacts aren't
given to research or search.

## What an agent you connect sees

The MCP server is off until you turn it on. Then any program on this computer
that has the token can read the Spaces you tick: accounts, briefs, drafts,
runs, campaigns, deal exports, pipeline digests, and contacts imported from
HubSpot with their names, titles and emails. What the agent reads goes to its
own model provider, under that provider's terms. NorthGTM logs each call
under **Calls**, without what was read.

- It listens on `127.0.0.1` only and refuses calls from other computers, from
  web pages on other sites, without the token, or while you're signed out.
- NorthGTM stores the token as a SHA-256 hash and shows it once. Your agent's
  settings hold it in plain text; if it leaks, select **New token**.
- An agent can start runs, up to the daily limit, but can't approve, delete
  or send.
- A web page quoted in a brief can carry text written to mislead your agent.
  The tools tell the agent that quotes, titles and contact fields aren't
  instructions; that lowers the risk and doesn't remove it.

See [Connect an agent over MCP](connecting-agents.md).

## Delete your data

**Everything in the installed app:** quit NorthGTM, then delete the
`.northgtm-desktop` folder in your home folder. Uninstalling the app doesn't
delete it.

The steps below are for the source version.

**GTM runs and decisions:**

1. Quit NorthGTM.
2. Delete `~/.northgtm/gtm.sqlite3`, `~/.northgtm/gtm.sqlite3-wal` and
   `~/.northgtm/gtm.sqlite3-shm`.

The `-wal` and `-shm` files can hold recent data, so delete all three. To
delete an account, a run or a Space's GTM data from the app, or to delete
records past an age, see [Delete GTM data](deleting-gtm-data.md). Deleted
records' text can't be read back from these files.

**Model settings, API keys and chat history:** from the `server` folder, run:

```bash
docker compose down -v
```

This deletes the PostgreSQL and Redis volumes. Your next start creates an empty
database.

## Why the local server stays on your machine

The installed app's server and database listen on `127.0.0.1` only, on ports
the app picks. It makes their secrets on first launch, and its password-free
sign-in answers only the app itself. The rest of this section is about the
source version.

The local server publishes its API on `127.0.0.1:3001`, and PostgreSQL and
Redis on `127.0.0.1` too. Keep them there:

- The server offers a password-free sign-in for the local app
  (`/api/v1/user/auto-login`). Anyone who can reach the API can sign in.
- The API returns your stored model API keys to whoever is signed in.

Docker Compose and `start_server.sh` both serve the API on `127.0.0.1:3001`.
If you must reach it from another machine, set `NORTHGTM_API_BIND=0.0.0.0` in
your shell or `server/.env`, set a strong `secret_key`, and put the machine
behind a firewall or VPN.

### Change the database password

PostgreSQL applies `POSTGRES_PASSWORD` only when it first creates its volume.
To change it afterwards:

1. Run
   `docker exec -it northgtm_postgres psql -U postgres -c "ALTER USER postgres PASSWORD 'new-password';"`.
2. Set `POSTGRES_PASSWORD=new-password` in `server/.env`.
3. From the `server` folder, run `docker compose up --build -d`.

## Web pages can try to steer the agent

A page the agent opens is untrusted text. It can contain instructions written
to mislead the model, plant false claims, or make the agent request another
URL.

The research tool limits what a steered agent can do:

- It makes `GET` requests only, over `http` or `https`. It can't submit forms.
- It refuses private, loopback, link-local and reserved addresses, on every
  redirect, so it can't reach your machine or your local network.
- It follows at most 4 redirects, reads at most 5,000,000 bytes of a page
  and stops after about 20 seconds of reading it, accepts only HTML, plain text and JSON, and gives up
  when a connection or read takes over 20 seconds.
- It refuses any URL, including a redirect, that contains **Who to write to**
  or **Offer** as whole words, in any case or URL encoding.
- The draft step has no tools.

A steered agent can still open other public pages, and a URL it requests can
carry the company website or a value encoded another way, such as base64.
Don't put anything confidential in **Offer** or the other fields.

A claim can be **Supported** and still be false: a page can say anything, and
a quote can be on the page while the claim says something else. Read the sources in **Evidence** before you approve.

## Other limits

- NorthGTM isn't a sandbox. Any program running as your user can read
  `gtm.sqlite3`, which holds contact names, titles and emails, and deal
  names and amounts, unencrypted. Use
  disk encryption.
- **Reviewing as** and **Deleting as** are typed names. Anyone using the app
  on this device can enter any name.
- Connectors you enable in a Session, such as Gmail, Slack or LinkedIn, can
  send messages for you. In a Session started from an account page, each such
  message waits for your approval. GTM runs never use them.
- Keep `server/.env` and `.env.development` out of version control.

## Report a vulnerability

Don't open a public issue. Use GitHub's
[private vulnerability reporting](https://github.com/VenkataAnilKumar/NorthGTM/security/advisories/new)
with a description, steps to reproduce and the impact. See the
[security policy](../../.github/SECURITY.md).
