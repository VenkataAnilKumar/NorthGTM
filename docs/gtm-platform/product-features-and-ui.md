# NorthGTM: product features and user interface

This document describes what NorthGTM does for a GTM team and what each
screen looks like. Every feature carries a status so the document never claims
more than the product does:

| Status      | Meaning                                                                        |
| ----------- | ------------------------------------------------------------------------------ |
| **Built**   | In the code on the development branch, with automated tests. Not yet released. |
| **Partial** | Some of it is built; the gap is stated.                                        |
| **Planned** | Designed here, not built.                                                      |

Visible wording follows the [terminology contract](../product-terminology.md)
(Space, Session, Task) and the screens follow the
[design system](../design-system/design.md). Requirements and priorities are
in the [PRD](./PRD.md).

## 1. What NorthGTM is

NorthGTM is a local-first GTM agent platform for desktop (Windows, macOS,
Linux) and web. Agents research accounts and draft outreach; a person decides
what happens next.

Three rules shape every feature:

1. **Evidence first.** Every claim an agent makes about an account cites a
   source it actually opened. What it could not find is recorded as an
   unknown, not guessed.
2. **A person approves.** Nothing is sent without a named reviewer's
   approval, and a draft that fails its checks cannot be approved.
3. **Local first.** Account data, drafts, decisions and API keys stay on the
   user's machine. Any model can be used, including local models through
   Ollama.

How this differs from the market: data platforms (such as Clay or Apollo)
leave writing to other tools, and autonomous AI SDRs (such as 11x or Artisan)
send on their own. NorthGTM sits between them: research and drafting are
automated, every claim is traceable, and sending is always a human decision.

## 2. Feature overview

| Area      | Feature                                            | Status  |
| --------- | -------------------------------------------------- | ------- |
| Accounts  | Accounts table built from research runs            | Built   |
| Accounts  | Research an account (playbook run)                 | Built   |
| Accounts  | Account page with cited research brief             | Built   |
| Accounts  | Import accounts from CSV or CRM                    | Planned |
| Research  | Read-only web page fetch with source recording     | Built   |
| Research  | Search and browser research tools                  | Planned |
| Research  | Buying signals (hiring, funding, launches)         | Planned |
| Drafting  | Email draft that uses only cited claims            | Built   |
| Drafting  | Draft checks (see 4.4)                             | Built   |
| Drafting  | Space brand voice and send policy                  | Partial |
| Drafting  | Multi-touch sequences, LinkedIn                    | Planned |
| Review    | Review queue with approve and reject               | Built   |
| Review    | Edit a draft before approving                      | Planned |
| Sending   | Send approved drafts through a connected mailbox   | Planned |
| Playbooks | Account research and outreach playbook             | Built   |
| Playbooks | Playbook library, more playbooks                   | Planned |
| Platform  | Spaces, Sessions and Tasks; single and multi-agent | Built   |
| Platform  | Any model, including local Ollama                  | Built   |
| Platform  | Connectors (MCP), automations, remote control      | Built   |
| Platform  | Desktop packaging of the GTM libraries             | Partial |

## 3. Navigation

NorthGTM keeps the existing product hierarchy, `Space → Session → Task`, and
adds a **GTM** area next to it.

```text
┌──────────────┬──────────────────────────────────────────────────────┐
│ ← Back       │  Accounts                                            │
│              ├──────────────────────────────────────────────────────┤
│ ▣ Accounts   │  (view content)                                      │
│ ☑ Review     │                                                      │
│              │                                                      │
└──────────────┴──────────────────────────────────────────────────────┘
```

- **Entry:** a **GTM** tab in the Home sidebar opens the GTM area
  (route `/gtm`). **Built.**
- **Sidebar:** **Back** returns to where the user came from; **Accounts** and
  **Review** switch views. **Built.**
- **Addresses:** `/gtm?view=accounts`, `/gtm?view=review`, and
  `/gtm?view=accounts&account=<domain>` for an account page, so every screen
  can be linked to and reloaded. **Built.**
- **Themes and languages:** light and dark themes, and all 11 UI languages.
  **Built.**

