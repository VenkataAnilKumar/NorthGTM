# Screens and interactions

Status: Current · Updated: 2026-12-07

The GTM screens as they exist today: route, layout, components, states, copy
and accessibility. Copy is quoted from the en-us locale (`layout.json`,
`gtm-*` keys). What each feature does and its status are in the
[product catalogue](../02-product/product-catalogue.md). Visual rules come from
the [design system](../design-system/design.md); wording follows the
[terminology contract](../product-terminology.md).

## GTM area

Desktop app only. The web build has no **GTM** tab in the Session sidebar, no
**GTM** tab on the Space page, and `/gtm` sends a web visitor to `/home`.

**Route.** `/gtm?view=home`, `/gtm?view=accounts`, `/gtm?view=review`, and
`/gtm?view=accounts&account=<domain>` for an account page. A missing or
unknown `view` opens Home. Every screen can be linked to and reloaded.

**Entry.** A fresh start opens on Home: the window's first location, when it
is `/` with no query, redirects to `/gtm?view=home` (`/home` in the web
build). A reload of a window that already showed a page, and any first
location with a query (a share link, a Session to open), stay where they are
(`FreshStartLanding`). **GTM** in the Session sidebar opens Home. The app
rail's Home button opens the Session surface.

**Layout.**

```text
┌───────────────────┬──────────────────────────────────────────────┐
│ Acme EMEA      ⇅  │ Home                     [+ Research account] │
│ ⌂ Home            ├──────────────────────────────────────────────┤
│ ▣ Accounts        │ view content                                 │
│ ☑ Review      (3) │                                              │
│ ─────────────     │                                              │
│ ◫ Sessions        │                                              │
└───────────────────┴──────────────────────────────────────────────┘
```

- **Sidebar** (`GtmSidebar`): `AppSidebar` parts (`SidebarShell`,
  `SidebarSection`, `SidebarNavGroup`, `NavTab`, `SidebarSeparator`). The
  Space switcher on top; **Home**, **Accounts** and **Review**; then
  **Sessions**, which opens the Session surface and keeps an open Session.
- **Pending count.** **Review** carries a `Tag` (`information`) with the
  number of the current Space's pending drafts, once the queue has loaded and
  only when above 0. Screen readers hear it as the tab's description: "3
  drafts waiting for review". The Session sidebar's **GTM** tab has no count.
- **Header** (`GtmWorkspace`): a routine `ContentHeader` with `titleAsChild`,
  whose `h1` reads **Home**, **Accounts** or **Review**. On Home it carries
  **Research account** (`primary`, `size="sm"`).
- **Content:** `GtmHome`, `AccountsView`, `AccountDetail` or `ReviewView`.
  On Accounts (without an account open) and Review, the No Space group sits
  above the content.

**Space switcher** (`GtmSpaceSwitcher`). A `DropdownMenu` with radio items,
labelled "Space: {space}. Switch Space", listing active, set-up Spaces by
name under **Switch Space**. Choosing one sets the app's active Space. The
current Space is the active Space when GTM can use it, else the first usable
Space by name. With no usable Space the switcher is hidden and GTM shows every
run.

**Data window.** In a Space, runs are the Space's newest 200 plus the newest
200 in No Space, fetched separately. Review shows the Space's newest 200 items
for the selected status. Older ones don't show.

**Scope.** Home, Accounts, the account page, Review and the pending count show
the current Space's items only. Items in No Space show only in the No Space
group on Accounts and Review until moved. New research starts in the current
Space with `space_id`; with no Space, in No Space.

**Themes and languages.** Light and dark; all 11 UI locales.

**Accessibility.** The sidebar is a labelled navigation region (**GTM**); the
current view's tab carries `aria-current="page"`. The `h1` takes focus when
the view or account changes, so screen readers announce the new page.

## Home

What needs a decision, what is still researching, and recent accounts, for
the current Space.

