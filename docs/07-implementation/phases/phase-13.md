# Phase 13 plan: installers

Status: Requirements, design and architecture approved 2026-12-23; implementation and test done 2026-12-24; review done 2026-12-25, waiting for the owner to accept · Updated: 2026-12-25

Phase 13 lets a person download one file, install NorthGTM and use it, with no
Docker, terminal or source code. It follows the
[six stages](../phase-process.md).

## 1. Requirements

Release 1.0.0 runs from source. A person needs Node.js, uv, Docker and Git,
writes two secrets into a file and starts two programs from a terminal
([getting started](../../guides/getting-started.md)).

A NorthGTM that runs is four parts. An installer has to bring all of them:

| Part                                                    | From source today            | In a packaged build today                    |
| ------------------------------------------------------- | ---------------------------- | -------------------------------------------- |
| Desktop app                                             | `npm run dev`                | Packaged                                     |
| Brain, its Python and tools                             | Installed at first launch    | Packaged by `scripts/preinstall-deps.js`     |
| Local server and its scheduler (2 background processes) | Docker, or `start_server.sh` | Missing; the build has no server address     |
| PostgreSQL and Redis, used by the local server          | Docker                       | Missing; Redis has no official Windows build |

The release workflow can't run as it is: its macOS jobs need the owner's own
Mac build machines, and it uploads to an Amazon S3 bucket.

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                        | Source                                |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| I-1  | A GitHub release offers one installer for each of Windows 11 (x64), macOS 15 or later on Apple silicon, macOS 15 or later on Intel, and Ubuntu 22.04 and 24.04 (x64), with a file of SHA-256 checksums. Each file is under 2 GiB.                                                                                                                                                                  | Owner 2026-12-23; GitHub's file limit |
| I-2  | On a computer without Docker, Node.js, Python, uv, Git, PostgreSQL or Redis, a person installs and opens NorthGTM without a terminal and reaches **Set up GTM**. There's no sign-up and no secret to enter. On Windows and macOS it needs no administrator password. On Ubuntu no other package has to be installed by hand, and the browser sandbox stays on.                                     | Owner 2026-12-23                      |
| I-3  | After the download, first launch needs no internet. **Home** shows within 2 minutes on first launch and within 45 seconds after that, on a 4-core computer with 16 GB of memory. While it waits, the window says what is starting.                                                                                                                                                                 | Decision 10                           |
| I-4  | The app starts the local server and everything it needs, and stops them. They listen on `127.0.0.1` only. A port in use, such as 3001, 5432 or 6379 held by the source version's containers, doesn't stop NorthGTM from starting. The local server keeps its port across restarts while that port is free, so webhook addresses keep working.                                                      | Owner 2026-12-23                      |
| I-5  | Every feature of the source version works in the installed app: the five playbooks, campaigns, schedules that fire on time, Sessions with their tools, connectors, automations, the MCP server, HubSpot import and saving to drafts. None is hidden or removed.                                                                                                                                    | CLAUDE.md "Turn, don't remove"        |
| I-6  | The app generates the token-signing secret and any database password on first launch, each from at least 32 random bytes and different on every computer. They're stored so that only the person's own user account can read them, and never written to a log or an error message.                                                                                                                 | Security and privacy guide            |
| I-7  | The installed app starts fresh. It keeps its data in its own folder and doesn't read or change the source version's data: `~/.northgtm`, its app data folder or its Docker volumes.                                                                                                                                                                                                                | Owner 2026-12-23                      |
| I-8  | Quitting stops every process NorthGTM started within 15 seconds. After a crash, a forced quit or a power cut, the next start works: leftover processes are stopped, only its own, and saved runs, drafts, decisions and settings are still there.                                                                                                                                                  | Data safety                           |
| I-9  | If a part doesn't start, the window names the part and the reason (for example, disk full), with **Try again** and **Open logs**. It never stays blank or waits for more than 2 minutes without saying so.                                                                                                                                                                                         | Data safety                           |
| I-10 | NorthGTM says when a newer version is out. On Windows and Ubuntu it downloads and installs it after the person agrees. On macOS, while the app isn't signed, it opens the release page instead. An update keeps all data: the app backs up its databases before changing them, and if the change fails it restores the backup and says so. An older version refuses to open data from a newer one. | Owner 2026-12-23; Apple's rules       |
| I-11 | Uninstalling removes the app and never deletes data. The guide names the data folder on each system and says how to delete it.                                                                                                                                                                                                                                                                     | Data safety                           |
| I-12 | The installers aren't signed. The release text and getting-started guide say that Windows and macOS will warn, and give each system's own steps to open the app. They never tell anyone to turn a protection off. If the signing certificates are added as GitHub secrets, the same workflow signs, and notarizes on macOS, with no code change.                                                   | Owner 2026-12-23                      |
| I-13 | Step 1 of **Set up GTM**, with **Ollama (local)** chosen, checks `localhost:11434` and says one of: Ollama isn't running, with a link to its download page; it's running without a model, naming one recommended model, its download size and how to get it; or it's running, with its models to choose from. It checks again without a restart. Cloud providers work as now.                      | Owner 2026-12-23                      |
| I-14 | The installers are built by a workflow started by hand on a tag, on GitHub's own machines, with no self-hosted machine, S3 upload or paid service. It attaches them to a draft release; the owner publishes.                                                                                                                                                                                       | Owner 2026-12-23                      |
| I-15 | Before anything is attached, the workflow installs and opens each installer on its own system and checks I-4's services, a scripted-model run of **Account research and outreach draft** that reaches **Review**, a schedule that fires, and I-8's quit. One failure on any system attaches nothing.                                                                                               | Decision 10; Phase 0 exit criterion   |
| I-16 | The app ships an Electron version that still gets security fixes on the day of the release. NorthGTM uses 33.4.11 from April 2025; Electron 33 no longer gets any, and NorthGTM opens web pages.                                                                                                                                                                                                   | Review of the requirements            |
| I-17 | Everything the installer contains is free and open source, and the app includes the licence texts its parts require. Upstream credit stays in `LICENSE`.                                                                                                                                                                                                                                           | CLAUDE.md                             |