## 4. Screens

### 4.1 Accounts

**Purpose:** see every researched company and its latest state.

```text
Accounts
Companies you have researched. Each account keeps its       [+ Research account]
latest research brief and draft.

Account          Status        Signals   Claims   Unknowns   Last run
beta.example     Researching       0        0         0      Dec 3, 8:00 AM
acme.example     Completed         1        2         1      Dec 2, 9:30 AM
gamma.example    Failed            0        0         0      Nov 28, 2:10 PM
```

- One row per company domain, from the newest run for that domain. Selecting
  a row opens the account page. **Built.**
- **Status** tags: Researching, Completed, Failed. **Built.**
- **Signals** currently counts the brief's sources, because runs do not yet
  carry a separate signal list. **Partial.**
- States: loading skeleton, empty state ("No accounts yet"), error with
  **Try again**, and automatic refresh every 3 seconds while a run is
  researching. **Built.**
- Planned: search and filter, sort by column, import from CSV or CRM, bulk
  research of a list.

### 4.2 Research account dialog

**Purpose:** start the account research and outreach playbook.

| Field           | Required | Notes                                                  |
| --------------- | -------- | ------------------------------------------------------ |
| Company website | Yes      | Normalised to a domain, for example `example.com`      |
| Who to write to | Yes      | The persona, for example "Head of Revenue Operations"  |
| Offer           | No       | What you want to say                                   |
| Contact name    | Yes      |                                                        |
| Contact title   | Yes      |                                                        |
| Contact email   | Yes      |                                                        |
| Seniority       | Yes      | Individual contributor, Manager, Director, VP, C-level |

- The dialog states that the agent reads the company's public website, writes
  a cited brief and a draft, that the draft goes to Review, and that nothing is
  sent. **Built.**
- The run uses the model already set up under **Settings → Models**. If there
  is none, the dialog says to set one up there first. Cloud and subscription
  models are not supported for GTM runs yet. **Partial.**
- **Start research** returns immediately; the account appears as
  **Researching** and updates on its own. **Built.**

### 4.3 Account page

**Purpose:** show what the agent found, where each fact came from, and the
draft it wrote.

```text
← All accounts   acme.example   [Completed]   Dec 2, 2026, 9:30 AM
ⓘ Nothing is sent. Approving records your decision only.

Research brief
  Claims
   [Supported] Acme sells logistics software.
      [Web] Acme home page · https://acme.example/ · Retrieved Dec 1, 9:30 AM
   [No source] Acme employs about 400 people.
  Unknowns
   Budget owner — No page names who owns the budget.

Draft  [Pending]  [Open in Review]
  [Email] Claims used: 1
  Faster dispatch at Acme
  Hi Dana, Acme sells logistics software. Worth a short chat?
  Checks
   ✓ Claims cited   [Passed]  Every claim cites a source.
   ✓ Length         [Passed]  62 words (limit 90).
```

- **Claims** are tagged **Supported** (cites at least one opened source) or
  **No source**. Each source shows its kind (Web, CRM, File, Person), title,
  link and retrieval time. Only `http` and `https` links are clickable.
  **Built.**
- **Unknowns** list what the agent looked for and could not establish.
  **Built.**
- **Draft** shows channel, subject, body, the claims it used, and every check
  with Passed or Failed and a reason. **Open in Review** jumps to its review
  item. **Built.**
- States: loading, error with retry, not found (only after a successful
  load), researching, and failed with the step it stopped at. **Built.**
- Planned: history of earlier runs for the same account, re-run research,
  contacts and signals sections.

### 4.4 Draft checks

Every draft is checked automatically before it reaches Review. **Built.**

| Check                     | Passes when                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------- |
| Claims cited              | Every claim the draft uses exists and cites at least one source                    |
| No banned phrases         | The draft contains none of the Space's banned phrases                              |
| Merge fields filled       | No `{{placeholder}}` is left in the text                                           |
| Recipient not human-owned | The contact is below the seniority reserved for human-written mail (VP by default) |
| Length                    | The draft is within the word limit (90 by default)                                 |

