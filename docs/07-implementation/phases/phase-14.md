# Phase 14 plan: the cinematic look

Status: Requirements approved 2026-12-29; design approved 2026-12-29; architecture approved 2026-12-29; built and tested 2026-12-29; reviewed 2026-12-29, all 4 findings fixed; docs step done 2026-12-29; accepted by the owner 2026-12-29 · Updated: 2026-12-29

Phase 14 gives the app the look of the [landing page](../../../site/index.html):
a dusk scene around the window, a serif for titles and squarer controls. It
follows the [six stages](../phase-process.md).

## 1. Requirements

The app and the landing page don't look like the same product. The page has a
fjord at dusk, a serif headline and square buttons; the app has a plain warm
frame, one typeface and pill buttons. In the app, a draft and its checks are
also stacked in one long card, so a person scrolls to reach **Approve**.

The owner asked for a cinematic, clean and modern design and chose the
direction of a private mock-up with six screens: Home in two themes, an
account, Review, an approved draft and **Set up GTM**. The rule behind it: the
scene is the window's frame, and the work is on a plain sheet in front of it.

### Requirements

| ID   | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                | Source                                  |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| V-1  | **Frame.** On every page, Settings, Sessions and a Session's own window included, the scene is behind the top bar, the rail and the sidebar. Page content is on an opaque sheet in the theme's own colours. The scene never shows behind text that is read or edited, apart from V-8's, V-11's and V-12's headlines.                                                                                                                                       | Owner 2026-12-29                        |
| V-2  | **Readable on the scene.** Text and icons on the scene have a contrast of at least 4.5:1, and 24 px or larger text at least 3:1, against the lightest part of the picture behind them. This holds at every window size from 1,100 × 700 (a Session window: 480 × 480) to 2,560 × 1,440.                                                                                                                                                                    | WCAG 2.2 AA; PRD accessibility          |
| V-3  | **Off switch.** **Settings** > **Appearance** has a **Scene** switch, on by default. Off shows a plain frame in the theme's colours at once, with no restart, and the choice is kept after a restart. The scene works with every theme, the custom one, and light and dark. With the system's high-contrast mode on, the plain frame shows whatever the switch says.                                                                                       | Owner 2026-12-29                        |
| V-4  | **Lights.** On Home, the cabin's windows are lit while at least one account is being researched in the Space, and dark otherwise, within 15 seconds of the change. The same fact is always in text beside it, and the picture is hidden from screen readers.                                                                                                                                                                                               | Owner 2026-12-29                        |
| V-5  | **Motion.** Only two things move that don't today: the light in the lit windows, and an approved draft settling into place, once, in 700 ms or less. Neither runs with reduced motion on. The light stops while the window is hidden or minimized, and adds at most 5% of one processor core on a 4-core computer with no graphics card.                                                                                                                   | Design guideline §12                    |
| V-6  | **Type.** Page titles, account names and draft subjects use the landing page's serif at 18 px or larger; everything else uses its sans. Both ship with the app and load without internet. Letters they don't have use the typeface the app has today, then the system's, so none of the 11 languages shows an empty box. Code keeps its typeface, and today's text sizes stay.                                                                             | Owner 2026-12-29                        |
| V-7  | **Shape.** Buttons, tags and tabs have slightly rounded corners in place of pills. The value is set once in the design tokens, with no page setting its own. Circles stay for avatars, count badges, switches, radio buttons and progress rings.                                                                                                                                                                                                           | Owner 2026-12-29                        |
| V-8  | **Home** opens with a headline that says how many drafts wait for the person and how many accounts are being researched, with **Open Review** and **Research account**. **Needs review**, **Researching** and **Recent accounts** keep their rows, and a draft with failing checks names them. **Start from a playbook** lists all five playbooks; today it has one. Each section keeps its loading, error and empty states.                               | Owner 2026-12-29; open issues 24 and 42 |
| V-9  | **Account page.** Each supported claim shows its quote highlighted, with the page, link and time beside it. Claims with no source come after them in their own group. The draft and **Activity** are in a side column. Everything on the page today stays, with contacts, unknowns, competitors, Sessions, campaigns and the account's actions.                                                                                                            | Owner 2026-12-29                        |
| V-10 | **Review** shows the list, the selected item and its checks side by side. In the default 1,440 × 810 window, a 90-word email with six checks and one failing shows its text, every check and **Approve**, **Reject** and **Edit** without scrolling. In a window too narrow for three columns they stack in that order. It works for all five playbooks' output, with the status and campaign filters, runs in no Space, editing and lists over 100 items. | Owner 2026-12-29; US-31                 |
| V-11 | **After approving.** While drafts wait, the approval shows in place: who approved it and when, **Copy email**, **Save to drafts** where the Space has a mailbox, and a way to the next draft. When an approval leaves nothing pending in the Space, the full scene shows with **Approved. Nothing was sent.** and the same actions. It never shows after a rejection or on opening an empty Review.                                                        | Owner 2026-12-29                        |
| V-12 | **First run.** **Set up GTM** and the start-up window show on the full scene. The three steps, their states and wording, and the start-up window's errors and **Try again** and **Open logs** stay as they are.                                                                                                                                                                                                                                            | Owner 2026-12-29                        |
| V-13 | **Every other page** (Accounts, Campaigns, Deals, Playbooks, run pages, Sessions, Agents, Settings, dialogs) keeps its layout and takes the frame, type and shape. Every page, action and setting in 1.1.0 is still there, checked against a list made before the first change.                                                                                                                                                                            | CLAUDE.md "Turn, don't remove"          |
| V-14 | **Accessibility.** The changed layouts meet WCAG 2.2 AA in the five built-in themes, light and dark: contrast, keyboard order, a visible focus ring on the scene and on the sheet, screen-reader names, and 200% zoom with nothing cut off.                                                                                                                                                                                                                | PRD accessibility                       |
| V-15 | **Languages.** New wording is in all 11 languages. In German, nothing is cut off in the changed layouts at 1,100 × 700.                                                                                                                                                                                                                                                                                                                                    | PRD localisation                        |
| V-16 | **Speed and size.** Home's first rows show no more than 100 ms later than in 1.1.0 on the same computer. Each installer grows by at most 2 MB. No new dependency is added.                                                                                                                                                                                                                                                                                 | CLAUDE.md free dependencies             |
| V-17 | **Design system.** `docs/design-system/design.md` and its viewer describe the new frame, type, shape and motion in the same phase, and `npm run check:design-tokens` passes with no new raw colour.                                                                                                                                                                                                                                                        | AGENTS.md                               |
| V-18 | **Pictures of the app** in the README, on the landing page and in the guides are retaken from the real app. The landing page's drawn signature becomes the typed name the app records.                                                                                                                                                                                                                                                                     | Writing rules                           |

