# Phase 13 plan: installers

Status: Requirements written and reviewed 2026-12-23, waiting for owner approval · Updated: 2026-12-23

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