```text
┌ Needs review (3) ──────────────────────────── [Open Review →] ┐
│ acme.example  Faster dispatch   [Failed] 1 check failed       │
│ beta.example  Shorter quotes    [Passed] Ready to approve     │
└───────────────────────────────────────────────────────────────┘
┌ Researching (1) ──────────────────────────────────────────────┐
│ gamma.example  [Researching]  Started 2 min ago               │
└───────────────────────────────────────────────────────────────┘
┌ Recent accounts ─────────────────────────── [All accounts →]  ┐
│ acme.example  [Completed]  Claims: 2 · Unknowns: 1            │
└───────────────────────────────────────────────────────────────┘
┌ Start from a playbook ────────────────────────────────────────┐
│ [Account research and outreach]                               │
└───────────────────────────────────────────────────────────────┘
```

**Components.** `GtmHome`: one `Card` per section with a `DsText as="h2"
role="section"` heading, `Button` (`text`) for **Open Review**, **All
accounts** and each domain, `Tag`, `RunStatusTag`, `Skeleton`, `Alert`, and
`ResearchAccountDialog`.

**Sections.**

- **Needs review ({number})**: pending drafts, newest first. Each row shows
  the account, the subject, **Passed** (`success`) with "Ready to approve" or
  **Failed** (`error`) with "{count} check failed". Rows aren't links;
  **Open Review** opens Review.
- **Researching ({number})**: running runs with a company domain, newest
  first, with **Researching** and "Started {time}". The domain opens the
  account page.
- **Recent accounts**: one row per domain, with its status tag and, for a
  completed run, "Claims: {claims} · Unknowns: {unknowns}", else the time.
  **All accounts** opens Accounts.
- **Start from a playbook**: **Account research and outreach** (`secondary`)
  opens **Research account**. The label is the locale string
  `gtm-playbook-account-outreach`, not the name from `GET /gtm/playbooks`.

Each list shows at most 5 rows (`HOME_LIST_LIMIT`). The count appears in the
heading once the section has loaded.

**States.** Each section loads and fails on its own.

| State   | What shows                                                                                                                                                                |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading | One skeleton per section, `role="status"`: "Loading review items", "Loading research", "Loading accounts"                                                                 |
| Error   | `Alert` (`error`) in the section: "Couldn’t load review items: {message}", "Couldn’t load research: {message}" or "Couldn’t load accounts: {message}", with **Try again** |
| Empty   | Per section: "Nothing waiting for review", "No research running", "No accounts yet"                                                                                       |

**Empty Home.** When the Space has no runs and no pending drafts, both loaded
without error, and there is no No Space run, Home shows one
`HomeHubEmptyState` (`Telescope`, `h2`) instead of its sections: **Research
your first account** / "NorthGTM reads a company’s public website, writes a
brief where every claim cites a source, and drafts an email for your review.
Nothing is sent." with **Research account** (`primary`) and **Set up this
Space** (`outline`), which opens [GTM setup](#gtm-setup). The header's
**Research account** is hidden while the empty state or setup shows.

**Refresh.** Runs and the pending queue follow the Accounts and Review rates.
Opening Home or Review fetches the pending queue again.

**Accessibility.** Each section is a `section` labelled by its heading. Home
has the same polite run-state live region as Accounts.

## GTM setup

Three steps on Home from a new install to a first draft in Review
(`GtmOnboarding`). Nothing is a gate: **Skip for now** and the sidebar stay
available throughout.

```text
Set up GTM                                              [Skip for now]
     Step 1 of 3
Three steps to your first researched account. Nothing is sent: every draft
waits for your approval.
┌ 1. Choose a model ────────────────────────────────────────────┐
│ Model provider [Ollama (local) ▾]  [Set up model]             │
│ [Open Settings → Models]                                      │
└───────────────────────────────────────────────────────────────┘
┌ 2. Create your GTM Space ─────────────────────────── [Done]   ┐
│ Acme EMEA writes to Head of Revenue Operations.               │
└───────────────────────────────────────────────────────────────┘
┌ 3. Research your first account ───────────────────────────────┐
│ [Research account]  Set up a model in step 1 first.           │
└───────────────────────────────────────────────────────────────┘
```

**When it shows.** The status is stored on this device only (`localStorage`
key `northgtm.gtm.onboarding`) as `new`, `active`, `skipped` or `done`. A
`new` status is decided once the runs first load: any GTM run, in any Space
or in No Space, makes it `done`; none makes it `active`. While `active`,
Home shows the setup in place of its sections. **Skip for now** sets
`skipped`; **Set up this Space** on the empty Home sets `active` again;
**Open Review** or **Open brief** at the end sets `done`.

**Progress.** Steps aren't stored; each is read from what is set up, so setup
resumes after a restart or a visit to Settings. "Step {step} of {total}"
names the first step not done. A done step shows a **Done** tag
(`success`). When a step finishes, focus moves to the heading of the step
that is now current.

**Step 1: Choose a model.** Done when GTM has a valid model (the same choice
as a run). Otherwise: "Research and drafts run on a model you choose: a local
model such as Ollama, which needs no key, or a cloud provider with your own
API key.", a **Model provider** `Select` starting on **Ollama (local)** and
listing every provider except subscription ones, **Set up model**
(`primary`), which opens the Settings `ModelConfigurationDialog` for that
provider, and **Open Settings → Models** (`text`). Done reads "Using
{model}." (provider name and model).

**Step 2: Create your GTM Space.** With no current GTM Space: "A Space keeps
one market’s accounts, drafts and settings together. Name it after the market
or team you sell to.", **Space name** (placeholder "e.g. Acme EMEA", up to 100
characters) and **Create Space** ("Creating…"). The Space is created in place
as a blank Space and becomes current. **Create Space** stays disabled while the
name is empty. A placeholder name ("Untitled Space", "New space") marks the
field invalid with "Choose a more specific name, such as the market you sell
to." and disables **Create Space**. With a current Space: "Space: {space}" and the Space's own GTM form in
its `basics` variant (**Ideal customer profile** only, with `h4` group
headings) and the description "Who you write to and what you offer. Brand
voice and send policy start with defaults; change them any time in this
Space’s GTM tab." Done when the settings are saved with **Who to write to**:
"{space} writes to {persona}."

