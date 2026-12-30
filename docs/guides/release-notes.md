# Release notes

## 1.2.0

Released 2026-12-30. A new look for the whole app, and a Review page that shows one draft at a time.

### Known limits

The limits of [1.1.0](#110) still apply: the installers aren't signed and haven't
been tried on a person's own Windows computer or Mac.

### Added

- **A new look.** A dusk picture frames the window on every page, with new
  typefaces and squarer buttons, tags and fields. The five color themes, light
  and dark still work. **Scene** under **Settings** > **General** turns the
  picture off.
- **Home says what's waiting.** Its headline counts the drafts to review and the
  accounts being researched. The cabin's windows light up while research runs.
- **All five playbooks on Home**, under **Start from a playbook**.

### Changed

- **Review shows one draft at a time**: the list, the draft, then its checks and
  your decision, so you no longer scroll to **Approve**. **Reviewing as** is
  beside the decision. [Review and approve drafts](reviewing-drafts.md)
- **After you approve**, the draft stays on screen with **Copy email**, **Save to
  drafts** and **Next draft**. After the last one, "Approved. Nothing was sent."
  fills the page.
- **Open in Review**, and a draft's name on **Home**, open that draft.
- On an account page, each quote is highlighted beside its source, claims with
  no source are listed together, and the draft is beside the brief in a wide
  window.
- Choosing another draft with an unsaved edit open asks before discarding it.
- Updated Electron to 45.8.3.

### Fixed

- The marks that show which control has keyboard focus were too faint in some
  places.
- Text on some controls faded when the pointer was over it.

## 1.1.0

Released 2026-12-28. The first release with installers.

### Known limits

- The installers aren't signed, so Windows and macOS warn before they open
  NorthGTM. **Smart App Control** on Windows 11 can block it completely.
- The installers are tested on GitHub's Windows, macOS and Ubuntu machines. They
  haven't been tried on a person's own Windows computer or Mac.
- The installed app doesn't take over data from a version run from source.
- In the installed app, the separate browser for agents is a 357 MB download the
  first time you open it. Agents can use the app's own browser without it.

### Added

- **Installers** for Windows 11, macOS 15 or later and Ubuntu 22.04 and 24.04.
  One download holds the app, its local server and its database: no Docker,
  terminal or secrets to set. [Install the app](getting-started.md#install-the-app)
- **A start-up window** names each part as it starts. If one doesn't, it says
  why and offers **Try again** and **Open logs**.
- **Backup before an update.** The first start of a new version backs up your
  data, and puts it back if the update fails.
- **Set up GTM checks for Ollama.** Step 1 says whether Ollama is running and
  has a model, and lets you choose one without typing its name.
- **Open source licenses** under **Settings** > **General**.

### Changed

- An update downloads only after you select **Update**. **Restart to update**
  asks first when work is running. The app checks every 24 hours, not only when
  it starts.
- Updated Electron from 33 to 45, which gets security fixes.

### Fixed

- With two Sessions side by side, clicking in the browser of one often left the
  other active. A click now always makes its Session the active one.

## 1.0.0

Released 2026-12-23. The first release. It runs from source; there are no installers yet.
**Added** lists what NorthGTM does. **Changed**, **Fixed** and **Security**
are for people who ran it from source before the release.

### Known limits

- Tested on Linux. macOS and Windows haven't been tested for this release.
- HubSpot imports, deal loads and saving to a mailbox were tested against
  stand-in services, not real accounts.
- Local models smaller than 7B write weak briefs and drafts. A 7B or larger
  local model hasn't been tested at normal speed.
- An agent was connected over MCP with Claude Code; Claude Desktop hasn't been
  tried.

### Added

- **MCP server for your own agent.** Turn it on under **Settings** > **MCP
  server** to let an agent on this computer, such as Claude Code, read the
  Spaces you tick, HubSpot contacts included, and start research, battlecards,
  launch kits, pipeline digests and campaign runs. Drafts go to **Review**
  marked "Started by an MCP agent."; an agent can't approve, delete or send.
  It connects with a local address and a token, up to 20 runs a day by
  default, and **Calls** lists what it did. Off by default.
  [Connect an agent over MCP](connecting-agents.md)
- **Delete GTM data.** **Delete account** on an account page, **Delete** for
  ticked accounts on **Accounts** (or **Select all**), and **Delete run** on
  an account's **Activity** or a run's page delete runs, briefs, drafts,
  decisions, contacts and linked Sessions. The dialog counts what goes and
  asks for your name. **Delete Space** also deletes the Space's GTM data and
  its stored mailbox password and HubSpot key. Deleted text can't be read back
  from the database file; the Brain's first start with this version compacts
  the file once. [Delete GTM data](deleting-gtm-data.md)
- **Delete old records.** A Space can delete runs older than 30 to 3,650
  days, with their drafts, when NorthGTM starts and once a day while it's
  open. Off by default.
- **Deleted records** in a Space's settings list each deletion with counts,
  the name entered and the time.
- **Every account, draft and run, not the newest 200.** **Accounts**,
  **No Space**, **Review**, an account's **Activity** and a playbook's
  **Runs** list 100 at a time with **Show more**; counts on **Home**, the
  GTM sidebar and **Review** cover every record. The Brain's first start with
  this version indexes existing records once.
  [Research an account](researching-accounts.md#track-progress-on-accounts)
- **Search on Accounts** by website or company name. **Select all {n}
  found** ticks every match for a campaign. Accounts imported from HubSpot
  show their company name.
- **Global search covers every record** in the Space, not the newest 200
  runs and drafts, and finds accounts by company name.
- **Scheduled runs.** On a campaign's page, **Schedule** starts a campaign
  run once, daily, weekly or monthly; on **Deals**, **Schedule digest**
  loads deals from HubSpot and runs **Pipeline digest** the same way. Each
  run uses the model selected when it starts, and its drafts or digest go to
  **Review**. NorthGTM must be open: a time it's closed is recorded as
  missed. Each schedule shows its last run and a history of 20; three
  failures in a row turn it off, with a notice. [Schedule runs](scheduled-runs.md)
- **Pipeline digest.** Load a deals export on **Deals**, from a CSV file of
  up to 5,000 rows or from HubSpot, and mark which stages are won and lost.
  **Pipeline digest** compares it with the previous export from the same
  source: open deals, by stage, closing in the next 30 days, past their close
  date, new, gone, won, lost and changed, for all pipelines and each one.
  NorthGTM computes the figures; each opens its deals. The Analyst writes a
  summary of up to 200 words, and **Figures traced** blocks numbers that
  aren't in the digest. After approval, copy or download it as Markdown.
  [Write a pipeline digest](pipeline-digest.md)
- **Analyst role.** **Add agent** in a Session offers **Analyst** under
  **Start from a role**, with the Terminal and File Write toolkits.
  [Analyse files in a Session](pipeline-digest.md#analyse-files-in-a-session)
- **Campaigns.** Tick accounts on **Accounts**, or **Select all**, and add
  them to a campaign of up to 1,000. Run **Account research and outreach
  draft** or **Outbound sequence** over it: each account's contact is its first
  HubSpot contact whose title has one of your words, and each draft goes to
  **Review**. Campaign runs pause, resume and cancel, leave one run slot free
  for research by hand, and are paused when NorthGTM restarts. **Review**
  filters by campaign. [Run a playbook over a campaign](campaigns.md)
- **Import from HubSpot.** Connect a Space to HubSpot with a read-only
  service key, then import its companies as accounts and up to 100 contacts
  per company, up to 10,000 companies and 50,000 contacts. NorthGTM never
  writes to HubSpot. The key is encrypted with your operating system's
  keychain. Desktop app only.
  [Import accounts from HubSpot](researching-accounts.md#import-accounts-from-hubspot)
- **Contacts on the account page.** An account's imported contacts are listed
  under **Contacts**, can be picked in **Research account**, and can be
  deleted. [Contacts](researching-accounts.md#contacts)
- **Save to drafts.** An approved email draft or sequence can be saved to the
  drafts folder of the Space's mailbox over IMAP, with the Space's unsubscribe
  line at the end. You send it from your mail app; NorthGTM sends nothing.
  Each save is recorded. [Save to drafts](reviewing-drafts.md#save-to-drafts)
- **Mailbox, unsubscribe line and suppression list** in a Space's settings
  (desktop app). The mailbox password is encrypted with your operating
  system's keychain. [Connect a mailbox](space-gtm-settings.md#connect-a-mailbox)
- **Recipient not suppressed.** A draft to an address or domain on the Space's
  suppression list fails this check and can't be approved or saved.
  [Keep a suppression list](space-gtm-settings.md#keep-a-suppression-list)
- **Edit before approving.** Select **Edit** on a pending item in **Review**
  to change a draft, a sequence's emails, a battlecard's points and
  objections, or a launch kit's email, one-pager and slides, and pick the
  claims each piece uses. The checks run again on your version. The card
  shows who edited it and when, and **Version** shows the model's original.
  **Discard edit** goes back to it.
  [Edit before approving](reviewing-drafts.md#edit-before-approving)
- **Playbooks.** A **Playbooks** view lists every playbook, what it needs and
  its runs. Three playbooks are new: **Outbound sequence** (three emails for
  Day 1, Day 4 and Day 8, reviewed as one item), **Competitive battlecard**
  (a competitor's cited claims paired with your Space's Offer) and **Launch
  kit** (an announcement email, a one-pager and 5 to 8 slides from your
  launch page). A playbook that needs something not set up says what.
  [Run a playbook](running-playbooks.md)
- **Copy and download after approval.** An approved item in **Review** can be
  copied; a battlecard downloads as `.md` and launch-kit slides as `.pptx`.
  Nothing is sent or shared.
  [Review and use it](running-playbooks.md#review-and-use-it)
- **Adds a claim.** Emails 2 and 3 of a sequence fail this check if they cite
  no claim the earlier emails didn't use.
  [Reviewing drafts](reviewing-drafts.md)
- **Quoted claims.** Each claim and signal carries a quote copied from the
  page it cites, shown under that source. A claim whose quote isn't on the
  page becomes **No source**, and a signal is removed, with the reason under
  **Unknowns**. Briefs from earlier runs show as before.
  [Research brief](researching-accounts.md#research-brief)
- **Web search for research.** Set a SearXNG address you run, or Google
  Programmable Search with your key, under **Settings** > **Connectors** >
  **Web search**; saving runs a test search. Research can then find pages
  beyond the company's site. Results aren't sources until opened.
  [Set up search](researching-accounts.md#set-up-search)
- **Browser for research.** In the desktop app, research can open a page in a
  hidden browser that runs its scripts, on a fresh session per page, with
  private and local addresses blocked.
  [Security and privacy](security-and-privacy.md#what-websites-see)
- **robots.txt and request spacing.** Every page research opens follows the
  site's `robots.txt`, and requests to one site start at least 2 seconds
  apart, or the site's `Crawl-delay` up to 30 seconds.
- **Buying signals.** A brief lists up to 10 cited signals (funding, hiring,
  leadership change, pricing change, other), shown under **Signals** on the
  account page and counted on **Accounts**.
  [Buying signals](researching-accounts.md#buying-signals)
- **CSV import.** **Import CSV** on **Accounts** adds up to 1,000 domains to
  the Space, lists every skipped row with its reason, and offers **Undo
  import**. Accounts never researched can be removed.
  [Import accounts](researching-accounts.md#import-accounts-from-a-csv-file)

- **GTM area** with **Home**, **Accounts** and **Review**. Desktop app only.
  [Getting started](getting-started.md#set-up-gtm-on-home)
- **Home.** The desktop app opens on **Home**: drafts waiting for review,
  research in progress and recent accounts, up to 5 of each. **Review** in the
  GTM sidebar shows how many drafts are waiting, and **Agents** opens the
  Session area. [Getting started](getting-started.md#set-up-gtm-on-home)
- **GTM setup on Home.** With no GTM research yet, **Home** shows three
  steps: **Choose a model**, **Create your GTM Space** and **Research your
  first account**, ending at **Open Review** or **Open brief**. **Skip for
  now** leaves an empty Home with **Set up this Space** to resume.
  [Getting started](getting-started.md#set-up-gtm-on-home)
- **Empty states with a next step.** Empty **Home** and **Accounts** offer
  **Research account**; an empty **Pending** list in **Review** offers **Go to
  Accounts**; an account page with no research offers **Research account**
  with the company filled in; a Space whose GTM settings were never saved
  asks you to **Set who you write to**.
- **Space GTM settings.** A **GTM** tab on each Space sets who to write to,
  target companies, offer, tone, an example email, and a send policy: word
  limit (10 to 500), banned phrases and **Write by hand from**. Saving checks
  pending drafts again. [Set up a Space for GTM](space-gtm-settings.md)
- **Space-scoped GTM.** A Space switcher tops the GTM sidebar. **Home**,
  **Accounts** and **Review** show the current Space's work, and new research
  uses its settings. Older accounts are listed under **No Space** with **Move
  to** the Space.
- **Account Sessions.** **New session** on an account page starts a Session
  with the account's research brief in its first message. Reopen it later
  under **Earlier sessions**. The Session list and header show the account.
  [Research an account](researching-accounts.md#work-on-an-account-in-a-session)
- **Researcher and Writer roles.** **Add agent** in a Session offers **Start
  from a role** with **Researcher** and **Writer** presets.
- **Run notifications.** A notice appears when a run has a draft ready for
  review, fails or is cancelled, with **Open Review** or **Open account**.
- **GTM in global search.** Cmd/Ctrl+K finds the current Space's accounts,
  the claims in their newest briefs, and drafts.
- **Account activity.** The account page lists its runs, Sessions and review
  decisions under **Activity**.
  [Research an account](researching-accounts.md#activity)
- **GTM starters for Sessions.** A new Session offers **Research an
  account**, **Prepare for a call**, **Answer a reply** and **Compare a
  competitor**, each a prompt to edit and send.
- **GTM in Settings.** A **GTM** group holds **Space GTM settings** and
  **Usage**: accounts, runs by state and drafts by status per Space, plus
  research outside any Space, counted on this device. [Set up a Space for GTM](space-gtm-settings.md)
- **GTM defaults for new Spaces** in **Settings** > **General** fill **Who to
  write to** and **Offer** in a Space that was never saved.
  [Set up a Space for GTM](space-gtm-settings.md#set-gtm-defaults-for-new-spaces)
- **Accounts and pending drafts on All Spaces** for each Space.
- **Research account.** Research a company from its public web pages and get
  a research brief and an outreach draft in one run.
  [Research an account](researching-accounts.md)
- **Cited research briefs.** Every claim shows its sources, with title, link
  and retrieval time. Things the agent couldn't establish are listed under
  **Unknowns**.
- **Draft checks.** Five checks run on every draft: **Claims cited**, **No
  banned phrases**, **Merge fields filled**, **Recipient not human-owned** and
  **Length** (the Space's word limit, 90 by default). A failing check blocks
  approval.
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
- **Run announcements.** Screen readers hear when a run on **Home**,
  **Accounts** or the account page completes, fails, is cancelled or starts researching.
- **GTM in 11 languages,** including translated check names.

### Changed

- **Smaller local server.** The server no longer installs CAMEL-AI or the 25
  packages that came only with it, and its Docker image no longer installs
  Rust or a C compiler. Slack triggers check signatures as before.
- **Delete Space deletes the Space's GTM data.** Before, its accounts, runs,
  drafts, contacts, deals and settings stayed in the Brain.
- **Home on the app rail opens GTM Home** in the desktop app, as does
  Cmd/Ctrl+Shift+H.
- **The Session sidebar is now Agents.** **Sessions** in the GTM sidebar is
  now **Agents**. Account Sessions are listed first, grouped by account.
- **New Sessions start as a team.** The first new Session adds **Researcher**
  and **Writer** agents once; one you remove isn't added back.
- **Settings** > **Sub Agents** is now **Agent roles** and lists the
  **Researcher** and **Writer** presets above **Remote agents**.
- **Folder options moved under Advanced.** **Use a local folder** when you
  create a Space, and **Track this Space in Git** and **Remote policy** on
  **Space settings**, are under **Advanced**.
- **Review fills in your name** from your sign-in profile when **Reviewing
  as** is empty and the profile has a name.
- **Drafts to VP contacts can be approved** when a Space's **Write by hand
  from** is set to **C-level**. The default is still **VP**.
- **Drafts follow the Space's brand voice,** and research uses its ideal
  customer profile.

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

- The new-Session home is headed "Who are we selling to today?" instead of a
  time-of-day greeting.
- **Reviewing as** remembers the name you last decided with on this device.
- **Remote agents** in **Agent roles** says the task runs on the provider's
  servers and the task text leaves this device.

### Fixed

- Starting or cancelling a HubSpot import keeps keyboard focus in the dialog.
- **Large pages.** Research reads pages whose HTML is over 400,000 bytes, such
  as homepages with large inline scripts, and pages that leave out `</head>`.
  A page with no readable text is reported to the agent and can't be cited.
- At 200% zoom, **Accounts** rows stay one line tall, and the **Agents**
  home scrolls instead of cutting off its heading and starters.
- Closing **Research account**, or choosing **Keep editing** in "Discard
  unsaved GTM settings?", returns keyboard focus to where you were.
- Switching Space in **Space GTM settings** with unsaved changes asks first
  instead of dropping them.
- When a Session started from an account page doesn't start, the app goes
  back to the Space you were in instead of staying in the Space you chose.
- With a local model such as Ollama, research now opens pages. Before, the
  model could not use the page-fetch tool and wrote the brief from memory.
- Saving a local model in **Settings → Models** gives the check one attempt
  of up to 5 minutes instead of failing after four 1-minute tries, and says
  that the first load can take a few minutes.
- **Research again** after a run fills in the company and contact from that
  run.
- With a local model, research has more time: up to 30 minutes per run and
  10 minutes per model call. Answers are capped at 2,048 tokens, so a run
  can't hang writing one answer.
- When a local model writing a draft runs into its answer limit, NorthGTM
  asks once more instead of failing the run.
- Research works behind a proxy. Set it under **Settings** > **General** >
  **Network Proxy** and restart; research uses an `http` or `https` proxy
  only when you set one there.
  [Troubleshooting](troubleshooting.md#the-brief-says-pages-couldnt-be-opened)
- Research opens the company's homepage first and can cite it, trying the
  `www.` and `http` forms of the address if needed.
- A brief no longer describes your offer as something the company sells, and
  a draft no longer cites claim ids that aren't in the brief. Small local
  models can still mix up the two companies, so read each draft.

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

- A request the Brain refuses as invalid is no longer logged or answered
  with the values sent, which could include a model API key.
  [Security and privacy](security-and-privacy.md)
- **Account Sessions ask before they send.** A Session started from an
  account page always runs in **Ask me first**. Any tool call that can send a
  message to another person waits for your approval, one call at a time;
  **Full access**, the automatic reviewer and **Always allow** rules don't
  skip it. The Brain enforces this.
  [Draft checks and approval](../06-technical/approval-and-send-policy.md#account-sessions)
- The research agent refuses any web address that contains **Who to write
  to** or **Offer**, so a page can't make it send them elsewhere.
  [Security and privacy](security-and-privacy.md)
- Updated the Python and Node packages with published security fixes. Still
  open: `datasets` and `fsspec`, which CAMEL-AI holds back; `pillow`, which has
  no fix yet; and 12 low or moderate issues in Node packages.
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