### Not in Phase 14

- New GTM features, and changes to the Brain, the local server, the API or
  stored records.
- New layouts for the pages in V-13.
- Other scenes, video, sound, or a scene that follows the time of day.
- A larger or smaller text setting.
- Right-to-left layout for Arabic, which stays planned in the PRD.
- Matching a custom theme's own colours for contrast: the person chooses them.

### Exit criteria

- V-2: contrast measured from the running app at 1,100 × 700, 1,440 × 810 and
  2,560 × 1,440, and a Session window at 480 × 480.
- V-3: the switch, a restart, all five themes and a custom one in light and
  dark, and high-contrast mode.
- V-4 and V-5: a real run starts and ends with Home open; processor use with
  the light on, off and the window hidden; nothing moves with reduced motion.
- V-10: an email, a sequence, a battlecard, a launch kit and a digest reviewed
  in the app, at 1,440 × 810 and at 1,100 × 700.
- V-11: approving with drafts waiting, approving the last one, rejecting the
  last one, and opening an empty Review.
- V-13: the 1.1.0 list of pages, actions and settings, ticked off in the app.
- The changed screens by keyboard, at 200% zoom, in German and Japanese.
- V-16: Home's first rows timed against 1.1.0, and the four installers' sizes.
- The installers workflow passes on Windows, both Macs and Ubuntu.
- Earlier phases' tests pass, with none removed because its feature is gone.

### Owner decisions (2026-12-29)

- The whole app takes the frame, type and shape. Home, account pages, Review
  and **Set up GTM** also get new layouts.
- The full-scene approval shows when nothing is left to review, not after
  every draft.
- The scene is on by default in every theme, with an off switch.
- Buttons become squarer across the app.

### Review of the requirements (2026-12-29)

Checked against the code and the mock-up:

- **White text isn't readable everywhere on the picture (V-2).** In the
  band with the glow above the water, white has a contrast of 3.8:1 or less in
  a tenth of the area, and the lit windows are lighter still. The scene needs a dark
  layer under text, and the test has to measure the real window.
- **The sidebar's colours come from the theme (V-1).** In a light theme its
  text is dark, which can't be read on a dusk scene. The scene needs its own
  text colours, the same in every theme.
- **The new typefaces have Latin letters only (V-6).** Of the letters the main
  pages use, Russian lacks 61, Arabic 49, Japanese 618, Korean 529 and the two
  Chinese versions 786 and 815. Those languages keep today's typeface, so
  their titles won't be in the serif.
- **The mock-up's window is taller than the app's (V-10).** It's 1,440 × 900;
  the app opens at 1,440 × 810 and can be as small as 1,100 × 700.
- **Three columns don't fit a small window (V-10).** At 1,100 px the sheet is
  810 px wide, so the columns stack there.
- **One screen for each approval would slow a campaign down (V-11).** A campaign
  has up to 1,000 accounts, each with its own draft. The owner chose the end of the list.
- **The design guideline has to change (V-17).** It asks for pill buttons and
  tags (§2, §9, §10), gives titles no typeface of their own (§6) and advises
  against decorative motion (§12). It changes in this phase, with the tokens
  the app is built from.
- **Shape isn't only in tokens (V-7).** 114 uses of a full-round class are
  written in the app's own files. Each is a real circle or becomes a token.
- **A title typeface already named in the app isn't shipped.** The style sheet
  loads Palatino from a folder that doesn't exist, so two titles fall back to
  whatever the computer has. V-6 replaces it.
