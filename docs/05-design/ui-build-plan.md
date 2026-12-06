# GTM-first UI build plan

Status: Plan · Updated: 2026-12-06

This plan turns the [GTM-first product model](./product-features-and-ui.md#2-gtm-first-product-model)
into four buildable parts, in order. Each part can ship on its own and leaves
the product working.

1. [Home](#part-1-home)
2. [Space as a GTM workspace](#part-2-space-as-a-gtm-workspace)
3. [Sessions with GTM framing and agent roles](#part-3-sessions-with-gtm-framing-and-agent-roles)
4. [Onboarding and empty states](#part-4-onboarding-and-empty-states)

Every part follows the [design system](../design-system/design.md) and the
[terminology contract](../product-terminology.md). Nothing here changes a
frozen identifier: Sessions stay `Project` in stores, APIs, routes and
persisted keys, and no serialized alias is added.

## Ground rules for every part

**Layout and primitives.** Build in `src/features/gtm` (a strict boundary in
`npm run check:boundaries`). Reuse what the built GTM views already use:
`ContentHeader` (routine 40px header, `Button size="sm"` actions),
`AppSidebar`, and from `src/components/ui`: `Button`, `Card`, `Alert`,
`DsText`, `DsIcon`, `Tag`, `Table`, `Skeleton`, `Dialog`, `Input`, `Textarea`,
`Select`, `ToggleGroup`. Do not add a primitive that one of these covers.

**Tokens and axes.**

- Text: `DsText` roles only. `page` for the one `h1` when a view has no
  `ContentHeader` title, `section` for section headings, `title` for card
  titles, `base` for body, `meta` for timestamps and counts.
- Spacing: `gap-ds-stack-section` between sections, `gap-ds-stack-related`
  inside a section, `p-ds-card-inset` in cards, `px-ds-page-gutter` for the
  page.
- Buttons: one `variant="primary"` per decision context (the view's main
  action); everything else `secondary`, `outline` or `ghost`. Header actions
  `size="sm"`.
- Status: `Tag` with a tone that carries meaning: `success` for Completed,
  Approved and Passed; `error` for Failed and Rejected; `information` for
  Researching and Pending. Never color alone: the tag always has text.
- Icons: `DsIcon` with `recipe="main"`; `main-compact` only in tags and dense
  metadata; `illustration` only in empty states.
- Surfaces: neutral cards with a boundary, no extra elevation in rows. No raw
  colors, stock shadows, local icon sizes or `max-w-*` on descriptions.

**States to build and test in every view:** loading (`Skeleton`), empty,
error with **Try again**, long content and long names (truncate with a
tooltip), narrow and short windows, 200% zoom, light and dark themes, keyboard
order, reduced motion.

**i18n.** All copy in `src/i18n/locales/<locale>/layout.json` under `gtm-*`
keys, in all 11 locales, sentence case. Use "Session", "Space", "Task"; never
"Project", "Trajectory" or "Narrative".

**Validation for every part.**

```bash
npx vitest run src/features/gtm
npm run type-check
npm run check:design-tokens
npm run check:i18n
npm run check:boundaries
npx eslint src/features/gtm
git diff --check
```

Parts that change the Brain also run:

```bash
cd backend && uv run pytest tests/app -k gtm
```

```bash
cd libs && uv run pytest
```

**Handoff report for every part** (from `AGENTS.md`): primitives reused,
tokens and axes chosen, states and themes verified, exceptions used, checks
that passed and checks not run.

## Part 1: Home

### 1.1 User goal

Open the app and see, within one screen, what needs a decision, what is still
researching, and how to start the next account.

### 1.2 Wireframe

```text
┌───────────────────┬─────────────────────────────────────────────────┐
│ [Acme EMEA      ▾]│ Home                          [+ Research account]
│                   ├─────────────────────────────────────────────────┤
│ ⌂ Home            │ ┌ Needs review (3) ──────────── [Open Review →] ┐
│ ▣ Accounts        │ │ acme.example  Faster dispatch at Acme          │
│ ☑ Review      (3) │ │               [Failed] 1 check failed          │
│ ─────────────     │ │ beta.example  Shorter quotes for Beta          │
│ ◫ Sessions        │ │               [Passed] Ready to approve        │
│ ⚙ Space settings  │ └────────────────────────────────────────────────┘
│                   │ ┌ Researching (1) ───────────────────────────────┐
│                   │ │ gamma.example  [Researching]  Started 2 min ago │
│                   │ └────────────────────────────────────────────────┘
│                   │ ┌ Recent accounts ────────────── [All accounts →]┐
│                   │ │ acme.example  [Completed] 2 claims · 1 unknown │
│                   │ └────────────────────────────────────────────────┘
│                   │ Start from a playbook
│                   │ [Account research and outreach]
└───────────────────┴─────────────────────────────────────────────────┘
```

In Part 1 the Space switcher is not shown yet (Part 2 adds it); Home shows all
GTM work, as Accounts and Review do today.

### 1.3 Reused primitives

`ContentHeader` (title "Home", primary action **Research account**), `Card`
per section, `DsText`, `Tag`, `Button` (`variant="text"` or `ghost` for
"Open Review" and "All accounts" links, rendered as navigation), `Skeleton`,
`Alert` for errors, the existing `ResearchAccountDialog`, and the existing
`AppSidebar` in `GtmSidebar` with a new Home entry and a pending count.

### 1.4 Tokens and component axes

- Header: routine 40px `ContentHeader`; **Research account** is the only
  `variant="primary"` on the view.
- Section headings: `DsText as="h2" role="section"`; counts in the heading
  text, not a separate badge.
- Rows: at least 36px, `DsText role="base"` for the domain, `role="meta"` for
  time; status `Tag` as in the ground rules.
- Sidebar pending count: `Tag` with `tone="information"` and an accessible
  label "3 drafts waiting for review".

### 1.5 States

- Loading: one `Skeleton` per section.
- Each section loads and fails independently; a failed section shows an inline
  `Alert` with **Try again** and the rest of Home still works.
- Empty: whole-Home empty state when there are no runs (see Part 4); a section
  with nothing in it shows one line ("Nothing waiting for review").
- Polling: refresh every 3 seconds while anything is researching, every
  10 seconds otherwise, only while Home is visible. Ignore stale responses (the
  pattern already used in `hooks.ts`).
- Lists show at most 5 rows with a link to the full view.

### 1.6 i18n

New keys: `gtm-home`, `gtm-home-needs-review`, `gtm-home-researching`,
`gtm-home-recent-accounts`, `gtm-home-start-playbook`,
`gtm-home-open-review`, `gtm-home-all-accounts`,
`gtm-home-nothing-waiting`, `gtm-home-checks-failed` (with count and plural
forms), `gtm-home-ready-to-approve`, `gtm-review-pending-count`.

### 1.7 Backend and API

- **Existing, enough for Part 1:** `GET /gtm/review-items?status=pending`,
  `GET /gtm/playbook-runs`, `GET /gtm/playbooks`. Home derives its sections on
  the client with the existing `accounts.ts` helpers.
- **New:** none.

### 1.8 Routing

- Add `view=home` to `/gtm` and make it the default when `view` is missing.
- Make the app's start page Home: the index route sends the user to
  `/gtm?view=home`. Today the index route renders the Session surface
  (`<Route index element={null} />` inside `WorkspaceSettingsRouteLayout`).
  Session links, `new-project` and every other route keep working.
- Keep a way back to the previous start page for users who mainly use
  Sessions: **Sessions** in the sidebar.

### 1.9 Tests

- `GtmHome.test.tsx`: sections render from mocked runs and review items;
  empty, error-per-section and loading states; stale responses ignored;
  polling interval switches between 3 s and 10 s; links navigate to Review and
  Accounts.
- `GtmSidebar.test.tsx`: Home entry, pending count with its accessible label.
- Router test: index route lands on `/gtm?view=home`; `/gtm` without `view`
  opens Home; existing Session routes still resolve.

### 1.10 Acceptance criteria

- A fresh start opens on Home.
- With one failed-checks draft and one researching run, Home shows both
  within one screen at 1280 × 800, and the Review count in the sidebar is 1.
- **Research account** opens the existing dialog and the new run appears under
  Researching without a reload.
- All checks in the ground rules pass; light, dark, 200% zoom and keyboard
  order verified.

## Part 2: Space as a GTM workspace

### 2.1 User goal

Set the ICP, offer, brand voice and send policy once per Space, and have every
run, account and review item in that Space use them.

### 2.2 Wireframe

```text
Acme EMEA
[ Sessions | Tasks | Automations | Files | Memory | GTM | Space settings ]

GTM
  Ideal customer profile
    Who to write to      [ Head of Revenue Operations        ]
    Target companies     [ Mid-market logistics, 200–2,000…  ]  (multiline)
    Offer                [ Faster dispatch planning          ]

  Brand voice
    Tone                 [ Plain, specific, no hype          ]  (multiline)
    Example email        [ …                                 ]  (multiline)

  Send policy
    Word limit           [ 90 ]
    Banned phrases       [ synergy, circle back              ]  (one per line)
    Write by hand from   [ VP ▾ ]
    ⓘ Drafts that break these rules can't be approved.

  Connections
    CRM                  Not connected    [Set up in Connectors]
    Mailbox              Not connected    [Set up in Connectors]

                                     [Discard]  [Save GTM settings]
```

The Space switcher from the GTM-first navigation appears at the top of the
GTM sidebar in this part.

### 2.3 Reused primitives

The Space detail tab bar (`SpaceDetailTabsNav`) gets one new tab, **GTM**,
rendered by `SpaceDetail` like the existing tabs. Fields use `Label`, `Input`,
`Textarea variant="outlined"`, `Select`; the info line uses `Alert`; actions
use `Button`. The connections rows link to the existing Connectors page; they
do not add a connector flow. The Space switcher reuses `SpaceSwitchDropdown`.

### 2.4 Tokens and component axes

- Fields: `default` size (40px); groups separated by `gap-ds-stack-section`
  with `DsText as="h3" role="title"` headings.
- **Save GTM settings** is the one `variant="primary"`; **Discard** is
  `secondary`. Save is disabled until something changes.
- Word limit: `Input type="number"` with field validation tone `error` and a
  message when it is not a whole number from 10 to 500.

### 2.5 States

Loading, load error with retry, save in progress, save error (keeps the
user's edits), unsaved changes warning when leaving the tab, read-only when
the Space is read-only (the existing legacy read-only hint).

### 2.6 i18n

New keys: `gtm-space-tab`, `gtm-space-icp`, `gtm-space-persona`,
`gtm-space-targets`, `gtm-space-offer`, `gtm-space-brand-voice`,
`gtm-space-tone`, `gtm-space-example-email`, `gtm-space-send-policy`,
`gtm-space-word-limit`, `gtm-space-banned-phrases`,
`gtm-space-human-owned-from`, `gtm-space-policy-note`,
`gtm-space-connections`, `gtm-space-crm`, `gtm-space-mailbox`,
`gtm-space-not-connected`, `gtm-space-save`, `gtm-space-discard`,
`gtm-space-unsaved`, `gtm-space-word-limit-invalid`.

### 2.7 Backend and API

- **Existing:** `SendPolicy` (`max_words`, `banned_phrases`,
  `human_owned_from`) and the run request's `send_policy` field. Draft checks
  already apply it.
- **New (Brain, GTM store, keyed by the existing `space_id`):**
  - `GET /gtm/spaces/{space_id}/settings` and
    `PUT /gtm/spaces/{space_id}/settings` with `icp`, `offer`, `brand_voice`,
    `send_policy`. Defaults when nothing is saved.
  - Optional `space_id` on `POST /gtm/playbook-runs`; when present the Brain
    loads the Space's send policy and brand voice and records `space_id` on
    the run and its review item.
  - `?space_id=` filter on `GET /gtm/playbook-runs` and
    `GET /gtm/review-items`.
  - Writer step reads brand voice as extra instructions; the prompt version
    changes, so runs record the new version.
- These are new fields on GTM's own API, not changes to Space or Project
  contracts.

### 2.8 Tests

- Libs: send policy from settings is applied; brand voice reaches the Writer
  prompt; prompt version recorded.
- Brain: settings round trip, defaults, validation errors, `space_id`
  filtering, runs without `space_id` still work.
- UI: `GtmSpaceSettings.test.tsx` for load, edit, validation, save, save
  error, unsaved-changes guard; research dialog defaults from the Space;
  Accounts and Review filter by the active Space.

### 2.9 Acceptance criteria

- Setting a banned phrase in a Space and researching an account whose draft
  uses it produces a failed **No banned phrases** check and blocks approval.
- Two Spaces show different accounts and review items.
- The research dialog opens with the Space's persona and offer filled in.

## Part 3: Sessions with GTM framing and agent roles

### 3.1 User goal

Do open-ended agent work about an account or a campaign (questions, a
battlecard, a list clean-up) and find it again next to that account or
campaign, seeing which GTM roles worked on it.

### 3.2 Wireframe

```text
Account page
← All accounts   acme.example   [Completed]          [Open session ▾]
                                                      New session for acme.example
                                                      Continue: "Pricing questions"

Session header
◫ Pricing questions   [Account: acme.example]   Researcher · Writer
(existing conversation timeline, Dev mode and Information density unchanged)

Sessions list
  Pricing questions          [Account: acme.example]     Dec 3
  Q1 logistics outbound      [Campaign: Q1 logistics]    Dec 1
  Clean up CRM export        —                           Nov 29
```

### 3.3 Reused primitives

`SplitButton` for **Open session** (primary action: new Session; menu: earlier
Sessions for this account), `Tag` for the account or campaign label, the
existing `SessionNavList` rows and Session header, and the existing
`AddWorker` dialog for role presets.

### 3.4 Tokens and component axes

- Account and campaign labels: `Tag` with a neutral tone; this is a category,
  not a status.
- Role names: `DsText role="meta"` in the Session header, separated by " · ".
- The **Open session** split button is `size="sm"` in the header.

### 3.5 States

No Sessions yet for this account (menu shows only "New session"); linked
account deleted or not found (the label stays, opening it shows the account
not-found state); Session started but the link failed to save (the Session
still opens and a toast says the link was not saved).

### 3.6 i18n

New keys: `gtm-session-open`, `gtm-session-new-for-account`,
`gtm-session-continue`, `gtm-session-account-label`,
`gtm-session-campaign-label`, `gtm-role-researcher`, `gtm-role-writer`,
`gtm-role-analyst`, `gtm-role-researcher-description`,
`gtm-role-writer-description`, `gtm-role-analyst-description`.

### 3.7 Backend and API

- **Existing:** creating a Session (the `new-project` operation), the Session
  conversation, custom workers (name, description, tools, model) in the
  `AddWorker` dialog.
- **New (Brain, GTM store):** a link table from a Session to an account or
  campaign: `space_id`, `project_id` (stored as given, never renamed),
  `kind` (`account` or `campaign`), `ref` (domain or campaign id).
  `POST /gtm/session-links`, `GET /gtm/session-links?space_id=&ref=`.
  The Session itself is unchanged.
- **New:** starting a Session from an account sends a first message with the
  account's brief attached as context, so the agents start from the cited
  evidence.
- **New:** three worker presets, Researcher, Writer and Analyst, offered in
  `AddWorker` with their tools preselected (Researcher: browser, search and
  fetch; Writer: documents; Analyst: terminal and files). They are ordinary
  custom workers; no new worker type.
- Campaigns: a campaign is a named group of accounts in a Space. Its storage
  is **new** and is the smallest part of this plan to build; if it slips, ship
  account Sessions first.

### 3.8 Tests

- Brain: link create and list, filter by Space and ref, links never change
  `project_id`.
- UI: account page split button (new and continue), Session list labels,
  Session header roles, role presets in `AddWorker`.
- Terminology: search the new copy for "Project", "Trajectory" and
  "Narrative".

### 3.9 Acceptance criteria

- From an account page the user starts a Session, asks a question, closes it,
  and reopens it from the same account page.
- The Session list shows the account label; open-ended Sessions look as they
  do today.
- Adding the Researcher preset creates a working custom worker with the right
  tools.

## Part 4: Onboarding and empty states

### 4.1 User goal

From first launch, reach a first cited brief and draft in Review without
reading documentation.

### 4.2 Wireframe

```text
Onboarding (existing steps: language, profile, appearance) then:

Set up GTM                                              Step 1 of 3
  ① Choose a model         [Local (Ollama) ▾]   ✓ Connected
  ② Create your GTM Space   Name [ Acme EMEA ]  Who to write to [ … ]
  ③ Research your first account                [Research account]
                                               [Skip for now]

Empty Home
        (illustration)
  Research your first account
  NorthGTM reads a company's public website, writes a brief where every
  claim cites a source, and drafts an email for your review. Nothing is sent.
                [Research account]   [Set up this Space]
```

### 4.3 Reused primitives

The existing `OnboardingSteps` flow and `Carousel` (new GTM steps and slides
added to it, not a second flow), `Select` for the model, `Input`, `Button`,
`HomeHubEmptyState` for every GTM empty state, and the existing
`ResearchAccountDialog` and `NewSpaceDialog` behind the buttons.

### 4.4 Tokens and component axes

- Empty-state art: `DsIcon recipe="illustration"` only.
- One `variant="primary"` per step and per empty state.
- Step progress as text ("Step 1 of 3"), not color alone.

### 4.5 States

No model set up (step 1 links to **Settings → Models** and blocks step 3);
model check fails (error with retry); Skip at any step lands on Home with the
matching empty state; returning users never see the GTM steps again.

Empty states to add or rewrite:

| View         | Title                        | Primary action    |
| ------------ | ---------------------------- | ----------------- |
| Home         | Research your first account  | Research account  |
| Accounts     | No accounts yet (built)      | Research account  |
| Review       | Nothing waiting for review   | Go to Accounts    |
| Space GTM    | Set who you write to         | Save GTM settings |
| Sessions tab | No Sessions for this account | New session       |

### 4.6 i18n

Replace the three onboarding slide strings (`onboarding-dynamic-workforce`,
`onboarding-local-models`, `onboarding-pluggable-mcp`) with GTM copy, keeping
the keys. New keys: `gtm-onboarding-title`, `gtm-onboarding-step`,
`gtm-onboarding-model`, `gtm-onboarding-space`, `gtm-onboarding-first-account`,
`gtm-onboarding-skip`, `gtm-home-empty-title`, `gtm-home-empty-body`,
`gtm-review-empty-title`, `gtm-review-empty-action`. Run `npm run check:i18n`
for parity.

### 4.7 Backend and API

- **Existing:** model settings, Space creation, research run.
- **New:** Part 2 settings endpoint for step 2; an "onboarding done" flag in
  the existing frontend settings store (not on the server).

### 4.8 Tests

- Onboarding flow test: each step, skip paths, no-model path, returning user.
- Empty state tests in each view.
- Locale parity through `npm run check:i18n`.

### 4.9 Acceptance criteria

- A new user with Ollama running reaches a draft in Review from first launch
  without leaving the onboarding and Home flow.
- Every GTM view with no data shows an empty state with one next action.

## Discrepancies found while writing this plan

These are reported, not resolved here:

1. **Start page.** GTM-first needs the app to open on Home; today the index
   route renders the Session surface.
2. **Send policy and Spaces.** `SendPolicy`'s docstring says its values come
   from Space context, but no code reads a Space; runs, accounts and review
   items have no `space_id`. Part 2 closes this.
3. **Playbooks vs skills.** The PRD previously placed GTM playbooks in
   `resources/example-skills/`; the built playbook is a YAML file in
   `content/playbooks/` run by the playbook runner. The PRD now follows the
   built design.
4. **Naming.** The earlier feature catalog proposed renaming Spaces to
   "Campaigns" or "Territories" and Sessions to "Runs" or "Missions". That
   conflicts with the terminology contract and was removed. "Run" is used only
   for a playbook execution, which is not a Session.
5. **Agent names.** Playbook agent ids are `scout` and `outreach`; the UI
   shows Researcher and Writer. The ids are kept.

## Open questions

1. Should GTM settings live in the GTM database (this plan) or as files in the
   Space folder, so they travel with Workspace Bundles?
2. Runs created before Part 2 have no Space. Show them in every Space, in a
   "No Space" group, or assign them to the first Space?
3. Should Home replace the start page for every user, or only once a GTM
   Space exists?
4. Is a campaign a list of accounts, a saved filter, or a playbook run over a
   list? Part 3 assumes a list of accounts.