**Step 3: Research your first account.** "Enter a company’s website.
NorthGTM reads its public pages, writes a brief where every claim cites a
page it opened, and drafts an email for your review." **Research account**
(`primary`) opens the Research account dialog; it is disabled without a model,
with "Set up a model in step 1 first." The newest run then shows with its
status tag:

| Run state | What shows                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------- |
| Running   | "Researching. This usually takes a few minutes; you can leave this page and come back."                     |
| Completed | "The brief and draft are ready. The draft is waiting for you in Review." **Open Review** and **Open brief** |
| Failed    | `Alert` (`error`) "Research didn’t finish: {message}" and **Research again**                                |
| Cancelled | **Research again**                                                                                          |

**States.**

| State             | What shows                                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Loading models    | `Skeleton`, `role="status"`, labelled "Checking your models"                                                                       |
| Models not loaded | `Alert` (`error`) "Couldn’t load your models. Check that NorthGTM is running, then try again." with **Try again**                  |
| Model invalid     | `Alert` (`warning`, `role="note"`) "Your saved model didn’t pass its check. Set it up again here, or fix it in Settings → Models." |
| Create failed     | `Alert` (`error`, `role="alert"`) "Couldn’t create the Space: {message}"                                                           |

**Accessibility.** The setup is a `section` labelled by **Set up GTM**. Steps
are an ordered list; the current step carries `aria-current="step"`. Step
headings are `h3` with `tabIndex={-1}`. The disabled **Research account**
points to its reason with `aria-describedby`. Setup has the same polite
run-state live region as Home.

## No Space group

Accounts whose runs belong to no Space, shown on Accounts and Review while a
Space is current.

**Components.** `NoSpaceGroup`: `Card` (`role="region"`), a plain `h2`, `DsText`,
`Button`, `Alert`.

**Copy.** Heading **No Space**. Description: "Researched before Spaces had GTM
settings. Move an account into {space} to see it and its drafts here; its
drafts are checked against this Space’s send policy." One row per domain
with **Move to {space}** (`outline`, labelled "Move {domain} to {space}");
**Move all to {space}** (`secondary`) with more than one account. Buttons read
"Moving…" while the request is open.

**Behaviour.** A move calls `POST /gtm/spaces/{space_id}/runs/move` with every
No Space run of the domain, then refreshes runs and Review. Runs without a
company domain aren't listed. The group disappears when empty.

**States.** Move failed: `Alert` (`error`, `role="alert"`) "Couldn’t move:
{message}"; a run already in another Space reads "This research already
belongs to another Space."

**Accessibility.** A polite live region announces "{domain} moved to
{space}". After a move, focus goes to the group heading, or to the
announcement when the group is gone.