- **Themes (V-3, V-14).** The app has NorthGTM, Camel, Claw, Starfish and Whale
  and a custom one, each in light and dark. **Appearance** also sets a pattern
  behind Session pages; it stays.
- **Windows keeps its own title bar (V-1).** Windows draws it above the app, so
  the scene starts below it there.
- **Not provable here.** How the scene looks on a real Mac or Windows screen,
  and how fast it is on a computer with a weak graphics card, needs a person.

## 2. Design

Read first: [design system](../../design-system/design.md) and
[product terminology](../../product-terminology.md). The nine screens are
drawn at the app's real sizes on the owner's private canvas, "NorthGTM app
redesign". Where the canvas and this section differ, this section wins.

It reuses `Button`, `Tag`, `Card`, `Alert`, `Input`, `Select`, `ToggleGroup`,
`Switch`, `SettingsRow`, `Skeleton`, `ContentHeader`, `DsText`, `DsIcon` and
the GTM views. It adds one component, `Scene`, which draws the picture behind
the window, and one `DsText` option, `serif`.

### The frame (V-1, V-2)

| Part                              | With the scene                                                                                       |
| --------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Top bar, rail, sidebar            | The picture under a dark layer: `#0e1016` at 72%                                                     |
| Text, icons and marks on them     | The NorthGTM dark theme's colours, whichever theme is chosen. Default `#d9d2cc`, selected `#faf7f6`  |
| Selected and hovered rows         | `#faf7f6` at 14% and at 8%                                                                           |
| Review count, primary button      | `#ede1db` with `#1d1d1d` text                                                                        |
| Focus ring                        | The dark theme's ring, 2 px with a 2 px gap                                                          |
| Sheet                             | The theme's `neutral-subtle`, opaque, right of the sidebar, with its top-left corner rounded (12 px) |
| Menus and tooltips from the frame | The theme's own colours, as now                                                                      |

- At 72%, the default text has a contrast of 5.2:1 even over a white pixel, so
  V-2 holds for any part of the picture at any window size.
- The picture is anchored to the window's left edge, is never narrower than
  2,040 px and grows with a wider window. It fades into `#12141b` at its
  bottom edge. It stays still while a page scrolls or changes.
- Every page with this frame gets it from the shell: GTM, Sessions, Agents,
  Settings and a Session's own window, which has a top bar and no rail.
- On Windows the picture starts under the system's title bar.
- The first-launch language and theme steps keep their panel, on the scene.

### Turning it off (V-3)

**Settings** > **Appearance** gets a row under **Color mode**, with
`Switch size="sm"`:

- Title "Scene". Description "The dusk picture around the window. Off shows a
  plain frame."
- Off, the frame has today's colours from the chosen theme. Home's headline
  sits on that plain frame. The full-scene pages show the same content on it.
- In high-contrast mode the plain frame shows and the switch keeps its value.

### Lights and motion (V-4, V-5)

- Two pictures: windows lit, and dark. The lit one shows while the Space has at
  least one account being researched, on every page that shows the cabin: Home,
  **Set up GTM** and the approval scene. The start-up window's is always dark,
  as nothing runs yet.
- The words beside it: Home's second headline line; the running step in **Set
  up GTM**; "Researching 1 account." on the approval scene.
- The pictures change at once, with no fade.
- Lit windows glow between 55% and 100% strength over 5 seconds. The glow
  stops when the window is hidden or minimized, or the cabin is off screen.
- On the approval scene the draft rises 26 px into place in 700 ms, once.
- With reduced motion, the glow is steady and the draft is simply there.

### Type (V-6)

| Text                                            | Typeface                    | Role                                                |
| ----------------------------------------------- | --------------------------- | --------------------------------------------------- |
| Home, approval and **Set up GTM** headlines     | Hedvig Letters Serif        | `display`, 44/52 px; `page` on a sheet under 960 px |
| Account name on its page                        | Hedvig Letters Serif        | `page`, 28/36 px                                    |
| Draft subject in Review                         | Hedvig Letters Serif        | `section`, 20/28 px                                 |
| Page title in `ContentHeader`; account in a row | Hedvig Letters Serif        | `title`, 18/24 px                                   |
| Section headings                                | Schibsted Grotesk, semibold | `body-large`, 15/22 px                              |
| Everything else                                 | Schibsted Grotesk           | As now                                              |

- The serif has one weight, regular, and is never used under 18 px.
- `ContentHeader`'s title goes from 15 px semibold to the serif at 18 px; its
  row stays 40 px.
- Both cover Latin and Latin Extended, so names such as Łódź and Işık are
  whole. The files come to about 110 kB.
- In Russian, Arabic, Japanese, Korean and both Chinese languages, titles use
  Inter and then the system's typeface, so one line never mixes two.
- Numbers that line up in columns keep even widths, which Schibsted Grotesk has.

### Shape (V-7)

A 6 px button beside a 12 px field looks wrong, so the whole scale moves one
step.