### Not in Phase 13

- Signing certificates, app stores and package repositories.
- Windows on Arm, Linux on Arm, and Linux systems other than Ubuntu.
- Copying data from the source version.
- Installing Ollama, or downloading a model, from NorthGTM.
- The web build.
- Removing the source and Docker way of running; it stays for developers.

### Exit criteria

- The workflow builds all four installers and I-15 passes on each.
- On Ubuntu 24.04, by hand: install, first launch without internet, research
  an account with a local model, quit, reopen, update from an older test
  build, and uninstall.
- Tests: I-4 with 3001, 5432 and 6379 in use; I-6's secrets; I-7 with a
  source version's data present; I-8 after a forced quit; each I-9 failure;
  I-10's backup, failed change and older version; I-13's three states.
- The new and changed screens in light and dark themes, at 200% zoom, by
  keyboard and in German.
- Owner check: a person installs, opens and researches one account on a real
  Windows 11 computer and a real Mac.
- Earlier phases' tests pass.

### Owner decisions (2026-12-23)

- Installers for Windows, macOS and Linux.
- Unsigned for now, ready to sign once certificates are added.
- The installed app starts fresh; the source version keeps its own data.
- NorthGTM guides a person to Ollama; it doesn't install it or download
  models.

### Review of the requirements (2026-12-23)

Checked against the code and the vendors' pages:

- **The source version's data is in the way (now I-7).** The Brain, skills,
  browser profiles and GTM records are in `~/.northgtm`, whichever way the
  app is started. Without its own folder, the installed app would open the
  source version's GTM records with Spaces its new server doesn't know.
- **Ports (now I-4).** The app resolves the server as
  `http://localhost:3001` (`electron/main/init.ts` `DEFAULT_SERVER_URL`), and
  the web page's address is fixed when the app is built (`VITE_PROXY_URL`).
  The source version's containers restart with Docker, so 3001 is often in
  use.
- **No sign-up (I-2).** With `VITE_USE_LOCAL_PROXY=true` the app signs in to a
  local user by itself (`/api/v1/user/auto-login`), so a packaged build needs
  that setting, not a new flow.