A source only counts if the research tool actually opened it during the run.
A cited page that was never opened is removed and recorded as an unknown, so
claims that relied on it fail **Claims cited**.

### 4.5 Review

**Purpose:** a person decides on every draft.

```text
Review
ⓘ Drafts wait here for a person's decision. Nothing is sent.

Reviewing as * [ Your name                ]
Your name is attached to every decision you make here.

[Pending] [Approved] [Rejected]

┌ acme.example · Dec 1, 9:30 AM ───────────────────────────────┐
│ [Email] Claims used: 1                                         │
│ Faster dispatch at Acme                                        │
│ Hi Dana, Acme sells logistics software. Worth a short chat?    │
│ Checks                                                         │
│  ✕ Claims cited [Failed]  Claim c2 cites no source.            │
│  ✓ Length       [Passed]  62 words (limit 90).                 │
│ ▸ Evidence                                                     │
│ Approval is blocked until these checks pass: Claims cited      │
│ [Approve] [Reject]                                             │
│ Decisions are final and recorded with your name.               │
└────────────────────────────────────────────────────────────────┘
```

- **Reviewing as** is set once at the top, remembered on this device, and
  required before any decision. **Built.**
- **Filter:** Pending, Approved, Rejected. The queue refreshes every
  10 seconds while open. **Built.**
- **Approve** is disabled, with the reason announced to screen readers, while
  any check fails or no reviewer name is set. **Built.**
- **Reject** asks for a reason, which is required. **Built.**
- **Decisions are final.** Decided items show who decided, when, and the
  reason. **Built.**
- **Evidence** expands to the research brief the draft relied on. **Built.**
- Approving records the decision only; sending is not connected. **Planned:**
  send through a connected mailbox, edit before approving, reviewer identity
  from the signed-in user instead of a typed name.

## 5. Playbooks

A playbook is a versioned YAML file in `content/playbooks/` that defines
inputs, agent steps, outputs and a send policy. The only allowed send policy
is `human_approval`.

| Playbook                            | Steps                                  | Status  |
| ----------------------------------- | -------------------------------------- | ------- |
| Account research and outreach draft | Research (cited brief) → Draft (email) | Built   |
| Competitive battlecard              |                                        | Planned |
| Outbound sequence (multi-touch)     |                                        | Planned |
| Launch kit                          |                                        | Planned |
| Weekly pipeline digest              |                                        | Planned |

Each run records which agent and prompt version produced each output.
Failed steps stop the run with the step name and reason, and never create a
review item.

## 6. Platform features

These come from the base platform and are available to every Space. They are
built; GTM-specific views on top of them are planned in the [PRD](./PRD.md).

- **Spaces, Sessions and Tasks:** isolated Spaces with their own files,
  secrets and connectors; Sessions with a conversation timeline (Dev mode and
  Information density settings), multiple windows and split view.
- **Agents:** a single agent for focused work, or a multi-agent workforce
  with a live workflow graph. Each agent step is capped (200 model calls by
  default) so a looping model cannot run forever.
- **Approvals inside Sessions:** tools that write files or run commands ask
  for permission first.
- **Panes:** embedded browser, terminal, code editor, and previews for
  documents, PDFs, CSV and Markdown.
- **Models:** 20+ cloud providers and local models (Ollama, vLLM, LM Studio,
  llama.cpp), set under **Settings → Models**.
- **Connectors:** local and remote MCP servers and built-in connectors.
- **Automations:** scheduled and webhook triggers.
- **Run reliability:** runs can be stopped, replayed, and resumed after a
  crash or restart.

## 7. Known limits

- Research can only fetch pages by URL; there is no search or browser tool
  for GTM runs yet, so the playbook's `browser` and `search` requirements are
  not met.
- Sending is not connected.
- GTM runs use the model's direct settings and skip some provider-specific
  adjustments the Sessions use (effort settings, Azure and Bedrock handling).
- Desktop packaging of the GTM libraries is configured but has not been
  tested with a real desktop build.
- Small local models (tested with `qwen2.5:3b`) produce valid drafts but do
  cite unsourced claims; the checks catch this and block approval.