| Role                                                     | Now    | Phase 14 |
| -------------------------------------------------------- | ------ | -------- |
| Button, icon button, split button, tab, toggle           | Full   | 6 px     |
| Tag                                                      | Full   | 4 px     |
| Compact control                                          | 8 px   | 6 px     |
| Field, menu row, media, rail and top-bar control         | 12 px  | 8 px     |
| Card, panel, popover, message, sheet                     | 16 px  | 12 px    |
| Dialog                                                   | 24 px  | 16 px    |
| Avatar, count badge, switch, radio, status dot, progress | Circle | Circle   |

Each full-round class written in a page is sorted by this table.

### Home (V-8)

Home has no `ContentHeader`. Its `h1` is the headline, 232 px tall with its
buttons, on the scene. The sheet follows, and both scroll together.

- **Line 1:** "2 drafts wait for you.", "1 draft waits for you." or "No drafts
  wait for you." The number is the Space's pending count, the one in the
  sidebar.
- **Line 2:** "Researching 1 account.", "Researching 2 accounts." or "No
  research running."
- **Loading:** a skeleton line for each; the lights are dark. **Failed:** that
  line is left out and its section on the sheet says why. If both fail, the
  headline is "Home".
- **Buttons:** **Open Review** (`primary`) and **Research account**. With
  nothing to review, **Research account** alone, as `primary`.
- **Nothing yet:** the headline, no buttons, and today's empty state on the
  sheet with its own two buttons.

On the sheet, sections are headings with rows between hairlines, not cards. At
960 px or wider there are two columns, 3 to 2: **Needs review** and
**Researching**; **Recent accounts** and **Start from a playbook**. Narrower,
one column in that order.

- **A row in Needs review:** the account's name, a tag with its kind, its
  subject, then "Ready to approve" (`success`) or "Blocked: Claims cited"
  (`error`), and its time. Two or more failing checks are listed with commas.
  The tag shortens when space runs out; its full text is its tooltip and its
  accessible name. The name opens that item in Review.
- **Start from a playbook:** all five, named as on **Playbooks**, each opening
  its page there. While they load, a skeleton; if they fail, today's
  **Playbooks** message with **Try again**.

### Account page (V-9)

`ContentHeader` keeps "Accounts". Under it: **All accounts**; then the
account's name, status, time, the Sessions button and the menu; then the
"Nothing is sent" text as a plain line, not a box. A running, failed or
cancelled run keeps its card, above both columns.

At 960 px or wider there are two columns:

- **Main:** **Research brief**, signals, unknowns, then **Contacts**.
- **Side, 344 px:** the draft or sequence card with its review status, **Open
  in Review**, text and checks, as now; then **Activity**.

Narrower, the main column comes first, then the side. The reading order is the
same in both.

**A supported claim** shows its **Supported** tag, the claim at 15 px, and its
quote on a highlight. The page is beside it (176 px): where it came from,
title, link, time retrieved. If a claim cites several pages, the one with the
quote is first. Under 640 px the page goes below the quote. A claim from an old
brief without a quote shows its pages only.

- The highlight is a new colour role, `quote`: `#ffeec2` in light themes and
  `#4b3d1c` in dark ones, with 15.4:1 and 9.2:1 for its text. It marks quotes
  and nothing else.
- **No source (3)** is its own heading after the supported claims, with a plain
  row for each and no tag. It's left out when there are none.

`BriefView` also draws the brief on run pages and under **Evidence** in Review,
so both get the same layout, in one column.

### Review (V-10)

`ContentHeader` "Review", then the status and campaign filters, then three
columns when the sheet is 960 px or wider:

| Column   | Width  | Holds                                                                                                               |
| -------- | ------ | ------------------------------------------------------------------------------------------------------------------- |
| List     | 232 px | Each item's account, kind, time, and "Ready to approve" or "Blocked: …"; **Show more** at the end                   |
| Item     | Rest   | Kind, time, campaign, edit line, **Edited** and **Original**, subject, text at 15 px, **Evidence**                  |
| Decision | 288 px | **Checks**, then **Reviewing as**, why **Approve** is blocked, **Approve**, **Reject**, **Edit**, and the two notes |

- Each column scrolls by itself, so the decision never leaves the window. On
  the canvas, a 94-word email with six checks and one failing ends at 567 px
  and its buttons at 605 px, in an 810 px window.
- Under 960 px they stack in that order. The list is then 176 px tall and
  scrolls. At 1,100 × 700 that's the case with the sidebar open; with it folded
  the sheet is 1,050 px, so the three columns show.
- **Reviewing as** moves from the top of the page to the decision it names. It
  shows for pending and approved items, still filled from the last name used.
- The box at the top that says nothing is sent goes from the page with items;
  the decision column says it. The empty state keeps it.
- **Runs in no Space** keep their group above the columns.

**The list** is one stop for Tab. Up and Down move through it, and the item
shows as you move; Home and End go to the first and last. The first item is
selected on opening, or the one a person came for from Home or an account.
**Open in Review** on an account now opens that draft; with one item shown at a
time, it would otherwise land on another.

- When the list refreshes, the same item stays selected.
- Choosing another item with unsaved changes asks first, with today's
  "Discard" question.

