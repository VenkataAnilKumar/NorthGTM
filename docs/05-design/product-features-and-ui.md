# Screens and interactions

Status: Current · Updated: 2026-12-06

The GTM screens as they exist today: route, layout, components, states, copy
and accessibility. Copy is quoted from the en-us locale (`layout.json`,
`gtm-*` keys). What each feature does and its status are in the
[product catalogue](../02-product/product-catalogue.md). Visual rules come from
the [design system](../design-system/design.md); wording follows the
[terminology contract](../product-terminology.md).

## GTM area

Desktop app only. The web build has no **GTM** tab in the Home sidebar, and
`/gtm` sends a web visitor to `/home`.

**Route.** `/gtm?view=accounts`, `/gtm?view=review`, and
`/gtm?view=accounts&account=<domain>` for an account page. A missing or
unknown `view` opens Accounts. Every screen can be linked to and reloaded.

**Entry.** **GTM** in the Home sidebar opens Accounts. The app still starts
on the Session surface.

**Layout.**

```text
┌──────────────┬──────────────────────────────────────────────┐
│ ← Back       │ Accounts                    (ContentHeader)  │
│              ├──────────────────────────────────────────────┤
│ ▣ Accounts   │ view content                                 │
│ ☑ Review     │                                              │
└──────────────┴──────────────────────────────────────────────┘
```

- **Sidebar** (`GtmSidebar`): `AppSidebar` parts (`SidebarShell`,
  `SidebarBackHeader`, `NavTab`). **Back** returns to where GTM was opened
  from, or Home.
- **Header** (`GtmWorkspace`): a routine `ContentHeader` with `titleAsChild`,
  whose `h1` reads **Accounts** or **Review**.
- **Content:** `AccountsView`, `AccountDetail` or `ReviewView`.

**Data window.** Accounts are built from the newest 200 runs. Review shows
the newest 200 items for the selected status. Older ones don't show.

**Scope.** Runs, accounts and review items are global, not tied to a Space.

**Themes and languages.** Light and dark; all 11 UI locales.

**Accessibility.** The sidebar is a labelled navigation region (**GTM**); the
current view's tab carries `aria-current="page"`. The `h1` takes focus when
the view or account changes, so screen readers announce the new page.

## Accounts

One row per company domain, from that domain's newest run.

**Components.** `DsText` description, `Button` (`variant="primary"`,
`size="sm"`) for **Research account**, `Table`, `RunStatusTag` (`Tag`),
`Skeleton`, `Alert`, `DsIcon` (`illustration` in the empty state).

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

| State         | What shows                                                                                                                          |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Loading       | 3 skeleton rows, `role="status"`, labelled "Loading accounts"                                                                       |
| Empty         | "No accounts yet" / "Research an account to get a brief with cited sources and a draft for review. Nothing is sent."                |
| Error         | `Alert` (`error`): "Couldn’t load accounts: {message}" with **Try again**. The message is a short reason, never a raw response body |
| Running       | Row status **Researching** with **Cancel**; the list refreshes every 3 seconds                                                      |
| Cancel failed | `Alert` (`error`) above the table: "Couldn’t cancel the research: {message}"                                                        |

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

| State         | What shows                                                                                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading       | 2 skeleton rows, `role="status"`                                                                                                                                              |
| Error         | "Couldn’t load accounts: {message}" with **Try again**                                                                                                                        |
| Not found     | "No research found for this account." Only after a successful load                                                                                                            |
| Running       | `Card`: **Researching** / "Researching this account. This page updates when the brief is ready." and **Cancel research** (`outline`), "Cancelling…" while the request is open |
| Cancelled     | `Card`: **Research cancelled** / "This research stopped before a draft was written. Research the account again to start over."                                                |
| Cancel failed | `Alert` (`error`) in the running card: "Couldn’t cancel the research: {message}"                                                                                              |
| Failed        | `Alert` (`error`): "Research didn’t finish", "Stopped at {step}" (`research` or `draft`), reason                                                                              |
| Empty         | "This brief has no claims." / "No unknowns were recorded."                                                                                                                    |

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

| State    | What shows                                                                                                                               |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Loading  | 2 skeleton rows, `role="status"`, labelled "Loading review items"                                                                        |
| Empty    | "Nothing waiting for review", "No approved drafts yet" or "No rejected drafts", with "Research an account to create a draft for review." |
| Error    | "Couldn’t load review items: {message}" with **Try again**                                                                               |
| Blocked  | **Approve** disabled with the reason right after it; **Reject draft** without a name shows its reason the same way                       |
| Failed   | "Couldn’t record the decision: {message}" in the card                                                                                    |
| No draft | "This item has no draft to show."                                                                                                        |

**Accessibility.** The filter is labelled "Review status". The disabled
**Approve** and **Reject draft** point to their blocked reason with
`aria-describedby`. **Evidence** is a native `details` element. After a
decision the card leaves the Pending list and focus moves to the next card's
heading, else the previous card's, else the empty-state heading. A failed
decision keeps focus and shows its `Alert` in the card. **Cancel** on a reject
returns focus to **Reject**.

## Planned screens

Home, Space GTM settings, account Sessions with agent roles, and GTM
onboarding are specified in the [UI build plan](./ui-build-plan.md). Order and
later screens are in the [roadmap](../07-implementation/roadmap.md).
