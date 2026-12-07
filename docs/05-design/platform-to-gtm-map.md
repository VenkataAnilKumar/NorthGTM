# Platform to GTM feature map

Every feature of the agent platform becomes a GTM feature. None is removed.
Each row gives what the feature does today, the GTM feature it becomes, and
the roadmap phase that turns it. Status: proposed, 2026-12-07.

Phases are from the [roadmap](../07-implementation/roadmap.md). **2.5** is a
proposed phase for the GTM shell: navigation, Sessions, Settings and Spaces.
**Built** means the GTM feature already works.

## App shell and navigation

| Feature                    | Today                                                 | GTM feature                                                                         | Phase |
| -------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------- | ----- |
| First launch               | Opens GTM Home with GTM setup                         | Same                                                                                | Built |
| App rail **Home**          | Opens Sessions                                        | Opens GTM Home                                                                      | 2.5   |
| GTM Home, Accounts, Review | GTM work for the current Space                        | Same; the main navigation                                                           | Built |
| Space switcher             | Switches GTM work between Spaces                      | Same                                                                                | Built |
| Sessions sidebar           | New session, All Spaces, Connectors, GTM              | **Agents** sidebar: account Sessions first, then all Sessions                       | 2.5   |
| History (`/history`)       | Past Sessions                                         | Account activity: runs, Sessions and review decisions per account                   | 2.5   |
| Global search (Ctrl+K)     | Searches the app                                      | Also searches accounts, claims and drafts                                           | 2.5   |
| Notifications              | Session and task events                               | Draft ready for review, run failed, run cancelled                                   | 2.5   |
| Install step               | Installs the Brain's dependencies on first launch     | Same; ends on GTM setup                                                             | Built |
| Login and sign-up          | Account pages; the local server signs in on its own   | Local profile whose name is the reviewer on every approval                          | 2.5   |
| Web build                  | `/gtm` sends visitors to `/home`                      | GTM in the web build                                                                | Later |
| Remote control             | Drives a desktop Session from a phone through a relay | **Review on your phone**: approve or reject drafts from a phone on the same network | 5     |

## Sessions and agents

| Feature                          | Today                                               | GTM feature                                                                                      | Phase |
| -------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----- |
| Session home                     | "Describe what you want to accomplish"              | GTM starters: research an account, prepare for a call, answer a reply, compare a competitor      | 2.5   |
| Account Sessions                 | Session started from an account page with its brief | Same                                                                                             | Built |
| Single agent or team (Workforce) | One agent or a team of workers                      | Researcher and Writer team by default; Analyst in Phase 8                                        | 2.5   |
| Sub Agents (Settings)            | Custom worker agents                                | **Agent roles**: edit the Researcher, Writer and Analyst presets                                 | 2.5   |
| **Ask me first**                 | Asks before agent actions                           | Default for every account Session; any outside action waits for a person                         | 2.5   |
| Workspace (files, code viewer)   | Files the agents wrote                              | Account files: briefs and drafts as Markdown, exports, imported lists                            | 2.5   |
| Browser agent workspace          | Watch the agent browse                              | Watch research browsing: every page opened becomes a source                                      | 3     |
| Terminal agent workspace         | Agent shell                                         | Analyst data work on CSV and CRM exports                                                         | 8     |
| Dispatch                         | Share a link to send work to a workspace; log       | **Research requests**: a teammate sends accounts to research by link; the log shows each request | 7     |
| Remote sub-agents                | Agents on another machine                           | Run research on another machine, such as one with a GPU for the local model                      | Later |

## Settings

| Feature                                    | Today                                                  | GTM feature                                                                                 | Phase |
| ------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ----- |
| Models                                     | Local and own-key models                               | Same, first in Settings; the model for research and drafts                                  | Built |
| Hosted models, credits, **Manage account** | Hosted models and credits; hidden in local-only builds | **Usage**: model calls, tokens and runs per Space, counted locally                          | 2.5   |
| Space GTM settings                         | Profile, offer, brand voice, send policy per Space     | Same, also listed under a **GTM** group in Settings                                         | 2.5   |
| Skills                                     | Custom skills for agents                               | **GTM skills**: brand voice, objection handling, account scoring; playbooks can use them    | 4     |
| Connectors                                 | Search engines, MCP tools, browser integrations        | **Data sources**: search (Phase 3), mailbox (Phase 5), CRM and enrichment (Phase 6), MCP    | 3–6   |
| Channels                                   | "Coming soon" page                                     | **Alert channels**: a Slack or Telegram message when a draft is ready; never outreach       | 5     |
| Memory                                     | Agent memory and knowledge base                        | **Account memory**: facts about an account, past decisions and reasons drafts were rejected | 3     |
| Browser                                    | Browser connections for agents                         | **Research browser**: the browser research runs use                                         | 3     |
| Extension                                  | Browser extension                                      | **Capture a page**: add the page you're reading to an account as a source                   | 3     |
| Cookies                                    | Saved browser sign-ins                                 | **Signed-in research**: use your own sign-in for sites you already have access to           | 3     |
| General                                    | Language, theme, app settings                          | Same, plus GTM defaults for new Spaces                                                      | 2.5   |
| Automations                                | Scheduled and event-started Sessions                   | **GTM automations**: re-research accounts on a schedule or a signal; drafts go to Review    | 5     |