**By kind.** A sequence shows each email's checks under that email, as now, and
the decision column names the failing ones. A battlecard, launch kit and digest
keep their views in the item column. A wide table scrolls inside it.

**Editing.** The form takes the item column. **Save edit** and **Cancel**
take the buttons' place. **Reject** opens its reason in the decision column.

**Loading, error and empty** states are as now, in place of the three columns.

### After approving (V-11)

**Drafts still pending in the Space.** The item leaves the list and stays on
screen. The decision column becomes "Approved by Sam Tester · Dec 17, 2026,
5:52 PM" (focus moves here), then **Copy email** and the item's other actions,
**Save to drafts** where the Space has a mailbox, the "Nothing is sent" text,
and **Next draft** (`primary`) with "2 drafts waiting for review".

- **Next draft** opens the item that followed it, or the last one.
- With a campaign filter that has nothing left, **Next draft** turns the filter
  off.

**Nothing pending in the Space.** The sheet goes and the full scene shows. The
top bar, rail and sidebar stay.

- Left: the headline "Approved." and "Nothing was sent." (`h1`, takes focus);
  for an email or sequence, "Copy the approved text or save it to your drafts
  folder, then send it from your mail app."; who approved it and when;
  "Researching 1 account." if so; then the same actions and **Back to Review**.
- Right: the draft on its card, up to 540 px wide. One taller than the window
  scrolls inside its card.
- Under 960 px the card goes below the actions and the page scrolls.
- **Back to Review**, or any place in the sidebar, leaves it. It doesn't come
  back; the item is under **Approved**.

After a rejection the next item opens, as now. Rejecting the last one, or
opening an empty Review, shows today's empty state.

### First run (V-12)

**Set up GTM** has the approval scene's layout: its title as the headline,
today's text, "Step 1 of 3" and **Skip for now** on the left; the three steps in
one card on the right. Finished steps keep their **Done** tag. No wording
changes.

The start-up window shows the same scene with no rail or sidebar: its heading
as the headline, its text under it, and the parts, errors and buttons on a
card.

### Every other page (V-13)

Accounts, Campaigns, Deals, Playbooks, run pages, Sessions, Agents, Settings and
dialogs keep their layouts. They get the frame, the typefaces, the radii and the
serif page title. The two titles set in Palatino today use the serif. Charts,
code, terminals and the browser view don't change.

### New wording (V-15)

| Where          | English                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------- |
| Home           | "No drafts wait for you.", "1 draft waits for you.", "{{count}} drafts wait for you."       |
| Home           | "No research running.", "Researching 1 account.", "Researching {{count}} accounts."         |
| Home, Review   | "Blocked: {{checks}}"                                                                       |
| Review         | "Next draft"                                                                                |
| Approval scene | "Approved.", "Nothing was sent.", "Back to Review"                                          |
| Approval scene | "Copy the approved text or save it to your drafts folder, then send it from your mail app." |
| Appearance     | "Scene", "The dusk picture around the window. Off shows a plain frame."                     |

Everything else reuses wording the app has. For an email, **Copy** becomes
**Copy email**, which launch kits already use.

### Changes to the design guideline (V-17)

- §2 and §9: actions are slightly rounded, not pills; the radii above; the
  frame and sheet.
- §5: colours on the frame, and the `quote` role.
- §6: the two typefaces, `serif` and where it's allowed, the six languages.
- §10 and §11: tags; the `ContentHeader` title; the three-column Review pattern
  and its 960 px limit.
- §12: the glow and the settling draft are the only decorative motion.
- The viewer `docs/design-system/index.html` shows the same.

### Pictures (V-18)

After the build: the README's screens, the landing page's and the guides' are
taken again from the running app, with the same example data. The landing page's
"You decide" card shows "Approved by" with a typed name and the time.

### Review of the design (2026-12-29)

Checked against the code, and by measuring the nine drawn screens in Chromium:

- **Text on the scene:** the lowest contrast on any drawn screen is 6.2:1 with
  the scene and 5.5:1 without it. Only 1,440 × 810 and 1,100 × 700 were
  measured; the test stage measures the app at the other sizes.
- **What changed since the first mock-up:** the window is 810 px tall, not 900;
  text is the app's own sizes; the sidebar stays on the approval and set-up
  scenes; the reviewer's name is beside the decision; the set-up headline is
  the app's own title.
- **Lights on the approval and set-up scenes.** The first mock-up lit them
  always. V-4 says lit means research is running, so they follow the same rule.
- **Account pages have no competitors section (V-9).** V-9 lists one among what
  stays. Competitors are only in battlecards, on their run page and in Review,
  and stay there.
- **Radii go further than V-7 asks.** V-7 names buttons, tags and tabs. Fields,
  cards and dialogs move one step with them.
- **Clicking a name in Home and Open in Review** are the two behaviours that
  change outside Review, both because Review now shows one item at a time.
- **Not drawn:** German and Arabic, the start-up window, Sessions, Campaigns,
  Deals and dialogs. The test stage checks them in the app.

## 3. Architecture

[ADR 0016](../../architecture/0016-cinematic-look.md). In short:

- **Only the app changes.** The Brain, the server, the databases and saved data
  stay as they are.
