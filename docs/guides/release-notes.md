# Release notes

## Unreleased

### Added

- **GTM area.** Select **GTM** in the Home sidebar to open **Accounts** and
  **Review**. Desktop app only.
  [Getting started](getting-started.md#research-your-first-account)
- **Research account.** Research a company from its public web pages and get
  a research brief and an outreach draft in one run.
  [Research an account](researching-accounts.md)
- **Cited research briefs.** Every claim shows its sources, with title, link
  and retrieval time. Things the agent couldn't establish are listed under
  **Unknowns**.
- **Draft checks.** Five checks run on every draft: **Claims cited**, **No
  banned phrases**, **Merge fields filled**, **Recipient not human-owned** and
  **Length** (90 words). A failing check blocks approval.
- **Review.** Approve or reject drafts under your name, with a required reason
  for rejections. Decisions are final.
  [Review and approve drafts](reviewing-drafts.md)
- **Accounts and account page.** One row per company, with sources, claims,
  unknowns and the newest run's brief and draft.
- **Turn cap for GTM agents.** Each GTM step stops after 20 model calls. Set
  `NORTHGTM_GTM_MAX_ITERATIONS` to change it.
- **Cancel research.** Select **Cancel** on a row in **Accounts**, or
  **Cancel research** on the account page, to stop a run. No draft goes to
  **Review**. [Research an account](researching-accounts.md#cancel-a-run)
- **Run limits.** A run fails after 10 minutes, and up to 2 runs research at
  once. Set `NORTHGTM_GTM_RUN_TIMEOUT_SECONDS` and
  `NORTHGTM_GTM_MAX_CONCURRENT_RUNS` to change them.
- **Run announcements.** Screen readers hear when a run on **Accounts** or the
  account page completes, fails, is cancelled or starts researching.
- **GTM in 11 languages,** including translated check names.

### Changed

- **Session agents stop runaway loops.** Each agent step now stops after 200
  model calls. Set `NORTHGTM_AGENT_MAX_ITERATIONS` to change it.
- **GTM uses your default model.** Runs use the model marked **Set as default**
  under **Settings** > **Models**, or the first valid one.
- **Accounts refresh on their own:** every 3 seconds while a run is
  researching, every 15 seconds otherwise, and when you return to the window.
- **Clearer errors.** GTM errors show a short readable message instead of raw
  server output.
- The **Accounts** column that counts sources is now named **Sources**, and the
  optional research field is named **Offer**.
- **Drafts use your Offer.** The draft connects the **Offer** to cited
  claims, without inventing facts to fit it.
- **The research agent can follow links.** Page text keeps each link's
  address, for the first 150 links on a page.
- **Review keeps your place.** After you approve or reject, focus moves to the
  next draft. The reason **Approve** is disabled now sits right after it.
- **Pending** and **No source** tags use the information colour.
- Resuming a Session that is already running now reports a conflict instead of
  starting a second run.

### Fixed

- A brief can no longer rely on CRM, file or person sources that no tool
  verified. NorthGTM removes them and lists each under **Unknowns**.
- A cited page reached through a redirect counts as opened under either its
  original or final address.
- Drafts now record which playbook and step produced them, like briefs do.
- An invalid playbook file no longer hides the others; it's skipped and logged.
- A run that needs a tool NorthGTM doesn't provide is refused before it starts.
- A reviewer name or rejection reason of only spaces is rejected.
- Fixed controls in the Session workspace that could stay enabled or locked
  after a draft task changed state.
- Fixed a start-up order problem that could break sign-in state.
- The web build no longer shows a **GTM** tab that could only show load
  errors.
- The no-model message and the note under each draft now say what works: add
  your own API key or a local model, and copy an approved draft into your own
  mail client to send it.

### Security

- The research agent refuses any web address that contains **Who to write
  to** or **Offer**, so a page can't make it send them elsewhere.
  [Security and privacy](security-and-privacy.md)
- The local server's API, PostgreSQL and Redis listen on `127.0.0.1` only. Set
  `NORTHGTM_API_BIND` to change the API address.
- Set the database password with `POSTGRES_PASSWORD` (default `123456`;
  PostgreSQL only listens on `127.0.0.1`).
- `start_server.sh` replaces a short or example `secret_key` in `server/.env`
  with a generated one, and the server logs an error at start-up while it's weak.
- The research tool makes `GET` requests only and blocks private, loopback and
  local network addresses on every redirect.
- Desktop builds no longer include the sign-in provider's server key. If you
  built a release with that key set, rotate it.

See [Security and privacy](security-and-privacy.md).