- **Redis licence and Windows (I-17).** Redis 7.2 and earlier are BSD; 7.4 to
  7.8 aren't open source; 8 can be used under AGPLv3
  ([Redis licences](https://redis.io/legal/licenses/)). The architecture stage
  decides whether to bundle a compatible program or remove the need for one.
- **macOS updates (now I-10).** An app has to be signed to update itself on
  macOS
  ([electron-builder](https://www.electron.build/docs/features/auto-update)).
  Opening an unsigned app takes **System Settings** > **Privacy & Security** >
  **Open Anyway** ([Apple](https://support.apple.com/en-us/102445)).
- **Build machines (now I-14).** GitHub's Windows, Ubuntu and macOS machines,
  Intel and Apple silicon, are free for public repositories, with 14 GB of
  disk each
  ([GitHub](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)).
  The macOS ones run macOS 15 and 26, so older versions can't be tested and
  aren't promised.
- **Size (I-1).** Unpacked on Linux, the Brain is 1.3 GB, the terminal tools
  216 MB, Electron 263 MB, the server 203 MB and PostgreSQL 44 MB. The
  compressed size hasn't been measured.
- **Ollama on Linux (I-13).** Ollama's own app downloads models without a
  terminal on Windows and macOS. On Linux it installs from a terminal, so
  a local model on Ubuntu still needs one. A cloud key doesn't.
- **Electron (new I-16).** Going from 33 to a supported version is about 12
  major versions, and can break the terminal, updater and browser parts.
  1.0.0 has the same old version.
- **Not provable here.** No certificate exists, so I-12's signing can only be
  checked up to the point where the workflow asks for one.

## 2. Design

Read first: [design system](../../design-system/design.md) and
[product terminology](../../product-terminology.md). Phase 13 changes the
start-up screen, the update button and step 1 of **Set up GTM**, and adds one
**Settings** row. It reuses `Card`, `Alert`, `Button`, `Select`, `Tag`,
`SettingsRow`, `DsText`, `DsIcon` and the app's toast. It adds one component,
`StartupPanel`; no new primitive, token or exception.

### Files to download (I-1, I-14)

| System                       | File                                 | Kind                                                           |
| ---------------------------- | ------------------------------------ | -------------------------------------------------------------- |
| Windows 11 (x64)             | `NorthGTM-{version}-windows-x64.exe` | Setup program                                                  |
| macOS 15+, Apple silicon     | `NorthGTM-{version}-mac-arm64.dmg`   | Disk image                                                     |
| macOS 15+, Intel             | `NorthGTM-{version}-mac-x64.dmg`     | Disk image                                                     |
| Ubuntu 22.04 and 24.04 (x64) | `NorthGTM-{version}-ubuntu-x64.deb`  | Package, so Ubuntu's sandbox rule for the app can come with it |
| All                          | `SHA256SUMS.txt`                     | Checksums                                                      |

The release also holds the small files the updater reads. The release text
starts with this table's first two columns, so nobody has to guess.

### Installing (I-2)

- **Windows:** the setup program asks for a folder, installs for the current
  user, and ends with **Run NorthGTM** ticked. It adds a Start menu entry and
  a desktop shortcut.
- **macOS:** the disk image shows NorthGTM beside **Applications**, as
  `electron-builder.json` lays it out today. The person drags it across.
- **Ubuntu:** the person opens the package with **App Center** and installs
  it, which asks for their password. NorthGTM is then in the app list.

These are each system's own screens; NorthGTM adds no page to them.

### Start-up panel (I-3, I-4, I-9)

`StartupPanel` replaces `InstallDependencies` and `InstallationErrorDialog`.
Today's screen shows a percentage made of fixed steps (20, 80, 100), "System
Installing…" and a raw log line, and its failure dialog has only **Retry**.
None of that says which part is starting or failed.

It shows before sign-in, in the frame `InstallDependencies` uses: a heading, a
line of text and one row per part.

- **Heading** (`h1`, `DsText role="title"`): "Starting NorthGTM".
- **Text** (`role="base"`, muted), one of:
  - First launch: "First launch takes up to 2 minutes."
  - First launch of a newer version: "Updating your data for version
    {{version}}. Don't turn off the computer."
  - Otherwise none.
- **Rows**, in starting order. The source version starts only its own parts,
  so it shows only those:

  | Row             | Installed app | Source version              |
  | --------------- | ------------- | --------------------------- |
  | Python packages | No            | When packages are installed |
  | Database        | Yes           | No                          |
  | Local server    | Yes           | No                          |
  | Scheduler       | Yes           | No                          |
  | Brain           | Yes           | Yes                         |

- **Each row's state** is an icon and a word:

  | Word                 | Icon                                               |
  | -------------------- | -------------------------------------------------- |
  | Waiting              | `Circle`, muted                                    |
  | Starting             | `LoaderCircle`, turning; still with reduced motion |
  | Backing up, Updating | As Starting; **Database** only, after an update    |
  | Ready                | `CircleCheck`, `success`                           |
  | Didn't start         | `CircleAlert`, `error`                             |

- When every row is **Ready**, the app signs in and opens **Home**. There's
  no "Installation complete" step.
- State changes are announced in a polite live region: "Database ready."
- The window's own close and minimize buttons work the whole time. On Ubuntu
  they don't today, because the top bar ignores clicks while this screen
  shows.

**Slow start.** 2 minutes after the panel opens, if a part still isn't ready:
`Alert tone="warning"` "{{part}} is taking longer than 2 minutes. NorthGTM is
still trying." with **Try again** and **Open logs**
(`Button variant="outline" size="sm"`). Starting goes on behind it.

**A part stops while NorthGTM is open.** The app starts it again by itself.
If it stops 3 times within 10 minutes, the panel takes over the window with
the failure below.

### When a part doesn't start (I-9)

The heading becomes "NorthGTM couldn't start", focus moves to it, and an
`Alert tone="error"` under the rows says "{{part}}: {{reason}}". Under it are
**Try again** (`primary`) and **Open logs** (`outline`). **Try again** starts
the failed part and the ones after it. **Open logs** opens the logs folder in
the system's file manager.

| Cause                           | Reason shown                                                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Disk full                       | "The disk is full. Free some space on {{drive}}, then try again."                                                   |
| Folder not writable             | "NorthGTM can't write to {{folder}}. Check that your user account can change it, then try again."                   |
| A program file missing/blocked  | "{{file}} is missing or was blocked. Antivirus software can cause this. Install NorthGTM again; your data is kept." |
| Version file damaged            | "NorthGTM can't read {{file}}. Delete that file, then try again. Your data is kept."                                |
| No free port                    | "No free port from {{from}} to {{to}}. Close another program, then try again."                                      |
| Stopped for any other reason    | "It stopped while starting (exit code {{code}}). The logs say why."                                                 |
| Package install, source version | "Couldn't install the Python packages. The logs say why."                                                           |

**Data from a newer version.** Nothing starts. Heading "This data is from a
newer version"; text "NorthGTM {{newer}} last used your data. This is
{{current}}, which can't open it. Nothing was changed. Install {{newer}} or
later." with **Open download page** (`primary`) and **Quit** (`outline`).

### Updates (I-10)

The button in the top bar and the **Version** row in **Settings** > **General**
stay where they are and share one state, as today. What changes:

- **Asks first.** Today the app downloads a new version by itself once per
  session. That goes: the download starts only when the person selects
  **Update**. Its tooltip says "Download NorthGTM {{version}} ({{size}})".
- **Restart to update** replaces "Launch new version", because the button
  closes the app. Tooltip: "Closes NorthGTM, installs {{version}} and opens
  it again." On Ubuntu it adds "Ubuntu asks for your password."
- **Running work.** Today this button skips the question that quitting asks.
  With work running, it asks the same question, with **Restart to update** as
  the confirm button.
- **macOS, not signed:** the button is **Update** with the `ExternalLink`
  icon. It opens the release page, and its tooltip says "Opens the download
  page for NorthGTM {{version}}". A signed build works as on Windows.
- **Checks** run at start and every 24 hours while the app is open, so an app
  left open for schedules hears of updates.
- **A failed download** shows "Update failed — click to retry", as today.

**Updating the data.** On the first start of a newer version, the **Database**
row shows "Backing up", then "Updating". If that works, the backup is deleted
once **Home** opens, so an account deleted later isn't still in a backup. If it
fails, the backup is put back and the panel shows:

- Heading "NorthGTM couldn't update your data". Text "Your data is back as it
  was before the update. Try again, or install version {{previous}} again."
  Buttons **Try again** (`primary`), **Open download page** and **Open logs**
  (`outline`).
- If the backup can't be put back either: "The update failed and the backup
  couldn't be put back. Don't delete {{folder}}: it holds the backup." with
  **Open logs** and **Open folder**.

### Step 1 of Set up GTM: Ollama (I-13)

With **Ollama (local)** chosen, one block shows under **Model provider** in
place of **Set up model**. Other providers keep **Set up model** and its
dialog.

| State           | What shows                                                                                                                                                                                                                                                                                                                                                                                |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checking        | "Checking for Ollama…", first check only                                                                                                                                                                                                                                                                                                                                                  |
| Not running     | "Ollama isn't running on this computer. If you have it, open it. If not, download it: it's free and needs no key." **Download Ollama** (`primary`, `ExternalLink`) opens `ollama.com/download`. On Ubuntu it adds "On Ubuntu, that page gives a command to run in a terminal. A cloud provider needs no terminal."                                                                        |
| Without a model | "Ollama is running, but has no model yet. Get **qwen2.5:7b**, a 4.7 GB download." On Windows and macOS: "In the Ollama app, choose qwen2.5:7b and send it a message; it downloads first. Or run this in a terminal:" On Ubuntu: "Run this in a terminal:" Then `ollama pull qwen2.5:7b` in code text with **Copy**                                                                        |
| With models     | "Ollama is running." A `Select` labelled **Model** lists its models, with qwen2.5:7b chosen first if it's there. **Use this model** (`primary`) checks and saves it as **Set up model** does. While it checks: "Checking the model. The first time can take a few minutes." If the check fails: `Alert tone="error"` "{{model}} didn't pass the check: {{message}} Choose another model." |

- NorthGTM checks when the step shows, when the window gets focus and every 5
  seconds while the block is open, so it moves on by itself. A change of state
  is announced politely, and never moves focus or closes an open list.
- **Use another address** (`text`, `sm`) opens today's Ollama dialog, for
  Ollama on another computer or port.
- Once a model is saved, the step shows "Using Ollama · {{model}}." as today.

### Local server port changed (I-4)

When the saved port is taken at start, the server uses another. If the person
has webhook automations, a toast stays until closed: "Port {{old}} is in use,
so webhook addresses now use port {{new}}. Copy the new address from each
webhook automation." The automation dialog shows and copies the port in use.

### Quitting (I-8)

The window closes at once and the parts stop behind it. Opening NorthGTM again
in those seconds waits for the old one to finish, then starts as usual. The
question about running work is unchanged.

### Licenses (I-17)

**Settings** > **General** gets a row after **Version**: **Open source
licenses**, "Licenses of the software NorthGTM includes.", with **Open**
(`outline`, `sm`), which opens the text file that comes with the app.

### Release text and guide (I-11, I-12)

The release text, and getting started's new first section **Install the app**,
say the same steps. Running from source moves below it.

- **Windows.** "NorthGTM isn't signed yet, so Windows warns about it. In
  **Windows protected your PC**, select **More info**, then **Run anyway**.
  If **Smart App Control** blocks it, this installer can't be used on that
  computer: Windows has no way to allow one app."
- **macOS.** "NorthGTM isn't signed yet, so macOS blocks it the first time.
  Open it once and close the message. Within an hour, go to **System
  Settings** > **Privacy & Security**, scroll to **Security** and select
  **Open Anyway**, then enter your login password. Do this again after each
  update."
- **Ubuntu.** "Open the file with **App Center** and select **Install**. Or
  run `sudo apt install ./NorthGTM-{version}-ubuntu-x64.deb` in its folder."
- **Checking a download.** One command per system that prints the file's
  SHA-256, to compare with `SHA256SUMS.txt`.
- **Uninstall.** Windows: **Settings** > **Apps** > **Installed apps**. macOS:
  drag NorthGTM from **Applications** to the Trash. Ubuntu: **App Center**.
  Then: "Your data stays on the computer, contacts included. To delete it,
  delete this folder:" and the folder for each system.

### Languages

New strings are translated into the app's 11 languages. The start-up panel
uses the system's language until the person picks one, since it shows before
sign-in.

### Review of the design (2026-12-23)

Checked against the requirements, the code and the vendors' pages:

- **Every requirement has a place:** I-1, I-2, I-11, I-12 and I-14 in the
  files, installing and release text; I-3, I-4, I-8, I-9 and I-10 in the
  panel, updates, port and quitting sections; I-13 in step 1; I-17 in
  Licenses. I-5, I-6, I-7, I-15 and I-16 have no screen; the architecture
  covers them.
- **Smart App Control blocks the unsigned installer.** Where it's on, Windows
  11 blocks unsigned apps it doesn't know, and "there is currently no way to
  bypass Smart App Control protection for individual apps"
  ([Microsoft](https://support.microsoft.com/en-us/topic/what-is-smart-app-control-285ea03d-fa88-4d56-882e-6698afdb7003)).
  I-2 can't hold on those computers until the app is signed. The guide says
  so and doesn't suggest turning it off (I-12).
- **Sign-in comes before the server is up.** `src/routers/index.tsx` signs in
  as soon as the window opens and goes to the login page when that fails. With
  the app starting its own server, that would be every first launch, so the
  panel sits in front of it.
- **First-launch questions.** Getting started says the app asks for language,
  profile and appearance. In local mode the automatic sign-in sets
  `isFirstLaunch` to false, so they don't show. The installed app does the
  same and opens **Home**; all three are in **Settings**. The docs step
  corrects the guide.
- **macOS steps** are Apple's: **Open Anyway** stays for "about an hour" and
  asks for the login password
  ([Apple](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac)).
- **Ollama's address check.** Ollama accepts web pages from `127.0.0.1` and
  `0.0.0.0` by default ([Ollama](https://docs.ollama.com/faq)). The installed
  app's page is a local file, so the architecture has the check made outside
  the page, for today's model dialog too.
- **qwen2.5:7b** is 4.7 GB and Apache 2.0
  ([Ollama](https://ollama.com/library/qwen2.5:7b)), and is the size
  Phase 3's exit criterion names.
- **Not confirmed:** Ollama's pages say its app downloads models but give no
  steps, and Ubuntu's 24.04 notes don't say whether **App Center** opens a
  downloaded package. The test stage checks Ubuntu's by hand; the owner check
  covers Ollama's app on Windows and macOS. If either differs, the wording
  changes.

## 3. Architecture

[ADR 0015](../../architecture/0015-installers.md), with its measurements. In
short:

- The installer contains everything: the app, PostgreSQL 18.7 built from the
  official source, the server with Python 3.12, and the Brain with Python 3.11.
  They run where they're installed; nothing is copied or downloaded at first
  launch.
- Redis and Celery aren't in it. The installed server is one process that
  keeps Redis's data in memory and runs the two scheduled jobs itself.
  Configuration selects this; from source, Redis and Celery stay.
- A supervisor in the app starts Database, Local server, Scheduler and Brain in
  that order, restarts them, and stops only processes it started.
- All data is in `.northgtm-desktop` in the home folder. The source version's
  folders aren't touched.
- The page asks the app for the server's address instead of having it built in.
- An update copies the databases before changing them, and puts the copy back
  if the change fails.
- One workflow builds on four systems, tests on five, and attaches the files to
  a draft release only if every test passes.

| Requirement     | Where in ADR 0015                                         |
| --------------- | --------------------------------------------------------- |
| I-1, I-12, I-14 | Packaging; Workflow                                       |
| I-2, I-3        | What the app contains; Measured in a prototype            |
| I-4, I-8, I-9   | Starting and stopping; The page's server address          |
| I-5             | One server process; What the app contains; tested by I-15 |
| I-6             | Secrets and access                                        |
| I-7, I-11       | Data folder                                               |
| I-10            | Updates and backups                                       |
| I-13            | Ollama check                                              |
| I-15            | Workflow                                                  |
| I-16            | Packaging                                                 |
| I-17            | What the app contains; Consequences                       |

### Review of the architecture (2026-12-23)

Parts of it ran in a prototype on Linux; the ADR lists the numbers and what
isn't tested yet. What the prototype and review changed:

- **First launch (I-3)** has room: creating the database, migrating, and the
  first starts of the server and Brain took 16.5 seconds one after another on
  4 cores. The app's own start isn't in that number.
- **PostgreSQL has to be built with relative paths.** The first build looked
  for its library in the folder it was built in. Rebuilt, it ran from a moved
  folder with a space in its name.
- **After a forced quit (I-8),** starting PostgreSQL at once failed while its
  old processes were leaving. After a wait of 2.0 seconds it started, with its
  data intact.
- **No new page address.** A page on its own protocol was planned, so the
  server could allow it. A local file reached the server without that in
  Electron 33 and 45, so the change was dropped.
- **No `Host` check.** It would have refused webhooks that reach the server
  through a tunnel. The capability on `auto-login` closes the gap it was for.
- **Stopping programs by name (I-7, I-8).** The packaged app's repair step
  stops every `python` on the computer. It goes.
- **GPL parts (I-17).** The Brain's video package contains x264 and x265. They
  are open source; the licence list has to link to their source.

## 4. Implementation

Built 2026-12-23 and 2026-12-24 on `claude/happy-hawking-in70cq`.

- **Server:** `app/core/redis_client.py` and `app/core/in_process_scheduler.py`
  for the one-process server, `GET /health/parts`, the capability on
  `auto-login`, and `desktop.py`, which migrates or serves.
- **Data folder:** `app/utils/data_home.py` in the Brain and
  `electron/main/utils/dataHome.ts`, each with a test that fails if a literal
  path comes back.
- **App:** `electron/main/services/` starts, watches, updates and stops the
  parts. `StartupPanel`, the update button, step 1 of **Set up GTM** and
  **Open source licenses** follow section 2.
- **Electron 45.8.2 and electron-builder 26.18.0.**
- **Installer:** `scripts/installer/` builds PostgreSQL, gathers the parts and
  writes `licenses.txt`. `electron-builder.config.mjs` makes the installers.
- **Workflow:** `installers.yml`, and `test/installers/smoke.mjs`, which opens
  an installed app and uses it as I-15 asks.

### Different from the plan

- **The separate browser isn't in the installer.** It's Chrome for Testing,
  which isn't open source (I-17). It downloads when a person selects it.
- **`gsap` is gone.** It isn't open source, and only an unused component
  imported it.
- **`docx` became `python-docx`.** The old package named no licence. It also
  couldn't be imported on Python 3, so agents couldn't write Word files. They
  can now, with a test.
- **A part's health answer names its process**, so the app can't take another
  person's server for its own.
- **The hour and minute of a schedule had no name for screen readers.** The
  installed-app test couldn't find them; now they have one.
- **An installed update's download stayed on disk** (634 MB). It's deleted at
  the next check that finds nothing newer.
- **The local server and the Brain hand the app's pipe to one watcher.** On
  Windows, anything else that touched the pipe while it was being read waited
  forever, so the server never started. Each has a test.

### What was run

On Ubuntu 24.04 in a container, 4 cores and 16 GB, as an ordinary user, from
the `.deb`:

| Check                                                         | Result                                     |
| ------------------------------------------------------------- | ------------------------------------------ |
| Size of the file; installed                                   | 664 MB; 2.4 GB                             |
| First launch to **Set up GTM**                                | 18 to 24 s                                 |
| The same with no network                                      | 18.5 s                                     |
| Later launches to **Home**                                    | 8 s                                        |
| Research with a scripted model, to a draft in **Review**      | 7 s                                        |
| A campaign schedule fires                                     | Yes, at the first minute it was due        |
| Quit stops every part                                         | 7 s                                        |
| Opening it again shows the draft                              | Yes                                        |
| Update from 1.0.0 to a 1.0.1 test build                       | 48 s from **Restart to update**, data kept |
| Refusing the password for an update                           | 1.0.0 opens again                          |
| Opening data that a newer version used                        | Refused, data unchanged                    |
| Uninstall                                                     | App gone, data kept                        |
| `test/integration/installed-app`, with the installed programs | 5 of 5                                     |

The update came from a local server, not from GitHub, and a script stood in
for Ubuntu's password window.

On GitHub, `installers.yml` built the four installers from `97a953b`, then
installed and opened each on a fresh machine
([run](https://github.com/VenkataAnilKumar/NorthGTM/actions/runs/51642351083)).
All seven steps passed on all five systems:

| System              | File   | First launch | Research to **Review** | Quit  | Opening again |
| ------------------- | ------ | ------------ | ---------------------- | ----- | ------------- |
| Windows Server 2025 | 646 MB | 36.2 s       | 7.0 s                  | 4.9 s | 15.6 s        |
| macOS 15, Apple     | 731 MB | 28.2 s       | 7.6 s                  | 6.2 s | 15.9 s        |
| macOS 15, Intel     | 762 MB | 40.6 s       | 7.2 s                  | 6.1 s | 24.7 s        |
| Ubuntu 22.04        | 664 MB | 18.3 s       | 7.2 s                  | 4.9 s | 12.6 s        |
| Ubuntu 24.04        | 664 MB | 19.4 s       | 7.2 s                  | 4.9 s | 13.0 s        |

The Apple test passed on the run's second attempt: on the first, GitHub had no
free machine for it. The steps also save a model and a Space, and wait for a
schedule to fire.

After the pipe change, the server's 295 tests passed, and the Brain's tests of
its start-up file, health answer and data folder. The Brain's full suite last
ran before it.

### Known limits

- When a person refuses the password for an update, Ubuntu asks a second time:
  `electron-updater` tries another command.
- On macOS without Apple's command-line tools there's no Git, so Sessions keep
  no version history.
- GitHub sometimes has no free Apple machine and cancels the job after 15
  minutes. **Re-run failed jobs** on the run's page starts it again.

### Not run

- The workflow's last job, which attaches the files to a draft release. It
  needs a tag, and a start by hand needs the workflow on `main`.
- The installers' own windows, and the warnings an unsigned app gets: the
  workflow installs without them.
- Windows 10 or 11: GitHub's machine runs Windows Server 2025.
- An update on Windows.
- Signing and notarizing: there are no certificates.

## 5. Test

Run 2026-12-24. The by-hand part used the `.deb` from the GitHub run in
section 4, as an ordinary user on Ubuntu 24.04 in this container (4 cores,
16 GB, no desktop). Playwright drove the installed app. Each case had its own
home folder.

| Criterion                                                   | Result                                                   | Evidence                                                                                 |
| ----------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| The workflow builds four installers and I-15 passes on each | Passed                                                   | [Run 51642351083](https://github.com/VenkataAnilKumar/NorthGTM/actions/runs/51642351083) |
| Ubuntu 24.04 by hand, from install to uninstall             | Passed, with a scripted stand-in for the password window | Below                                                                                    |
| I-4: 3001, 5432 and 6379 in use                             | Passed                                                   | `test/integration/installed-app`; port change below                                      |
| I-6: secrets                                                | Passed                                                   | Below                                                                                    |
| I-7: a source version's data present                        | Passed                                                   | Two marker files had the same hashes before and after                                    |
| I-8: after a forced quit                                    | Passed                                                   | 13 programs left over; none of them after the next start                                 |
| I-9: each failure                                           | Passed                                                   | Each caused for real, below                                                              |
| I-10: backup, failed change, older version                  | Passed                                                   | Below                                                                                    |
| I-13: three states                                          | Passed                                                   | Below                                                                                    |
| Light and dark, 200% zoom, keyboard, German                 | Passed, after fixes 1 and 2                              | Below                                                                                    |
| A person's run on a real Windows 11 computer and a real Mac | **Open until the owner runs it**                         | Neither is here                                                                          |
| Earlier phases' tests pass                                  | Passed                                                   | App 6,720, libraries 328, Brain 5,159, server 295; below                                 |

**Ubuntu 24.04 from install to uninstall:**

- **Install:** `apt-get install ./NorthGTM-1.0.0-ubuntu-x64.deb`.
- **First launch without internet:** 23.3 s to **Set up GTM**, in German on a
  German system.
- **Research with a local model:** Ollama ran on the CPU, at times beside a
  build or the tests. qwen2.5 7B didn't finish: an answer ran past the
  10-minute limit, and the run was stopped by hand. qwen2.5 3B failed three
  times on `cal.com` (15 to 22 minutes each; the first two with Ollama's
  default context, the third with 8,192 tokens) and then finished `sentry.io`
  in 2.5 minutes. The failed runs showed their reason and **Research again**,
  which kept the website typed before.
- **The draft** was poor: it cited an instruction instead of a claim. **Claims
  cited** failed and **Approve** stayed blocked.
- **Reopen after quitting:** 8 to 10 s, with the Space, model and runs.
- **Update from 1.0.0 to a 1.0.1 test build:** refusing the password opened
  1.0.0 again. With the password, 1.0.1 was running 80 s after **Restart to
  update**, with the draft and all four runs, and no backup left behind.
- **Uninstall:** the app, its command and its menu entry were gone, and all
  6,792 data files were still there.

**Failures and recovery (I-4, I-8, I-9, I-10):**

- **I-9.** Six failures, each caused for real, showed the start-up panel with
  the part and the reason: a data folder that can't be written, no free port
  from 3100 to 3199, a missing database program, a full disk ("Free some
  space on /"), the Brain stopped three times (it restarts by itself twice),
  and a server that never answers (the warning came after 121 s). **Try
  again** started NorthGTM once the cause was gone.
- **Ports.** With 3101 taken by another program and a webhook automation
  saved, NorthGTM moved to 3100 and the notice named both ports. It didn't
  return at the next start. The programs listened on `127.0.0.1` only.
- **I-10.** A data change made to fail, from 0.9.0 to 1.0.0: the panel said
  the data is back as it was, the version file still read 0.9.0 and the
  database had the same 1,170 files. **Try again** without the fault finished
  the change and deleted the backup. Data from 2.3.0 was refused.
- **I-6.** Four secrets of 32 random bytes, different in each home folder, in
  a file only its owner can read. None of them was in the other 33,055 files
  of five data folders, logs included.
- **Quitting** took 5.4 to 6.0 s and left no program running.

**Screens:**

- **Ollama (I-13).** Not running, running without a model, and running with
  models. The step moved on by itself about 5 s after Ollama started. **Copy**
  gave `ollama pull qwen2.5:7b`, and that model was chosen first when present.
- **Update button.** Offer, progress, failed download with **Retry**, and
  **Restart to update**.
- Each state of the start-up panel, Ollama step and update button, and the
  **Open source licenses** row, was measured in light and dark, English and
  German, at 100% and 200%: no text cut off and nothing wider than the
  window, except the search button in fix 2. The progress bar and the port
  notice were seen in light and English only, the notice at 200% too.
- **Keyboard.** The panel's heading takes focus when a part fails; **Try
  again**, **Open logs** and **Quit**, the model list, **Retry** and
  **Open** worked from the keyboard.

**Fixes from this run:**

1. The page's language stayed "en" while NorthGTM showed another one, so a
   screen reader read German with an English voice. It now follows the
   language NorthGTM shows (`documentLanguage.test.ts`).
2. At 200% in German, **Zum Aktualisieren neu starten** left room for half a
   letter of the search button's "Suchen", next to a full "CtrlK". The
   shortcut now gives way first, and the button reads "Suc…". Every other
   case shows the full word.

**Tests:** the app's 6,720 passed and 15 were skipped; the libraries' 328
passed and 1 was skipped; the installed programs' own 5 of 5 passed. The
Brain's suite ran in three parts: 5,157 passed, 25 were skipped and 2 failed
because of the split (one depends on the order of files, one on where
temporary files are). Both pass in a normal run. The server's 295 passed
before this stage, and its code hasn't changed since.

**Found, not changed:** these are older than Phase 13.

- A small model that repeats a signal's id or names a page it didn't open
  fails the whole research. NorthGTM doesn't tell the model what was wrong
  and ask again.
- Research failures show the technical reason, such as "scout@4 returned
  output that is not a valid ResearchBrief". So does a failed model check
  ("Error code: 500 - …").
- The guide raises Ollama's context with a terminal command. People who
  install Ollama's own app need another way; the docs step covers it.
- In German at 200%, the settings menu cuts "GTM-Einstellungen des Space".

**Not checked here:**

- Windows and macOS beyond the workflow's seven steps: the installers'
  windows, the unsigned warnings, themes, zoom, keyboard and German.
- Ubuntu's own password window and App Center opening the `.deb`: this
  container has no desktop.
- An update downloaded from GitHub: it came from a local server.
- A screen reader. Fix 1 was checked by reading the page's language.

## 6. Review

Code review of the Phase 13 change (3232ed7..3ba3597), 2026-12-24: 11
findings. All fixed 2026-12-25:

1. An agent's command could read the installed app's token-signing secret and
   database password by changing into the folder first, or through
   `NORTHGTM_DATA_HOME`. The rule now follows `cd`, relative paths and that
   variable, and refuses copying or searching the whole data folder. The
   agent's terminal no longer gets the variable.
2. A person's own Python packages or settings could stop the app's parts from
   starting. Neither part reads them now.
3. If the database restarted after an update and before **Home** opened, the
   good backup was replaced by one of the changed data. The backup is now
   made once.
4. A part that stopped while a later one was starting could leave the app on
   **Starting**, or show a problem that was over. The later start is now given
   up and made again after the stopped part's, and nothing starts behind a
   shown problem.
5. A damaged `data-version.json` left the app on **Starting** at every launch.
   The panel now says "NorthGTM can't read {{file}}. Delete that file, then try
   again. Your data is kept." That file and `secrets.json` are now flushed to
   disk, so a power cut can't empty them.
6. **Try again** during a slow first start could start a running database a
   second time. The part is now stopped before it's started again.
7. **Settings** > **Cookies** > **Open Browser** said that a browser opened,
   but none did. It now opens the installed app's own Electron, and says so
   only once the window is there; if it doesn't open, the page shows an error.
8. Quitting the source version while the Brain was starting left the Brain
   running. It's now stopped.
9. A browser download that was cut short counted as finished. Playwright's own
   marker now decides.
10. With only an Apple certificate saved, the Windows installer would have been
    signed with it, and Windows apps would then have refused updates. Each
    system now gets only its own certificate.
11. The model dialog gave up on an Ollama server after 2 seconds. It now waits
    60; the check of this computer in step 1 stays at 2.

Each has a test that fails without the fix, except 10, a change to the
workflow only.

**Checked after the fixes:** the app's 6,734 tests passed and 16 were skipped;
the Brain's 5,184 passed and 26 were skipped; type check, lint, boundaries,
translations, design tokens, Ruff, import contracts and formatting. The
libraries and the server didn't change, so their tests weren't run again.

On the installed app on Ubuntu 24.04: the installed programs' tests, 6 of 6,
with the database killed while the server started and killed again after an
update; **Open Browser**, which opened its window in 0.3 seconds and brought a
cookie saved there back to the page; the message for an empty
`data-version.json`, and a start after deleting it; and that same start with
`PYTHONHOME` pointing nowhere and a broken `pydantic` in the person's own
packages.

On GitHub's machines: all four installers built from the fixed code, and
installed, opened and passed the workflow's test on Windows, both Macs, Ubuntu
22.04 and 24.04 (run 51790715785).

**Not checked:** signing with a certificate, since there is none; quitting the
source version during start-up in the running app; **Open Browser** on Windows
and macOS; the new message in other languages on screen; an Ollama server on
another computer.