- **The scene** is one dark picture with a small overlay for the lit windows.
  One component draws it behind the window; a small store says where it sits and
  whether it's lit.
- **The frame's colours** come from the existing theme engine: the NorthGTM dark
  theme, applied only to the top bar, rail, sidebar and text on the scene. The
  switch changes one attribute.
- **Typefaces** are files in the app, not packages. One old style rule that
  forces Inter on everything goes first.
- **Radii** become design-token roles in all 514 places, and a check stops new
  plain ones.
- **Layouts** follow the sheet's width, not the window's. Review is split into
  list, item and decision, and opens one draft by its run.

### Order of work

Each step leaves a working app and is committed on its own.

1. **Before any change:** list every page, action and setting in 1.1.0 (V-13),
   and time Home's first rows 20 times (V-16).
2. Tokens, typefaces and radii, with the check.
3. The scene, the frame and the **Scene** switch.
4. Home, then the account page.
5. Review, then the approval scene.
6. **Set up GTM** and the start-up window.
7. New wording in the other 10 languages, the design guideline and its viewer.

New pictures of the app (V-18) come after the test stage, from the final build.

### How each requirement is tested

| Requirement          | Test                                                                                                           |
| -------------------- | -------------------------------------------------------------------------------------------------------------- |
| V-1, V-3, V-13       | Component tests for the frame's parts and the switch; the 1.1.0 list ticked off in the app                     |
| V-2, V-14            | A unit test of the frame's text colours over white; screenshots measured in 5 themes, light and dark, 3 sizes  |
| V-4, V-5             | Component tests with runs starting and ending; processor use over 60 seconds; reduced motion                   |
| V-6, V-7, V-17       | `check:design-tokens`; a screenshot in each of the 11 languages                                                |
| V-8, V-9, V-10, V-11 | Component tests for each state in the design; the real app with a scripted model; a Space with over 100 drafts |
| V-12                 | Today's setup and start-up tests, unchanged; the real app's first run                                          |
| V-15                 | `check:i18n`; German at 1,100 × 700                                                                            |
| V-16                 | Home timed 20 times against step 1; the installers workflow's sizes                                            |

### Review of the architecture (2026-12-29)

- **The lit and dark pictures (V-4)** were two full pictures in the design. One
  picture and an overlay look the same and also carry the glow.
- **Code text** changes from Inter to a code typeface in 54 places. The design
  says code doesn't change. It's a side effect of the typeface fix and matches
  the design system, so it's kept and noted here.
- **The six languages** use Inter for all text, not only titles: Schibsted
  Grotesk lacks their letters too, and mixing would happen in every line.
- **Contrast setting:** the frame ignores it, or a low setting would break V-2.
- **Approving with a campaign filter:** today the Space's count is read again in
  the background. The full scene needs the new count, so Review now waits for it.
- **Two runs on one account** count as one account in the headline and as two
  rows under **Researching**, as now.

## 4. Implementation

Built 2026-12-29 on `claude/happy-hawking-in70cq`, one commit for each part.

| Part                                 | Where                                                                               |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| Radii as token roles, with the check | `semantic.dimension.json`, `check-design-token-usage.mjs`                           |
| Typefaces                            | `src/style/fonts.css`, `src/assets/fonts/`, `DsText serif`                          |
| Scene, frame colours, **Scene**      | `src/components/Scene/`, `sceneStore.ts`, `role.color.json`, `themeTokens/frame.ts` |
| Home; account page                   | `GtmHome.tsx`; `AccountPage.tsx`, `Evidence.tsx`                                    |
| Review; approval scene               | `ReviewView.tsx` and its list, item and decision parts; `ApprovalScene.tsx`         |
| **Set up GTM**; start-up window      | `GtmOnboarding.tsx`; `StartupPanel.tsx`; both on `SceneLayout.tsx`                  |
| Guideline and viewer                 | `docs/design-system/`                                                               |

New wording is in all 11 languages. No Brain, library, server or saved-data code
changed.

### Measured on 1.1.0 first

- 39 page states and their controls were listed from the running app, for V-13.
  The list doesn't cover dialogs, a Session with messages, **Set up GTM**, the
  start-up window or a Session's own window.
- Home's first rows took 919 ms at the median of 20 loads (779 to 1,327 ms), so
  V-16 allows 1,019 ms by the same method.

### Different from the plan

- **The frame has more colour roles than ADR 0016 names.** `frame-bar`,
  `frame-open` and `frame-ink-selected` were added, as the top bar, the open
  scene and the selected row's text each need their own value on a plain frame.
- **The approved draft rises 24 px in 600 ms**, not 26 px in 700 ms.
- **The account name stays on the item in Review**, above the draft's subject.
  Without it, the stacked layout never says whose draft it is.
- **An approval asks the Brain how many drafts wait.** The list holds up to 100, so
  it can't tell whether the queue is empty. If the answer can't be read, the
  approval stays in place and no scene shows.
- **Two lines left Review.** "Decision will be recorded as…" and the hint under
  **Reviewing as** explained a field that was far from the buttons. It's now
  directly above them.
