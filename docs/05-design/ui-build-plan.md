# GTM-first UI build plan

Status: Plan · Updated: 2026-12-07

Build plan for Phase 2 of the [roadmap](../07-implementation/roadmap.md), the
first release. Four parts, built in order; each ships on its own and leaves
the product working. Where a built part differs from its plan, its "As built"
section records what was built. The screens that exist today are in
[screens and interactions](./product-features-and-ui.md).

| Part                                                   | Screen goal                                              | Status | Blocked by |
| ------------------------------------------------------ | -------------------------------------------------------- | ------ | ---------- |
| [1](#part-1-home)                                      | App opens on Home: what needs a decision, what's running | Built  | None       |
| [2](#part-2-space-as-a-gtm-workspace)                  | ICP, offer, brand voice and send policy per Space        | Built  | None       |
| [3](#part-3-sessions-with-gtm-framing-and-agent-roles) | Account Sessions with Researcher and Writer roles        | Built  | None       |
| [4](#part-4-onboarding-and-empty-states)               | First launch to a draft in Review                        | Built  | None       |

## Rules for every part

**Where.** All code in `src/features/gtm`, a strict boundary in
`npm run check:boundaries`. Sessions stay `Project` in stores, APIs, routes
and persisted keys; add no serialized alias
([terminology contract](../product-terminology.md)).

**Primitives.** Reuse what the built views use: `ContentHeader`, the
`AppSidebar` parts, and from `src/components/ui` `Button`, `SplitButton`,
`Card`, `Alert`, `DsText`, `DsIcon`, `Tag`, `Table`, `Skeleton`, `Dialog`,
`Input`, `Textarea`, `Select`, `ToggleGroup`. Reuse `BriefView`, `DraftView`,
`CheckList` and `RunStatusTag` from `Evidence.tsx`. Add no primitive one of
these covers.

**Tokens and axes** ([design system](../design-system/design.md)):

- Text: `DsText` roles only. `section` for section headings, `title` for card
  titles, `base` for body, `meta` for times and counts.
- Spacing: `gap-ds-stack-section` between sections, `gap-ds-stack-related`
  inside one, `p-ds-card-inset` in cards, `px-ds-page-gutter` for the page.
- Buttons: one `variant="primary"` per decision context; the rest
  `secondary`, `outline`, `ghost` or `text`. Header actions `size="sm"`.
- Status `Tag` tones, as the built views use them: `information` for
  Researching, Pending and No source; `success` for Completed, Approved,
  Passed and Supported; `error` for Failed and Rejected; `neutral` for
  Cancelled. A tag always has text.
- Icons: `DsIcon` `main`; `main-compact` only in tags and dense metadata;
  `illustration` only in empty states and onboarding.
- No raw colors, stock shadows, local icon sizes, or `max-w-*` on
  descriptions.

**States in every view:** loading (`Skeleton`, `role="status"`), empty, error
with **Try again**, running, blocked, long names (truncate with a tooltip),
narrow and short windows, 200% zoom, light and dark, keyboard order, reduced
motion.

**Accessibility requirements.** Accounts, the account page and Review meet
these (Built). Every new view must meet them too.

1. **Focus after approve or reject.** When a decided card leaves the list,
   focus moves to the next card's heading, else the previous card's, else the
   empty-state heading. **Cancel** on a reject returns focus to **Reject**. If
   the decision fails, focus stays on the button and the error `Alert`
   (`role="alert"`) is announced.
2. **Live region for run state.** Each view that lists runs has one polite
   live region that announces a change of state, for example "acme.example:
   research completed" or "acme.example: research failed". It announces
   changes only, never every poll.
3. **Blocked reason next to a disabled Approve.** The reason ("Approval is
   blocked until these checks pass: …" or "Enter your name to approve or
   reject.") sits directly after **Approve** in the same row and in reading
   order, wraps below it on narrow windows, and is linked with
   `aria-describedby`. It names the failing checks in text.

**i18n.** All copy in `src/i18n/locales/<locale>/layout.json` under `gtm-*`
keys, in all 11 locales, sentence case. Use "Session", "Space", "Task"; never
"Project", "Trajectory" or "Narrative".

**Validation for every part:**

```bash
npm test -- src/features/gtm
npm run type-check
npm run check:design-tokens
npm run check:i18n
npm run check:boundaries
npx eslint --config config/eslint.config.js src/features/gtm
git diff --check
```

Parts that change the Brain or libraries also run:

```bash
cd backend && uv run pytest tests/app -k gtm
cd libs && uv run pytest
```

**Handoff report:** as `AGENTS.md` requires.

## Part 1: Home

### 1.1 Goal

Open the app and see, on one screen, what needs a decision, what is still
researching, and how to start the next account.

### 1.2 Wireframe

```text
┌───────────────────┬─────────────────────────────────────────────────┐
│ ⌂ Home            │ Home                          [+ Research account]
│ ▣ Accounts        ├─────────────────────────────────────────────────┤
│ ☑ Review      (3) │ ┌ Needs review (3) ──────────── [Open Review →] ┐
│ ─────────────     │ │ acme.example  Faster dispatch   [Failed] 1 check failed
│ ◫ Sessions        │ │ beta.example  Shorter quotes    [Passed] Ready to approve
│                   │ └────────────────────────────────────────────────┘
│                   │ ┌ Researching (1) ───────────────────────────────┐
│                   │ │ gamma.example  [Researching]  Started 2 min ago │
│                   │ └────────────────────────────────────────────────┘
│                   │ ┌ Recent accounts ────────────── [All accounts →]┐
│                   │ │ acme.example  [Completed] 2 claims · 1 unknown │
│                   │ └────────────────────────────────────────────────┘
│                   │ Start from a playbook  [Account research and outreach]
└───────────────────┴─────────────────────────────────────────────────┘
```

Part 2 added the Space switcher above **Home**; Home shows the current
Space's work.

### 1.3 Primitives

`ContentHeader` (title **Home**, action **Research account**), one `Card` per
section, `DsText`, `Tag`, `Button` (`text` or `ghost`, rendered as links, for
**Open Review** and **All accounts**), `Skeleton`, `Alert`, the existing
`ResearchAccountDialog`, and `GtmSidebar` with a Home entry and a pending
count.

### 1.4 Tokens and axes

- Routine 40px `ContentHeader`; **Research account** is the only `primary`.
- Section headings `DsText as="h2" role="section"`, count in the heading text.
- Rows at least 36px; domain `role="base"`, time `role="meta"`.
- Sidebar count: `Tag tone="information"` with the label "3 drafts waiting
  for review".

### 1.5 States

- Loading: one `Skeleton` per section.
- Each section loads and fails on its own; a failed section shows an inline
  `Alert` with **Try again** and the rest of Home works.
- Empty: whole-Home empty state when there are no runs (Part 4); an empty
  section shows one line ("Nothing waiting for review").
- Running: refresh at the `hooks.ts` rates (runs 3 s while researching, else
  15 s; review items 10 s), only while visible; ignore stale responses.
- Lists show at most 5 rows and link to the full view.

### 1.6 i18n keys

`gtm-home`, `gtm-home-needs-review`, `gtm-home-researching`,
`gtm-home-recent-accounts`, `gtm-home-start-playbook`, `gtm-home-open-review`,
`gtm-home-all-accounts`, `gtm-home-nothing-waiting`, `gtm-home-checks-failed`
(count, plural), `gtm-home-ready-to-approve`, `gtm-review-pending-count`
(plural). The run-state live region reuses `gtm-announce-running`,
`gtm-announce-completed`, `gtm-announce-failed` and `gtm-announce-cancelled`
(domain).

### 1.7 Backend and API

Existing endpoints are enough: `GET /gtm/review-items?status=pending`,
`GET /gtm/playbook-runs`, `GET /gtm/playbooks`. Home derives its sections
with the `accounts.ts` helpers. Lists inherit the 200-item window.

**Routing.** Add `view=home` to `/gtm` and make it the default when `view` is
missing. The index route sends the user to `/gtm?view=home`; today it renders
the Session surface. `new-project`, Session links and every other route keep
working. **Sessions** in the sidebar leads back to the Session surface.

### 1.8 Tests and acceptance

- `GtmHome.test.tsx`: sections, per-section states, stale responses,
  interval switch, live-region announcements on change only.
- `GtmSidebar.test.tsx`: Home entry and pending count label.
- Router: index lands on `/gtm?view=home`; Session routes still resolve.

Done when a fresh start opens on Home; with one failed-checks draft and one
running run, Home shows both on one screen at 1280 × 800 and the sidebar count
is 1; **Research account** adds a run under Researching without a reload.

### 1.9 Validation

The standard set. No Brain changes.

### 1.10 As built

- **Keys.** Reused `gtm-all-accounts` (not `gtm-home-all-accounts`),
  `gtm-review-empty-pending` (not `gtm-home-nothing-waiting`) and
  `layout.sessions`. Added `gtm-home-section-count`, `gtm-home-started`,
  `gtm-home-account-counts`, `gtm-home-nothing-researching`,
  `gtm-home-research-loading`, `gtm-home-research-error` and
  `gtm-playbook-account-outreach`.
- **Playbook button.** **Account research and outreach** comes from the
  locale key, not from `GET /gtm/playbooks`.
- **Routing.** Only a fresh start redirects: the window's first location, at
  `/` with no query, goes to `/gtm?view=home` (`/home` in the web build). A
  reload of a window that already showed a page stays put
  (`FreshStartLanding`, session storage key `northgtm-fresh-start-done`).
- **Sidebar.** **Back** is gone; **Sessions** opens the Session surface. The
  Session sidebar's **GTM** tab opens Home and shows no pending count. The app
  rail's Home button still opens the Session surface.
- **Needs review rows** aren't links; **Open Review** opens Review.
- **Empty Home.** Each section shows its one-line empty text; the whole-Home
  empty state is Part 4.

## Part 2: Space as a GTM workspace

### 2.1 Goal

Set ICP, offer, brand voice and send policy once per Space; every run,
account and review item in that Space uses them.

### 2.2 Wireframe

```text
Acme EMEA
[ Sessions | Tasks | Automations | Files | Memory | GTM | Space settings ]

Ideal customer profile
  Who to write to      [ Head of Revenue Operations      ]
  Target companies     [ Mid-market logistics, 200–2,000 ]  (multiline)
  Offer                [ Faster dispatch planning        ]
Brand voice
  Tone                 [ Plain, specific, no hype        ]  (multiline)
  Example email        [ …                               ]  (multiline)
Send policy
  Word limit           [ 90 ]
  Banned phrases       [ synergy, circle back            ]  (one per line)
  Write by hand from   [ VP ▾ ]
  ⓘ Drafts that break these rules can't be approved.
                                   [Discard]  [Save GTM settings]
```

The Space switcher appears at the top of the GTM sidebar in this part.

### 2.3 Primitives

A **GTM** tab in `SpaceDetailTabsNav`, rendered by `SpaceDetail`. `Label`,
`Input`, `Textarea variant="outlined"`, `Select`, `Alert`, `Button`. As built,
the switcher is its own `DropdownMenu` with radio items
(`GtmSpaceSwitcher`): `SpaceSwitchDropdown` lists no Spaces.

### 2.4 Tokens and axes

- Fields at `default` size (40px); groups separated by `gap-ds-stack-section`
  with `DsText role="title"` headings. As built they are `h2`: the Space name
  is the only heading above the tab.
- **Save GTM settings** is the one `primary`, disabled until something
  changes; **Discard** is `secondary`.
- **Word limit**: `Input type="number"`, validation tone `error` outside 10
  to 500 whole words.

### 2.5 States

Loading, load error with retry, saving, save error that keeps edits, an
unsaved-changes warning on leaving the tab, read-only for a read-only Space.

### 2.6 i18n keys

`gtm-space-tab`, `gtm-space-icp`, `gtm-space-persona`, `gtm-space-targets`,
`gtm-space-offer`, `gtm-space-brand-voice`, `gtm-space-tone`,
`gtm-space-example-email`, `gtm-space-send-policy`, `gtm-space-word-limit`,
`gtm-space-banned-phrases`, `gtm-space-human-owned-from`,
`gtm-space-policy-note`, `gtm-space-save`, `gtm-space-discard`,
`gtm-space-unsaved`, `gtm-space-word-limit-invalid`.

### 2.7 Backend and API

- Existing: `SendPolicy` (`max_words`, `banned_phrases`, `human_owned_from`)
  and the run request's `send_policy`. As built, the UI no longer sends it;
  a run in a Space uses the Space's policy.
- New, in the GTM store keyed by `space_id`:
  `GET` and `PUT /gtm/spaces/{space_id}/settings` (`icp`, `offer`,
  `brand_voice`, `send_policy`), with defaults when nothing is saved.
- Optional `space_id` on `POST /gtm/playbook-runs`; the Brain loads the
  Space's send policy and brand voice and records `space_id` on the run and
  its review item. `?space_id=` filter on the run and review lists.
- The Writer step reads brand voice; the prompt version changes and runs
  record it in `produced_by`.

These are new fields on GTM's own API, not changes to Space or Project
contracts.

### 2.8 Tests and acceptance

- Libs: Space send policy and brand voice reach the checks and the Writer.
- Brain: settings round trip, defaults, validation, `space_id` filter, runs
  without `space_id`.
- UI: `GtmSpaceSettings.test.tsx`; dialog defaults; Space filtering.

Done when a banned phrase set in a Space fails **No banned phrases** and
blocks approval; setting **Write by hand from** to C-level lets a VP draft
pass **Recipient not human-owned** (C-level contacts still fail); two Spaces show different accounts and
review items; the dialog opens with the Space's persona and offer.

### 2.9 Validation

The standard set plus both `pytest` commands.

## Part 3: Sessions with GTM framing and agent roles

### 3.1 Goal

Do open-ended agent work about an account and find it again on that
account's page, with the roles that worked on it.

### 3.2 Wireframe

```text
← All accounts   acme.example   [Completed]          [Open session ▾]
                                                      New session for acme.example
                                                      Continue: "Pricing questions"

◫ Pricing questions   [Account: acme.example]   Researcher · Writer
```

### 3.3 Primitives

`SplitButton` for **Open session** (primary: new Session; menu: earlier
Sessions for this account), `Tag` for the account label, the existing
`SessionNavList` rows and Session header, and `AddWorker` for role presets.

### 3.4 Tokens and axes

- Account label: neutral `Tag`; it's a category, not a status.
- Roles: `DsText role="meta"` in the Session header, joined by " · ".
- **Open session**: `SplitButton size="sm"` in the header.

### 3.5 States

No Sessions for the account (menu shows only **New session**); linked account
not found (label stays, opening shows the account not-found state); link not
saved (the Session opens and a toast says so).

### 3.6 i18n keys

`gtm-session-open`, `gtm-session-new-for-account`, `gtm-session-continue`,
`gtm-session-account-label`, `gtm-role-researcher`, `gtm-role-writer`,
`gtm-role-researcher-description`, `gtm-role-writer-description`.

### 3.7 Backend and API

- Existing: the `new-project` operation, the Session conversation, and custom
  workers (name, description, tools, model) in `AddWorker`.
- New, in the GTM store: a link from a Session to an account (`space_id`,
  `project_id` stored as given, `kind`, `ref` = domain).
  `POST /gtm/session-links`, `GET /gtm/session-links?space_id=&ref=`. The
  Session itself is unchanged.
- New: a Session started from an account gets the account's brief as context
  in its first message.
- New: Researcher (browser, search, fetch) and Writer (documents) presets in
  `AddWorker`. They are ordinary custom workers.

### 3.8 Tests and acceptance

- Brain: link create and list, filters, `project_id` never changed.
- UI: split button, Session list label, header roles, presets; no "Project",
  "Trajectory" or "Narrative" in new copy.

Done when a user starts a Session from an account page, closes it and reopens
it from the same page; open-ended Sessions look as they do today; the
Researcher preset creates a working worker.

### 3.9 Validation

The standard set plus the Brain `pytest` command.

### 3.10 As built

- **Menu.** The `SplitButton` reads **New session**; its menu has **New
  session for {domain}** and **Earlier sessions** with "Continue: “{name}”"
  items. **New session** opens a dialog for the request and the Space.
- **API.** Also `POST /gtm/session-links/delete`, which removes the link of a
  Session the server refused. The app loads `GET /gtm/session-links` without
  filters, so it sees the newest 500 links.
- **Presets.** In **Add agent** under **Start from a role**. Researcher gets
  only the Search toolkit: custom workers have no browser or fetch toolkit to
  pick. Writer gets File Write. Preset ids are `researcher` and `writer`
  (`src/lib/agentRolePresets.ts`), apart from the playbook agents `scout` and
  `outreach`.
- **Header roles** list only presets that had a task assigned.
- **Space.** Starting the Session switches the app to the chosen Space before
  the Session is created.
- **Keys.** Added `gtm-session-new`, `gtm-session-earlier`,
  `gtm-session-continue-untitled`, `gtm-session-missing`,
  `gtm-session-link-failed`, `gtm-session-start-failed`,
  `gtm-session-no-space`, the dialog keys (`gtm-session-dialog-*`,
  `gtm-session-request*`, `gtm-session-space`, `gtm-session-start*`), the
  context keys (`gtm-session-context-*`) and `gtm-role-presets`.

## Part 4: Onboarding and empty states

### 4.1 Goal

Reach a first cited brief and draft in Review from first launch without
reading documentation.

### 4.2 Wireframe

```text
Set up GTM                                              Step 1 of 3
  ① Choose a model          [Local (Ollama) ▾]   ✓ Connected
  ② Create your GTM Space    Name [ Acme EMEA ]  Who to write to [ … ]
  ③ Research your first account   [Research account]   [Skip for now]

Empty Home
  (illustration)  Research your first account
  NorthGTM reads a company's public website, writes a brief where every claim
  cites a source, and drafts an email for your review. Nothing is sent.
  [Research account]   [Set up this Space]
```

### 4.3 Primitives

The existing `OnboardingSteps` and `Carousel` (new steps added, not a second
flow), `Select`, `Input`, `Button`, `HomeHubEmptyState` for every GTM empty
state, and `ResearchAccountDialog` and `NewSpaceDialog` behind the buttons.

### 4.4 Tokens and axes

- Empty-state art: `DsIcon recipe="illustration"` only.
- One `primary` per step and per empty state.
- Step progress as text ("Step 1 of 3"), not color alone.

### 4.5 States

No model (step 1 links to **Settings** > **Models** and blocks step 3); model
check fails (error with retry); **Skip for now** lands on Home with its empty
state; returning users never see the GTM steps again.

| View         | Empty-state title            | Primary action    |
| ------------ | ---------------------------- | ----------------- |
| Home         | Research your first account  | Research account  |
| Accounts     | No accounts yet (built)      | Research account  |
| Review       | Nothing waiting for review   | Go to Accounts    |
| Space GTM    | Set who you write to         | Save GTM settings |
| Sessions tab | No Sessions for this account | New session       |

### 4.6 i18n keys

Replace the values of `onboarding-dynamic-workforce`,
`onboarding-local-models` and `onboarding-pluggable-mcp` with GTM copy,
keeping the keys. New: `gtm-onboarding-title`, `gtm-onboarding-step`,
`gtm-onboarding-model`, `gtm-onboarding-space`,
`gtm-onboarding-first-account`, `gtm-onboarding-skip`, `gtm-home-empty-title`,
`gtm-home-empty-body`, `gtm-review-empty-action`.

### 4.7 Backend and API

Existing: model settings, Space creation, research run. New: the Part 2
settings endpoint for step 2, and an "onboarding done" flag in the frontend
settings store (not on the server).

### 4.8 Tests and acceptance

Onboarding flow (each step, skip paths, no model, returning user); empty
state in each view.

Done when a new user with Ollama running reaches a draft in Review from first
launch without leaving onboarding and Home, and every GTM view with no data
shows an empty state with one next action.

### 4.9 Validation

The standard set; `npm run check:i18n` covers locale parity for the replaced
onboarding strings.

### 4.10 As built

- **Where setup lives.** The three GTM steps are a setup panel on GTM Home
  (`GtmOnboarding`), not new steps in `OnboardingSteps` or `Carousel`.
  `OnboardingSteps` runs while the app installs its runtime, before the Brain
  is ready, so it can't check a model, save Space settings or start a run;
  `Carousel` isn't rendered anywhere. The three carousel strings
  (`onboarding-dynamic-workforce`, `onboarding-pluggable-mcp`,
  `onboarding-local-models`) still carry GTM copy, with the keys kept.
- **Step 1.** **Set up model** opens the Settings `ModelConfigurationDialog`
  for the provider picked in place, starting on Ollama; **Open Settings →
  Models** is the alternative. Subscription providers aren't listed.
- **Step 2.** The Space is created in place from a name (`useCreateGtmSpace`,
  a blank Space made current), not through `NewSpaceDialog`. That dialog's
  blank option names the Space "Untitled Space" and opens the Session
  surface, and GTM hides unconfigured placeholder-named Spaces, so the user
  would leave setup and the Space wouldn't show in GTM. Placeholder names are
  refused. The Space's settings use `GtmSpaceSettings` in a `basics` variant
  (who to write to, target companies, offer). The step is done when the
  settings are saved with a persona.
- **Step 3** opens `ResearchAccountDialog` and ends with **Open Review** or
  **Open brief**; either finishes setup.
- **Status.** Only `new`, `active`, `skipped` or `done` is stored, in the
  browser's `localStorage` (key `northgtm.gtm.onboarding`) on this device, not
  in a frontend settings store. Step progress is read from the model, the
  Space's settings and the runs. Any GTM run in any Space, or in No Space,
  marks a new device `done`. **Skip for now** leads to the empty Home, whose
  **Set up this Space** resumes setup.
- **Empty states.**

  | View         | Empty-state title                    | Primary action                      |
  | ------------ | ------------------------------------ | ----------------------------------- |
  | Home         | Research your first account          | Research account; Set up this Space |
  | Accounts     | No accounts yet                      | Research account                    |
  | Review       | Nothing waiting for review (Pending) | Go to Accounts                      |
  | Account page | No research found for this account.  | Research account, company filled in |
  | Space GTM    | Set who you write to (never saved)   | Save GTM settings, the form's own   |
  | Sessions     | No sessions for this account yet     | New session, in the same menu       |

  The account Sessions empty state is a muted label in the **New session**
  menu, not a separate tab. `HomeHubEmptyState` gained a description, a
  `primary` action variant, a second action, a focusable heading
  (`headingLevel`, `headingRef`) and an `announce` switch for
  `role="status"`. The Space GTM empty state is a heading above the form, not
  `HomeHubEmptyState`.

- **Keys.** Beyond 4.6: `gtm-onboarding-description`,
  `gtm-onboarding-step-title`, `gtm-onboarding-done`, the step 1 keys
  (`gtm-onboarding-model-*`), the step 2 keys (`gtm-onboarding-space-*`), the
  step 3 keys (`gtm-onboarding-research-*`, `gtm-onboarding-open-brief`),
  `gtm-home-empty-set-up`, `gtm-account-empty-body`, `gtm-session-none`,
  `gtm-space-basics-description`, `gtm-space-empty-title` and
  `gtm-space-empty-body`.

## Screens in later phases

| Screen                                                        | Phase   |
| ------------------------------------------------------------- | ------- |
| CSV import: map columns, import domains, explain skipped rows | Phase 3 |
| Signals on the account page and Accounts                      | Phase 3 |
| Playbook library: list playbooks, start one from its inputs   | Phase 4 |
| Send from Review through a connected mailbox, with limits     | Phase 5 |
| Campaign: accounts, run progress, Review filter               | Phase 7 |

## Open questions

Tracked in [open decisions](../07-implementation/open-decisions.md):
4 what a campaign is. Decisions 1 (where Space GTM settings live), 2 (runs
created before Space settings), 3 (who lands on Home) and 11 (first target
segment) are made.