## Accounts

One row per company domain, from that domain's newest run.

**Components.** `DsText` description, `Button` (`variant="primary"`,
`size="sm"`) for **Research account**, `Table`, `RunStatusTag` (`Tag`),
`Skeleton`, `Alert`, `HomeHubEmptyState` (`Building2`) for the empty state.

**Copy.**

- Description: "Companies you have researched. Each account keeps its latest
  research brief and draft."
- Columns: **Account**, **Status**, **Sources**, **Claims**, **Unknowns**,
  **Last run**. **Sources** counts the sources the newest brief rests on.
- Status tags: **Researching** (`information`), **Completed** (`success`),
  **Failed** (`error`), **Cancelled** (`neutral`).
- A row that is researching has **Cancel** (`outline`, `size="xs"`) next to
  its status tag. It reads "Cancelling…" while the request is open.

**States.**

| State         | What shows                                                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading       | 3 skeleton rows, `role="status"`, labelled "Loading accounts"                                                                                                                                           |
| Empty         | "No accounts yet" / "Research an account to get a brief with cited sources and a draft for review. Nothing is sent." with **Research account** (`primary`); the header's **Research account** is hidden |
| Error         | `Alert` (`error`): "Couldn’t load accounts: {message}" with **Try again**. The message is a short reason, never a raw response body                                                                     |
| Running       | Row status **Researching** with **Cancel**; the list refreshes every 3 seconds                                                                                                                          |
| Cancel failed | `Alert` (`error`) above the table: "Couldn’t cancel the research: {message}"                                                                                                                            |

**Refresh.** Every 3 seconds while any run is researching, otherwise every
15 seconds. Paused while the window is hidden; refreshes at once when the
window is shown or focused. A refresh never starts while the previous one is
still open, and a late, older response never overwrites a newer one.

**Accessibility.** The table is labelled **Accounts**. Each domain is a text
button labelled "Open {domain}". **Cancel** is labelled "Cancel research for
{domain}"; after a cancel, focus moves to the row's domain button. Counts use
tabular numbers, right-aligned. A polite `sr-only` live region announces a
run's state when it changes ("{domain}: research completed", "… research
failed", "… research cancelled", "… researching"), never on load or on a
refresh that changed nothing.

## Research account dialog

Starts the `account-outreach` playbook for one company.

**Components.** `Dialog` (`size="lg"`), `DialogHeader`, `Input`, `Select`,
`Alert`, `Button`.

**Defaults.** In a Space, **Who to write to** and **Offer** start from the
Space's GTM settings each time the dialog opens, unless already filled in.

**Copy.** Title **Research account**. Subtitle: "The agent reads the
company’s public website and writes a cited brief and a draft. The draft goes
to Review. Nothing is sent."

| Field           | Required | Notes                                                                       |
| --------------- | -------- | --------------------------------------------------------------------------- |
| Company website | Yes      | Placeholder "example.com"; normalised to a lower-case domain without `www.` |
| Who to write to | Yes      | Placeholder "e.g. Head of Revenue Operations"                               |
| Offer           | No       | Placeholder "What you want to say"                                          |
| Contact name    | Yes      |                                                                             |
| Contact title   | No       |                                                                             |
| Contact email   | No       | `type="email"`                                                              |
| Seniority       | Yes      | Individual contributor, Manager, Director (default), VP, C-level            |

Actions: **Cancel** (`outline`) and **Start research** (`primary`), which
reads "Starting…" while the request is open.

**Model.** The run uses the model marked default under **Settings** >
**Models** when it is valid, else the first valid one. Models through a
NorthGTM account aren't offered.

**States.**

- **Blocked:** **Start research** is disabled until the 3 required text
  fields have a value.
- **Starting:** both buttons are disabled and the dialog can't be closed.
- **No model:** `Alert` (`error`): "Add a model under Settings → Models
  first: your own API key for a cloud provider, or a local model. Models
  through a NorthGTM account can’t run GTM yet."
- **Error:** "Research didn’t start: {message}". The form keeps its values.
  With 2 runs already researching, the message is "Too much research is
  running at once. Wait for one to finish, or cancel one, then try again."
- **Success:** the dialog closes and clears; the account appears as
  **Researching** without a reload.