- **An open item from Home or an account can be older than the list.** It's
  read by its run and put on top.
- **The edit boxes grow with their text**, so a whole email shows while it's
  edited.
- **Campaign, playbook and run names use the serif at `page` size**, like
  account names.
- **The breadcrumb's last item stays in the sans**, as it's a path, not a title.
- **The viewer's old draft plan is gone.** It proposed pills and listed defects
  that were fixed long ago. The page now ends with a copy of the guideline.

### Found and fixed on the way

- **Russian, Arabic, Japanese, Korean and Chinese kept the Latin typefaces.**
  The rule gave `:lang()` a list, which the app's Chromium drops. Each language now
  has its own `:lang()`, with a test.

### What was run

- **The whole app test suite:** 6,765 passed, 16 skipped, none failed, at commit
  `1c28a4b`. The language rule and its test came later and were run by themselves.
- **Type check, ESLint on the changed files, boundaries, languages and design
  tokens:** clean at each commit.
- **In the running app, with a scripted set of real data:** Home, the account
  page, Review with all five kinds of output, **Set up GTM** and the start-up
  window, at 1,440 × 810 and 1,100 × 700. The account page and Review were also
  seen in dark and with the scene off. Review was seen in German, Arabic and Japanese.

Left for the test stage: the other colour themes, high contrast,
200% zoom, a screen reader, a Session's own window, saving to drafts from the
approval scene, the start-up window's update and newer-data messages, V-13 and
V-16 against 1.1.0, all four systems in the installers workflow, and V-18's new
pictures.

## 5. Test

Run 2026-12-29 in this container (4 cores, 16 GB, Ubuntu 24.04, no desktop).
The by-hand part drove the real app, run from source in Electron, with
Playwright. It used the real Brain and server, runs saved in earlier phases and
a scripted model.

