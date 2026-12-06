# NorthGTM: feature catalog and naming

This catalog lists what NorthGTM can do, with its status, and the names the UI
uses for it. Screens and details are in
[product features and user interface](../05-design/product-features-and-ui.md).

| Status      | Meaning                                            |
| ----------- | -------------------------------------------------- |
| **Built**   | In the code on the development branch, with tests. |
| **Partial** | Some of it is built; the gap is stated.            |
| **Planned** | Designed, not built.                               |

## Naming rules

- The product hierarchy is `Space → Session → Task` and is not renamed for
  GTM. In the backend a Session is a `Project`; all `Project` identifiers,
  routes, commands and persisted keys stay as they are
  ([terminology contract](../product-terminology.md)).
- GTM meaning comes from what a Space or Session is about, not from new names:
  a Space is a GTM workspace; a Session is work on an account or a campaign.
- **Run** means one execution of a playbook. It is not a Session.
- Agent roles use plain role names in the UI. Agent ids in playbook files are
  identifiers and do not change.
- UI copy is sentence case and uses plain names. There are no brand or
  "signature" names for features.

## GTM features

| Feature                               | UI name               | Status  |
| ------------------------------------- | --------------------- | ------- |
| GTM start page                        | Home                  | Planned |
| Researched companies                  | Accounts              | Built   |
| Account research and draft (playbook) | Research account      | Built   |
| Cited research brief                  | Research brief        | Built   |
| Draft checks                          | Checks                | Built   |
| Human approval queue                  | Review                | Built   |
| Per-Space GTM settings                | GTM (Space tab)       | Planned |
| Send policy applied to drafts         | Send policy           | Partial |
| Brand voice applied to drafts         | Brand voice           | Planned |
| Playbook library                      | Playbooks             | Planned |
| Session about an account or campaign  | Session               | Planned |
| Import accounts from CSV or CRM       | Import accounts       | Planned |
| Search and browser research tools     | (no separate UI name) | Planned |
| Send approved drafts                  | Send                  | Planned |

## Agent roles

| UI name    | Work                                                | Playbook agent id | Status  |
| ---------- | --------------------------------------------------- | ----------------- | ------- |
| Researcher | Reads public sources, writes a cited research brief | `scout`           | Built   |
| Writer     | Drafts outreach using only claims from the brief    | `outreach`        | Built   |
| Analyst    | Pipeline and CRM analysis, digests                  | (none yet)        | Planned |

Inside a Session, the same roles are planned as worker presets in the existing
**Add worker** dialog.

## Platform capabilities (built)

These come from the base platform and are available in every Space.

1. **Agent execution:** single agent, or a CAMEL-based multi-agent workforce
   with a workflow graph, custom workers and remote sub-agents. Each agent
   step is capped at 200 model calls by default.
2. **Spaces and Sessions:** `Space → Session → Task`, Sessions in their own
   windows, split view, Dev mode and Information density view settings, Git
   integration, and Workspace Bundles.
3. **Panes:** embedded browser, terminal, code editor, and previews for
   documents, PDFs, CSV and Markdown.
4. **Extensibility:** local and remote MCP servers, skills, and built-in
   connectors.
5. **Automation and remote control:** scheduled and webhook triggers, and
   remote Session control.
6. **Models and privacy:** 20+ cloud providers and local models (Ollama,
   vLLM, LM Studio, llama.cpp, SGLang), memory, encrypted per-Space secrets,
   and tool and file permission policies.
7. **Desktop and web:** Electron desktop (Windows, macOS, Linux) and a web
   build, light and dark themes, and 11 UI languages.