**Accessibility.** Every field has a visible title and an `aria-label`; the
**Seniority** select is labelled by its visible label.

## Account page

Shows the newest run for one account: the cited brief, the draft and its
checks.

```text
← All accounts   acme.example   [Completed]   Dec 2, 2026, 9:30 AM
ⓘ Nothing is sent. Approving records your decision; to send, copy the approved draft into your own mail client.

Research brief
  Claims
    [Supported] Acme sells logistics software.
      [Web] Acme home page  https://acme.example/ ↗  Retrieved Dec 1, 2026, 9:30 AM
    [No source] Acme employs about 400 people.
  Unknowns
    Budget owner — No page names who owns the budget.

Draft  [Pending]  [Open in Review]
  [Email] Claims used: 1
  Faster dispatch at Acme
  Hi Dana, …
  Checks
    ✓ Claims cited  [Passed]  1 of 1 cited
    ✓ Length        [Passed]  62 words (limit 90)
```

**Sessions.** **New session** (`SplitButton`, `size="sm"`) sits in the
account page header; see [account Sessions](#account-sessions).

**Components.** `AccountDetail` with `BriefView`, `DraftView`, `CheckList`
and `RunStatusTag` (all in `Evidence.tsx`); `Button` (`ghost`) for **All
accounts**, `Card`, `Tag`, `Alert`, `Skeleton`.

**Copy and tags.**

- Claims: **Supported** (`success`) when the claim cites at least one source,
  **No source** (`information`) otherwise.
- Sources: origin tag **Web**, **CRM**, **File** or **Person**, the title,
  the URL and "Retrieved {time}". Only `http` and `https` URLs become links;
  anything else shows as plain text.
- Draft: channel tag **Email** or **LinkedIn**, "Claims used: {count}",
  subject, body.
- Review status tag: **Pending** (`information`), **Approved** (`success`),
  **Rejected** (`error`), with **Open in Review**.
- Checks: one row per check with **Passed** or **Failed** and its detail.
  Check names and rules are in
  [draft checks and approval](../06-technical/approval-and-send-policy.md).

**States.**

| State         | What shows                                                                                                                                                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading       | 2 skeleton rows, `role="status"`                                                                                                                                                                                                                                                                  |
| Error         | "Couldn’t load accounts: {message}" with **Try again**                                                                                                                                                                                                                                            |
| Not found     | Only after a successful load: `HomeHubEmptyState` (`FileSearch`, `h3`) "No research found for this account." / "Research this account to get a brief with cited sources and a draft for review." with **Research account** (`primary`), which opens the dialog with **Company website** filled in |
| Running       | `Card`: **Researching** / "Researching this account. This page updates when the brief is ready." and **Cancel research** (`outline`), "Cancelling…" while the request is open                                                                                                                     |
| Cancelled     | `Card`: **Research cancelled** / "This research stopped before a draft was written. Research the account again to start over."                                                                                                                                                                    |
| Cancel failed | `Alert` (`error`) in the running card: "Couldn’t cancel the research: {message}"                                                                                                                                                                                                                  |
| Failed        | `Alert` (`error`): "Research didn’t finish", "Stopped at {step}" (`research` or `draft`), reason                                                                                                                                                                                                  |
| Empty         | "This brief has no claims." / "No unknowns were recorded."                                                                                                                                                                                                                                        |

A run cut off by a Brain restart is marked failed with the reason
"interrupted by a Brain restart". A run that takes longer than 600 seconds is
marked failed with "Timed out after 600 seconds". GTM runs can't be replayed
or resumed; those controls belong to Sessions.

**Accessibility.** The info note uses `role="note"`. After a cancel, focus
moves to the **Research cancelled** heading. The page has the same polite
run-state live region as Accounts. Brief and draft are
labelled `section`s with `h3` headings. Source links open in a new tab, are
labelled "Open source: {title}", and carry an `ExternalLink` icon at
`main-compact`.

## Review

A person approves or rejects each draft.

```text
ⓘ Drafts wait here for a person’s decision. Nothing is sent: approving records your decision only.
Reviewing as * [ Your name ]
Your name is attached to every decision you make here.
[Pending] [Approved] [Rejected]

┌ acme.example   Dec 1, 2026, 9:30 AM ─────────────────────────┐
│ [Email] Claims used: 1  ·  subject  ·  body                   │
│ Checks                                                        │
│   ✕ Claims cited  [Failed]  c2 has no source                  │
│ ▸ Evidence                                                    │
│ Decision will be recorded as Dana                             │
│ [Approve] Approval is blocked until these checks pass:        │
│           Claims cited                       [Reject]         │
│ Decisions are final and recorded with your name.              │
│ Nothing is sent. Approving records your decision; to send, …  │
└───────────────────────────────────────────────────────────────┘
```

**Components.** `ReviewView` and `ReviewCard`; `Alert`, `Input`, `ToggleGroup`,
`Card`, `Textarea`, `Button`, `Skeleton`, and the shared `DraftView`,
`CheckList` and `BriefView`.

**Reviewer.** **Reviewing as** is a typed name, not a signed-in user. It is
kept on this device and required before any decision. The field is limited to
`max-w-sm`; the hint under it spans the pane.

**Filter.** **Pending** (default), **Approved**, **Rejected**. Changing the
filter clears the list before loading, so cards from the previous filter never
show. The queue refreshes every 10 seconds while Review is open.

**Decisions.**

- **Approve** (`primary`) is disabled while any check fails ("Approval is
  blocked until these checks pass: {checks}") or no name is set ("Enter your
  name to approve or reject.").
- **Reject** (`outline`) opens **Reason for rejecting** with **Reject draft**
  (`primary`, `tone="error"`) and **Cancel**. **Reject draft** needs a name and
  a reason.
- Decided cards show "Approved by {name} · {time}" or "Rejected by {name} ·
  {time}" and "Reason: {reason}". Decisions are final.

**States.**

| State    | What shows                                                                                                                                                                                                                    |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading  | 2 skeleton rows, `role="status"`, labelled "Loading review items"                                                                                                                                                             |
| Empty    | `HomeHubEmptyState` (`Inbox`, `h2`): "Nothing waiting for review", "No approved drafts yet" or "No rejected drafts", with "Research an account to create a draft for review." **Pending** adds **Go to Accounts** (`primary`) |
| Error    | "Couldn’t load review items: {message}" with **Try again**                                                                                                                                                                    |
| Blocked  | **Approve** disabled with the reason right after it; **Reject draft** without a name shows its reason the same way                                                                                                            |
| Failed   | "Couldn’t record the decision: {message}" in the card                                                                                                                                                                         |
| No draft | "This item has no draft to show."                                                                                                                                                                                             |

**Accessibility.** The filter is labelled "Review status". The disabled
**Approve** and **Reject draft** point to their blocked reason with
`aria-describedby`. **Evidence** is a native `details` element. After a
decision the card leaves the Pending list and focus moves to the next card's
heading, else the previous card's, else the empty-state heading. A failed
decision keeps focus and shows its `Alert` in the card. **Cancel** on a reject
returns focus to **Reject**.

## Space GTM tab

The **GTM** tab on the Space page (`SpaceDetailTabsNav`, between **Memory**
and **Space settings**): who the Space writes to, its offer, brand voice and
send policy. Rules: [ADR 0002](../architecture/0002-space-gtm-settings.md).

**Components.** `GtmSpaceSettings`: `DsText`, `Input`, `Textarea`
(`outlined`), `Label`, `Select`, `Alert`, `Button`, `Skeleton`, `Dialog`.
Groups are `section`s with `DsText as="h2" role="title"` headings.

**Copy.** Description: "Who this Space writes to, what it offers, how it
sounds, and the rules every draft in it must pass."

| Group                  | Field              | Notes                                                                                                           |
| ---------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------- |
| Ideal customer profile | Who to write to    | Up to 200 characters                                                                                            |
|                        | Target companies   | Multiline, up to 2,000 characters                                                                               |
|                        | Offer              | Up to 500 characters                                                                                            |
| Brand voice            | Tone               | Multiline, up to 2,000 characters                                                                               |
|                        | Example email      | Multiline, up to 5,000 characters; "Drafts follow its style and length, never its facts."                       |
| Send policy            | Word limit         | `type="number"`; "From 10 to 500 words."; outside that, tone `error` and "Enter a whole number from 10 to 500." |
|                        | Banned phrases     | Multiline; "One per line. Matching ignores capitals."                                                           |
|                        | Write by hand from | `Select` of the five seniorities; "Contacts at this level or above get a hand-written email."                   |

Note under the policy: "Drafts that break these rules can’t be approved.
Saving checks drafts waiting for review again." Actions: **Discard**
(`secondary`) and **Save GTM settings** (`primary`), both disabled until
something changes; Save also while the word limit is invalid. A polite status
next to them reads "You have unsaved changes." or the save result.

**States.**

| State       | What shows                                                                                                                                                                                                               |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Loading     | 3 skeletons, `role="status"`, labelled "Loading GTM settings"                                                                                                                                                            |
| Load error  | "Couldn’t load GTM settings: {message}" with **Try again**                                                                                                                                                               |
| Saving      | The status next to the actions reads "Saving…"                                                                                                                                                                           |
| Saved       | "GTM settings saved. Drafts checked again: {rechecked}." Focus moves to it                                                                                                                                               |
| Save error  | "Couldn’t save GTM settings: {message}. Your changes are still here."                                                                                                                                                    |
| Unsaved     | "You have unsaved changes."; leaving the tab asks **Discard unsaved GTM settings?** with **Keep editing** and **Discard changes**                                                                                        |
| Never saved | Active Space with nothing saved: an `h2` **Set who you write to** and "Research and drafts in this Space use these settings. Start with who you write to and your offer; the rest has defaults." replace the description |
| Read-only   | Archived or legacy Space: `Alert` (`role="note"`) "This Space is read-only, so its GTM settings can’t be changed." and disabled fields                                                                                   |

## Account Sessions

Open-ended Sessions about one account, started and reopened from its page.

**Menu** (`AccountSessionMenu`). `SplitButton` **New session**; its menu,
labelled "Open a session for {domain}", has **New session for {domain}** and,
when the account has linked Sessions, **Earlier sessions** with one
"Continue: “{name}”" item per Session (name cut at 60 characters, full name
in the tooltip), or "Continue the session from {time}" without a name. With
none, a muted label reads "No sessions for this account yet".
Sessions in a deleted Space, or missing from a freshly loaded Space list, are
left out. Opening one that is gone shows the toast "This session no longer
exists. It may have been deleted."

**Dialog** (`AccountSessionDialog`, `size="md"`). Title **New session for
{domain}**. Subtitle "The account’s latest research brief, with its sources,
is added to your first message." or, without a brief, "This account has no
research brief yet, so the session starts without one." Fields: **What should
this session work on?** (required) and **Space**, a `Select` of active Spaces
that can hold a Session, starting on the active one. Actions **Cancel** and
**Start session** ("Starting…"). Cmd/Ctrl+Enter submits.

**Start.** The app switches to the chosen Space, creates the Session as a
team (`SessionMode.WORKFORCE`) with the request, a separator and the brief's
claims, sources and unknowns as the first message, stores the link with
`POST /gtm/session-links`, and shows the Session. If the server refuses the
Session, the link is removed with `POST /gtm/session-links/delete` and the
message waits in **New session**.

**States.** No Space: "No Space can hold a new session. Create a Space
first." No model or usage blocked: the same messages as **New session**.
Start failed: "The session didn’t start: {message}". Link not saved: the
Session opens and a warning toast says "The session opened, but it couldn’t
be linked to {domain}, so it won’t show on the account page. {message}"

**Session list and header.** A linked Session's row shows a neutral `Tag`
with the domain (read as "Account: {domain}"). Its header shows the tag
"Account: {domain}" and, in `DsText role="meta"`, the preset roles that had
a task assigned, joined by " · ", such as "Researcher · Writer". Open-ended
Sessions show neither.

**Role presets.** **Add agent** (`AddWorker`) shows **Start from a role**, a
`ToggleGroup` with **Researcher** and **Writer**, when adding (not editing).
A preset fills the name, the description (the agent's instructions) and the
tools; turning it off clears them. Researcher gets `search_toolkit`; Writer
gets `file_write_toolkit`. The saved worker is an ordinary custom worker with
`workerInfo.role` `researcher` or `writer`.

## Later screens

Screens for later phases are in the
[UI build plan](./ui-build-plan.md#screens-in-later-phases) and the
[roadmap](../07-implementation/roadmap.md).
