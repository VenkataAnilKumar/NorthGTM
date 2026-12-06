# NorthGTM brand and naming

Status: Draft · Updated: 2026-12-06

This document sets the product name, how NorthGTM describes itself, the voice
of the product and of the outreach it drafts, and the naming rules for areas
and agent roles. It sits on top of the
[terminology contract](../product-terminology.md), which stays authoritative
for the match between UI wording and backend identifiers, and the
[design system](../design-system/design.md), which stays authoritative for
visual design.

## Name

- **Product name:** NorthGTM. One word, capital N, capital GTM. Never
  "North GTM", "Northgtm" or "NGTM" in visible copy.
- **Repository:** <https://github.com/VenkataAnilKumar/NorthGTM>.
- **Package and identifier prefixes** (`northgtm_gtm`, `northgtm_engine`,
  `northgtm-page-tab`) are technical names and stay lower case. They are not
  brand copy.
- The product is not tied to a hosted domain. Do not put a web address in
  product copy, docs or generated content unless the owner adds one.

## Positioning

**One line:** NorthGTM is a local-first GTM agent platform: agents research
accounts and draft outreach with a cited source for every claim, and a person
approves every draft before anything is sent.

**Short description (for the README, store listings and onboarding):**
Research accounts and draft outreach with agents that run on your machine and
your choice of model. Every claim cites a source the agent opened. Nothing is
sent without your approval.

**What we do not claim:**

- That NorthGTM sends email, books meetings or works autonomously. Sending is
  Planned, and when it ships it will still require a person's approval.
- That NorthGTM connects to a CRM or mailbox today. Connectors exist in the
  platform; CRM and mailbox use for GTM is Planned.
- That research is complete. Research today fetches pages by URL; search and
  browser tools for GTM runs are Planned.

Status of every feature is in the [feature catalog](../02-product/product-catalogue.md).

## Voice and tone

### Product voice (UI, docs, release notes)

| Do                                               | Don't                                     |
| ------------------------------------------------ | ----------------------------------------- |
| Say what happens: "The draft goes to Review."    | "Supercharge your pipeline."              |
| State limits plainly: "Nothing is sent."         | Imply capabilities that are Planned.      |
| Use sentence case everywhere.                    | Title Case Headings Or ALL CAPS.          |
| Name the next action: "Research account".        | Vague actions: "Get started", "Explore".  |
| Use the user's words: account, draft, review.    | Internal words: trajectory, project, run. |
| Write short sentences with one idea each.        | Stack clauses and qualifiers.             |
| Say "unknown" when the product does not know.    | Fill gaps with guesses or soft claims.    |
| Use numbers where they help: "62 words (90 max)" | "A bit long".                             |

Tone is calm, precise and helpful. It matches the design system's product
character: "calm, compact, and operational".

### Voice for generated outreach

The Writer drafts emails that a person will put their name to. Its defaults:

1. **No hype.** No superlatives, no invented urgency, no "game-changing",
   "revolutionary" or "10x".
2. **Every claim about the account is cited.** The Writer uses only claims
   from the research brief. A claim without an opened source fails the
   **Claims cited** check and blocks approval (Built).
3. **Short and specific.** One reason to reply, inside the word limit (90 words
   by default, set by the send policy).
4. **No filler personalisation.** Do not mention a fact only to show research
   was done; mention it because it connects to the offer.
5. **No fake familiarity.** No "Hope you're well", "Just circling back" or
   pretending a prior relationship.
6. **Plain call to action.** One question the reader can answer in one line.

Brand voice per Space (tone, words to prefer, an example email) is Planned
([PRD FR-5](../04-specs/prd.md#fr-5-space-as-a-gtm-workspace--planned)). Until
it ships, these defaults and the send policy's banned phrases are the only
voice controls.

## Naming rules

### Product hierarchy

The hierarchy is `Space → Session → Task`, as fixed by the
[terminology contract](../product-terminology.md). GTM-first changes what each
layer is about, not its name.

| UI name     | Means in NorthGTM                                     | Backend term            |
| ----------- | ----------------------------------------------------- | ----------------------- |
| **Space**   | A GTM workspace: ICP, offer, brand voice, send policy | `Space`                 |
| **Session** | Work on one account or campaign, or open-ended work   | `Project` (never shown) |
| **Task**    | One step an agent carries out                         | `Task`                  |
| **Run**     | One playbook execution; ends in Review, never sends   | Playbook run records    |

Do not rename these layers for GTM. Rejected names include **Campaign** or
**Territory** for a Space, and **Mission** or **Run** for a Session. A
campaign, if it becomes a product object, is something inside a Space (see
[open decision 4](../07-implementation/open-decisions.md)).

### Areas

| UI name            | What it is                                                 | Status  |
| ------------------ | ---------------------------------------------------------- | ------- |
| **Home**           | The start page: what needs review, what is researching     | Planned |
| **Accounts**       | Companies researched in this Space                         | Built   |
| **Review**         | The queue where a person approves or rejects drafts        | Built   |
| **Playbooks**      | The library of playbooks                                   | Planned |
| **Sessions**       | The Session list, including open-ended Sessions            | Built   |
| **Space settings** | The Space's GTM settings next to its files and automations | Planned |

Feature names are plain descriptions. There are no "signature" or branded
feature names (no "NorthStar Score", no "Pipeline Pilot").

### Agent roles

| UI name        | Work                                                | Playbook agent id | Status  |
| -------------- | --------------------------------------------------- | ----------------- | ------- |
| **Researcher** | Reads public sources, writes a cited research brief | `scout`           | Built   |
| **Writer**     | Drafts outreach using only claims from the brief    | `outreach`        | Built   |
| **Analyst**    | Analyses pipeline and CRM exports, writes digests   | (none yet)        | Planned |

- The UI shows the role name. Agent ids in playbook files are identifiers and
  do not change.
- Roles are job titles, not personas. Do not give them human first names,
  avatars with faces, or personalities.
- New roles follow the same pattern: one plain noun for the job ("Reviewer" is
  reserved for the person who approves, not an agent).

### Words to avoid

| Avoid                                         | Use instead                            | Why                                              |
| --------------------------------------------- | -------------------------------------- | ------------------------------------------------ |
| Project (in visible copy)                     | Session                                | Terminology contract                             |
| Trajectory, Narrative                         | Dev mode, Information density          | Implementation words                             |
| Campaign, Territory (for a Space)             | Space                                  | Terminology contract                             |
| Mission, Run (for a Session)                  | Session                                | Run means one playbook execution                 |
| AI SDR, autopilot, autonomous, set and forget | Agents research and draft; you approve | Product never sends on its own                   |
| Guaranteed, always accurate, verified facts   | Cited, supported, unknown              | Evidence is cited, not guaranteed                |
| Magic, supercharge, 10x, revolutionary        | Plain description of the result        | No hype                                          |
| Scout, Outreach (as role names)               | Researcher, Writer                     | Agent ids are identifiers, not UI names          |
| Send (for Approve)                            | Approve                                | Approving records a decision; sending is Planned |
| TASK, TASKS                                   | Task, Tasks                            | Sentence case                                    |

## Visual identity

- Visual rules (color, type, icons, spacing, motion) come from
  [`docs/design-system/design.md`](../design-system/design.md), with
  [`docs/design-system/index.html`](../design-system/index.html) as the visual
  reference. This document adds no visual rules.
- **Open decision:** the logo, app icon and README artwork. The repository has
  app icons in `build/` and README images in `docs/assets/`, but no approved
  brand mark, usage rules or source files. Until the owner decides, do not
  create new logo variants or brand colors outside the design system tokens.
