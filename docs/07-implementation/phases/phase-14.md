# Phase 14 plan: the cinematic look

Status: Requirements written and reviewed 2026-12-29, waiting for owner approval · Updated: 2026-12-29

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

Not started.

## 3. Architecture

Not started.

## 4. Implementation

Not started.

## 5. Test

Not started.

## 6. Review

Not started.
