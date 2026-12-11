# Phase 4 plan: more playbooks

Status: Requirements written 2026-12-11, waiting for owner approval · Updated: 2026-12-11

Phase 4 adds three playbooks, a Playbooks view, and a runner that can run
them. It covers [US-17, US-18 and US-19](../../04-specs/user-stories.md#playbooks)
and the Phase 4 section of the [roadmap](../roadmap.md). It follows the
[six stages](../phase-process.md).

## 1. Requirements

Today the runner refuses any playbook that isn't a research step followed by
one email draft (`run_playbook` in `libs/gtm/runner.py`), every run needs a
contact, and the UI starts only `account-outreach`
(`ACCOUNT_OUTREACH_PLAYBOOK_ID`), from **Research account**.

### Owner decisions (2026-12-11)

- Build all three playbooks: competitive battlecard, outbound sequence and
  launch kit.
- In a battlecard, your side comes from the Space's **Offer**, shown as
  **From your Space settings**, never as a claim. Only statements about the
  competitor are claims.
- An outbound sequence goes to **Review** as one item holding all its emails.
- The launch kit is an announcement email, a one-pager and a slide deck saved
  as `.pptx`, with no images.
- The battlecard and launch kit go to **Review**. After approval you can copy
  their text or download them as files. Nothing is sent or shared.

### Runner

| ID  | Requirement                                                                                                                                                                                                                                                      | Source     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| P-1 | The runner runs a research step followed by one writing step. The writing step's output kind decides its output model, its checks and its **Review** action: `draft` (today), `sequence`, `battlecard` or `launch_kit`. Other shapes are refused before the run. | US-17      |
| P-2 | A contact is required only when the writing step writes to a person (`draft`, `sequence`). Battlecard and launch kit runs have none.                                                                                                                             | US-19      |
| P-3 | Every writing step uses only claims from the run's brief, after the opened-pages and quote checks (Phase 3.5). Each output records the claim ids it uses, as drafts do.                                                                                          | FR-2       |
| P-4 | `account-outreach` keeps working unchanged: same inputs, prompts, checks and stored runs.                                                                                                                                                                        | Regression |

### Outbound sequence (`outbound-sequence`)

| ID  | Requirement                                                                                                                                                                                                                             | Source  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| P-5 | Inputs as `account-outreach` (company website, who to write to, offer). It researches the account, then writes 3 emails labelled **Day 1**, **Day 4** and **Day 8**. The labels are advice for when to send them; nothing is scheduled. | Roadmap |
| P-6 | Each email runs the five draft checks against the Space's send policy. Emails 2 and 3 also fail **Claims cited** if they use no claim the earlier emails didn't.                                                                        | FR-2    |
| P-7 | One **Review** item holds the sequence. **Approve** is blocked while any email fails a check; approving or rejecting decides all 3.                                                                                                     | Owner   |

### Competitive battlecard (`competitive-battlecard`)

| ID   | Requirement                                                                                                                                                                                                                                                     | Source |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| P-8  | Inputs: competitor website (required) and the buyer it is for (optional). It researches the competitor's own pages, and search results when search is set up.                                                                                                   | US-19  |
| P-9  | Sections, in order: **Overview**, **Products and pricing**, **Who they sell to**, **Recent changes**, **How we position against them**, **Objections and answers**. The first four hold only claims and signals, each with its sources and quote.               | US-19  |
| P-10 | The last two sections pair competitor claims with your **Offer**. Each point names the claim ids it answers; text from the Offer is shown under **From your Space settings**. A battlecard in a Space with no Offer leaves out those two sections and says why. | Owner  |
| P-11 | Checks: **Claims cited** (every point references supported claims), **No banned phrases**, and **Length** (each point at most 60 words). A failing check blocks **Approve**.                                                                                    | FR-2   |

### Launch kit (`launch-kit`)

| ID   | Requirement                                                                                                                                                                                                                                      | Source |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| P-12 | Inputs: launch page URL (required) and audience (optional). It researches the launch page and pages it links to on the same site.                                                                                                                | Owner  |
| P-13 | Outputs: an announcement email (subject and body, the Space's word limit), a one-pager (title and at most 400 words in sections) and 5 to 8 slides (a title and at most 5 bullets each). Every sentence or bullet records the claim ids it uses. | Owner  |
| P-14 | Checks: **Claims cited**, **No banned phrases** and **Length** on all three pieces. A failing check blocks **Approve**.                                                                                                                          | FR-2   |
| P-15 | The `.pptx` is built by NorthGTM from the approved slides, not by the model, with a last slide listing every cited source's title and URL.                                                                                                       | Owner  |

### Review and export

| ID   | Requirement                                                                                                                                                                                                                 | Source |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| P-16 | **Review** lists all four kinds. Each item shows its output, its checks and the brief under **Evidence**, as drafts do today, and records who decided and when.                                                             | US-19  |
| P-17 | After approval: **Copy** puts the text of a sequence, battlecard or launch-kit piece on the clipboard; **Download** saves a battlecard as `.md` and launch-kit slides as `.pptx`. Rejected and pending items offer neither. | Owner  |
| P-18 | Nothing is sent, published or shared by NorthGTM. Approval records the reviewer's typed name, as today.                                                                                                                     | Rule   |

### Playbooks view

| ID   | Requirement                                                                                                                                                                                   | Source |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| P-19 | A **Playbooks** item in the GTM sidebar opens a view built from `GET /gtm/playbooks`: each playbook's name, description, inputs and outputs.                                                  | US-18  |
| P-20 | Only runnable playbooks can be started: a playbook whose `requires` the app can't provide shows why (for example "Needs web search") instead of **Start**.                                    | US-18  |
| P-21 | **Start** opens a form built from the playbook's inputs (text, number, choice, list), with required fields marked and Space values filled in where the input names match (persona, offer).    | US-18  |
| P-22 | Each playbook lists its runs in the current Space, newest first, with state; a run opens a page showing its output and evidence. Battlecard and launch-kit runs don't appear on **Accounts**. | US-18  |
| P-23 | **Research account** and the account page keep starting `account-outreach`, and also offer **Outbound sequence** for the same account.                                                        | US-18  |

### Not in Phase 4

- Images, and any file other than `.md` and `.pptx`.
- Playbooks with more than one research step or more than one writing step.
- Scheduling or sending sequence emails (Phase 5).
- Refreshing a battlecard automatically.

### Exit criteria

- Each new playbook runs end to end with a scripted model in the Brain's
  end-to-end tests, and every output's statements reference supported claims.
- One live run of each with qwen2.5 3B in this container completes or fails
  with a stated reason; the result is recorded, not judged for quality.
- The `.pptx` from an approved launch kit opens with `python-pptx` and has the
  slides and the sources slide.
- The Playbooks view lists the 4 playbooks and starts each from its form, in
  light and dark themes, at 200% zoom, by keyboard, and in German.
- `account-outreach` tests pass unchanged.