| Requirement or criterion                                 | Result                     | Evidence                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V-1, V-13: every 1.1.0 page, action and setting is there | Passed                     | All 42 listed page states opened with their controls; only headings and wording changed as planned                                                                                                                                                                                            |
| V-2: text on the scene                                   | Passed                     | Lowest 8.2:1 on the frame, in the 5 themes, light and dark, at 3 sizes and in a 480 × 480 Session window                                                                                                                                                                                      |
| V-3: the switch                                          | Passed                     | At once, after a restart, with a custom theme, and off by itself in high contrast                                                                                                                                                                                                             |
| V-4: lit windows                                         | Passed                     | Lit 0.4 s after a run started and dark 0.8 s after it ended; the headline says the same                                                                                                                                                                                                       |
| V-5: processor use and motion                            | Passed, after fix 1        | 3.4% of one core while lit; nothing moves with reduced motion; a hidden window by component test only                                                                                                                                                                                         |
| V-6: type                                                | Passed                     | Home seen in all 11 languages, with no empty boxes                                                                                                                                                                                                                                            |
| V-7, V-17: shape, tokens                                 | Passed                     | `check:design-tokens`                                                                                                                                                                                                                                                                         |
| V-8, V-9: Home, account page                             | Passed                     | Component tests; both used by hand                                                                                                                                                                                                                                                            |
| V-10: Review                                             | Passed                     | All five kinds of output at 1,440 × 810 and 1,100 × 700; a 90-word email with its checks and buttons needs no scrolling at 1,440 × 810                                                                                                                                                        |
| V-11: approval                                           | Passed, after fix 5        | Below                                                                                                                                                                                                                                                                                         |
| V-12: first run                                          | Passed                     | The Ubuntu installer from the run below, in a new home folder: **Set up GTM** after 15.4 s, then **Skip for now** to Home                                                                                                                                                                     |
| V-14: contrast, keyboard, 200% zoom                      | Passed, after fixes 2 to 4 | Below                                                                                                                                                                                                                                                                                         |
| V-15: German at 1,100 × 700                              | Passed, after fix 4        | Home, account, Review, editing, Settings, **Set up GTM**, the approval and the start-up window; Japanese too, except start-up                                                                                                                                                                 |
| V-16: Home's speed                                       | Passed                     | Medians of 632 and 664 ms against 597 and 600 ms for 1.1.0, 10 loads each in turn; the limit is 100 ms more                                                                                                                                                                                   |
| V-16: installer sizes                                    | Passed                     | Against 1.1.0: Windows 0.9 MB larger; Ubuntu 0.6 MB, Mac (Apple) 0.3 MB and Mac (Intel) 1.7 MB smaller; the limit is 2 MB more                                                                                                                                                                |
| Four installers                                          | Passed                     | [Run 52438295460](https://github.com/VenkataAnilKumar/NorthGTM/actions/runs/52438295460), commit `f03a3d8`: all four build, and the start-up test passes on Windows, both Macs, Ubuntu 22.04 and 24.04. The Apple-chip Mac ran on the second try, as GitHub had no free machine for the first |
| Earlier phases' tests                                    | Passed                     | App 6,771 passed, 16 skipped, none failed; no test file removed; the rest below                                                                                                                                                                                                               |
| V-18: new pictures                                       | Passed                     | Taken 2026-12-29 from the running app, after the review's fixes; see section 7                                                                                                                                                                                                                |

**Approving (V-11):**

- With drafts waiting, the approval shows in place. After the last one, the
  scene shows. Rejecting the last one shows the empty Review, without a scene.
- **Save to drafts** on the scene put the email, with its unsubscribe line, in
  the drafts folder of a real mail server (Dovecot, in this container). Nothing
  was sent.
- With 120 drafts waiting, Home says 120 and Review shows 100, then **Show 20
  more**.

**Contrast, keyboard and zoom (V-14):**

- **At rest:** 7,730 measurements on Home, an account, Review and Settings in the
  5 themes, light and dark, and the full scenes besides. None is below 4.5:1.
- **Under the pointer:** 129 controls each in NorthGTM, Claw and Camel dark and
  Claw light. The lowest is 4.55:1. Starfish and Whale are covered by a test of
  their colours.
- **Focus mark:** 3.29:1 or more in the 5 themes, light and dark.
- **Keyboard:** Home, an account, Review, **Set up GTM** and the approval have
  22 to 38 stops, the page's first and then the frame's. Each has a name and is
  on screen.
- **200% zoom:** nothing is cut off on the same screens, or on the start-up
  window with each of its data messages.

### Found and fixed

1. **The lit windows used a whole processor core.** The animation's cost was in
   the graphics process, which the first measurement missed. A timer now
   changes the light four times a second.
2. **Keyboard focus was hard to see.** The mark was 1.98 to 2.44:1 in Claw,
   Starfish and Whale, and hidden on sidebar rows and links. 1.1.0 had this too.
3. **Text faded under the pointer.** Text buttons fell to 1.0 to 1.3:1, as two
   colours were mixed the wrong way round. 1.1.0 had this too. The primary
   button's text fell to 3.4:1 in three dark themes.
4. **Labels were cut off.** Long blocked labels at 200% zoom, the theme list in
   German and **Color mode** in Japanese now wrap or widen.
5. **Next draft lost the keyboard focus** when it turned off a campaign filter
   that had nothing left.
6. **High contrast hid what was selected.** Selection, focus and a switch's
   position now show in the system's colours.

Fixes 2, 3 and 5 have a test that fails without them.

### Known and not changed

- The seconds in "Worked for 4s" in a Session are 3.86 to 4.48:1 in three light
  themes. The colour is the one 1.1.0 has and is used in 80 places.
- Arabic is still laid out from left to right, as in 1.1.0.

### Not run

- **A screen reader.** Names, order and announcements were checked in the page
  itself.
- **The Brain's, server's and libraries' tests.** Nothing in `backend/`,
  `server/`, `libs/`, `content/` or `electron/` changed in this phase.
- **A person using it on Windows or a Mac.** The installers workflow starts the
  app there, but nobody looks at it.

## 6. Review

Code review of the Phase 14 change (`1d482da..3b807db`), 2026-12-29: 4
findings, all new in this phase. All fixed the same day:

1. An approval stayed on screen after a switch to another Space, and hid that
   Space's drafts. Review now starts again in each Space.
2. A typed rejection reason was lost, without a question, when another draft or
   filter was chosen. Each draft now keeps its own reason while Review is open.
3. With a campaign filter on, **Review** in the sidebar dropped an open edit
   without asking. The same draft now stays selected when a filter changes and
   still lists it. One with unsaved changes stays on screen until the person
   leaves it, even if the list no longer has it.
4. After **Open in Review** on a decided draft, Review stayed on **Approved** or
   **Rejected** on later visits, so **Open Review** on Home didn't show the
   pending drafts. The next visit now opens on **Pending**, unless the person
   chose a filter.

Each has a test that fails without the fix. All four were also checked in the
running app, on the test data.

**Also fixed: the test suite's exit code.** Since the scene was added, the app's
tests ended with an error although every test passed, because
`SessionWindow.test.tsx` loaded the real scene. The counts in sections 4 and 5
are right, but the runs didn't end cleanly. They do now.

**Checked after the fixes:** the app's 6,778 tests passed and 16 were skipped,
with no error; type check, lint on the changed files, boundaries, translations
and design tokens. The Brain, libraries and server didn't change.

## 7. Docs step

**Pictures (V-18), 2026-12-29.** The README's and landing page's screens were
taken again from the running app, at two pixels per point, with the same two
runs of 17 December 2026: cal.com and the example deals. The guides had no
pictures; the one on reviewing drafts now has one.

- The landing page's "You decide" card shows "Approved by Sam Tester · Dec 29,
  2026, 6:10 PM", the record the app made when that draft was edited and approved in
  the test data. Its tags and buttons, and the README's drawn ones, have the
  app's new corners.
- `demo-digest-figures.png` was deleted, as no page used it.
- The page was checked at 1,440 and 390 px wide, and in dark at 1,440: no
  sideways scrolling and no errors.

**Text.** The guides, feature list and release notes describe the new Home,
account page, Review and approval. The steps for editing,
rejecting and approving were followed in the app. Saving to drafts wasn't tried again.

**Also corrected:** the daily review journey still called editing a draft and
saving to drafts gaps, though Phases 4.5 and 5 built them.