## Spaces

| Feature                     | Today                                             | GTM feature                                                         | Phase |
| --------------------------- | ------------------------------------------------- | ------------------------------------------------------------------- | ----- |
| Space                       | Workspace with a folder and GTM settings          | A market or team you sell to                                        | Built |
| Space folder and worktree   | Folder binding and worktree, copy or direct modes | Space files: exports and imports; folder options under **Advanced** | 2.5   |
| Workspace bundles           | Install a workspace setup from a bundle           | **GTM packs**: playbooks, skills and agent roles installed together | 4     |
| Agent plugin import         | Import agent plugins                              | Import playbooks and agent roles                                    | 4     |
| Spaces hub (**All Spaces**) | List of Spaces                                    | Markets and teams, with accounts and pending drafts per Space       | 2.5   |

## Agent tools (Brain toolkits)

GTM runs use only the fetch tool today. Sessions can use every toolkit.

| Toolkits                                        | GTM feature                                                      | Phase |
| ----------------------------------------------- | ---------------------------------------------------------------- | ----- |
| Search, crawl, Markitdown                       | Research sources for briefs                                      | 3     |
| Hybrid browser, screenshot                      | Research browsing; screenshots kept as evidence                  | 3     |
| Reddit, Twitter                                 | Buying signals, recorded apart from claims                       | 3     |
| LinkedIn                                        | Contact and company signals within the site's terms              | 3     |
| Gmail, Slack, WhatsApp, Lark                    | Gmail: save approved drafts to the drafts folder; others: alerts | 5     |
| Google Calendar                                 | Call preparation from upcoming meetings                          | 4     |
| Notion, Google Drive                            | Import ICP notes, case studies and past emails as sources        | 6     |
| Excel, PPTX                                     | Battlecards and launch kits (Phase 4); pipeline digest (Phase 8) | 4, 8  |
| Code execution, terminal                        | Analyst data work                                                | 8     |
| Note taking, file write, memory, thinking, todo | Writer and Researcher working notes                              | 2.5   |
| Human toolkit                                   | Agent asks the person before an outside action                   | 2.5   |
| Audio and video analysis, video download        | Research from webinars and product videos                        | 3     |
| Image generation                                | Images for launch kits                                           | 4     |
| Web deploy                                      | Landing pages for campaigns                                      | 7     |
| GitHub, workspace Git                           | Signals from public developer activity                           | 3     |
| PyAutoGUI                                       | Desktop actions with **Ask me first**                            | Later |
| Remote sub-agent, MCP search, skills            | Same roles inside account Sessions                               | 2.5   |

## Platform server

| Area                    | GTM feature                                    | Phase |
| ----------------------- | ---------------------------------------------- | ----- |
| Users and local sign-in | Reviewer identity on approvals                 | 2.5   |
| Model providers         | Models for research and drafts                 | Built |
| Spaces                  | Markets and teams                              | Built |
| Chat history            | Account Session history                        | Built |
| MCP and OAuth           | Data sources: mailbox (Phase 5), CRM (Phase 6) | 5–6   |
| Triggers                | GTM automations                                | 5     |
| Remote control          | Review on your phone                           | 5     |
| Remote sub-agents       | Research on another machine                    | Later |

## Open items

- Gmail, Slack, WhatsApp and similar toolkits can send messages from any
  Session today. An account Session should not send before Phase 5; until
  then they need **Ask me first** or must be left out of account Sessions.
- Remote control needs a relay with a public web address. Review on your
  phone stays on the local network unless the owner decides otherwise.
- Automations could start before Phase 5, since a run that only adds a draft
  to Review sends nothing. Owner's call.
