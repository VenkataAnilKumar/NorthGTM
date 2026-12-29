# ADR 0016: The cinematic look

- **Status:** Accepted (2026-12-29)
- **Date:** 2026-12-29
- **Deciders:** project owner
- **Scope:** the app's window frame, typefaces, radii and motion, and how Home,
  the account page and Review are laid out. Plan:
  [Phase 14](../07-implementation/phases/phase-14.md).

## Context

- `ThemeProvider` builds one theme in the browser and writes its 4,143 colour
  variables on `<html>`. Every value is final: none refers to another variable,
  so a part of the page can carry another theme's values.
- `AppShellLayout` paints the sidebar and the page from one parent. The top bar
  and rail are painted by `Layout`. A Session's own window and the start-up
  window don't use `Layout`.
- `index.css` has `* { font-family: 'Inter' }` outside any cascade layer. It
  beats every font class, so a second typeface can't be used until it goes. The
  same rule makes text marked as code show in Inter in
  54 places.
- 514 lines in 136 files under `src` set a radius with a plain Tailwind class
  rather than a design token.
- A run makes at most one review item, and `GET /gtm/review-items?run_id=`
  already returns it whatever its status.

## Decision

The phase changes the app only. The Brain, `libs`, the platform server, their
databases and the Electron main process stay as they are.

### The scene

- `src/components/Scene` draws the picture once, behind everything, in `Layout`,
  `SessionWindow` and the start-up window. It has no meaning for a screen
  reader (`alt=""`).
- **One picture and one small overlay.** The dark scene is the base. The lit
  windows and their reflection are a 262 × 269 px cut-out with soft edges, laid
  over it. Lighting the cabin shows the overlay, and the glow is a slow change of
  the overlay's opacity. So there's no second large picture to load or swap.
- Until the picture is decoded, the frame shows its base colour, `#12141b`.
- `src/store/sceneStore.ts`, not saved, holds `placement` (`frame` or `full`)
  and `lit`. A page sets them with `useScene(...)` while it's mounted; without
  one they are `frame` and dark. GTM decides `lit` from the runs it already
  polls: 3 seconds while one is running, 15 otherwise.
- The glow is set by a timer, a few times a second, on only while `lit`, the cabin is on screen
  (`IntersectionObserver` on Home's band), the page is visible and
  `prefers-reduced-motion` isn't set.

### Colours on the frame

- `src/lib/themeTokens/frame.ts` builds the NorthGTM dark theme with the
  existing engine, always from the shipped colours at the default contrast, so
  neither a custom theme nor the contrast setting can weaken V-2.
- It changes a few values for use over the picture: the three quieter ink and
  icon steps become `#d9d2cc`, the strongest `#faf7f6`, and row hover and
  selection become light at 8% and 14%.
- The result is one style rule, `[data-scene='on'] [data-frame]`, added the
  first time the scene is on. `data-scene` is on `<html>`; `data-frame` is on
  the top bar, the rail, the sidebar, and the text on a full scene or Home's
  band. Turning the scene off changes one attribute.
- New semantic tokens `frame-surface`, `frame-row-hover` and `frame-row-selected`
  stand for today's colours in every theme, and for the dark layer and light
  fills under the rule. The frame's components use them and never ask whether
  the scene is on.
- Cards on a full scene sit beside the marked text, not inside it, so they keep
  the chosen theme. Menus, popovers and tooltips are drawn at the end of the
  page (Radix portals), so they do too.
- `AppShellLayout` stops painting the parent of the sidebar and the page. The
  sidebar paints `frame-surface`, and the page its own opaque sheet. Home, the
  approval scene and **Set up GTM** use the existing `contentSurface={false}`.

### The switch

`sceneEnabled` joins `workspaceMainBackground` in `authStore`, saved the same
way, `true` when missing, so it needs no migration. A Session window already
reads that store again when the main window saves. The scene is on when
`sceneEnabled` is true and neither `(forced-colors: active)` nor
`(prefers-contrast: more)` matches.

### Typefaces

- The upstream Latin and Latin Extended files of Hedvig Letters Serif and
  Schibsted Grotesk go in `src/assets/fonts` with their licences (OFL 1.1),
  about 95 kB. That's no new package. `scripts/installer/licenses.mjs` adds the
  licences to the installer's list.
- `@fontsource/inter` stays: it covers Cyrillic, and other scripts fall to the
  system's typeface.
- `--ds-font-text` and a new `--ds-font-serif` are the only two families. For
  `ru`, `ar`, `ja`, `ko` and both `zh` languages, a `:lang()` rule sets both to
  Inter's stack. `src/i18n` already sets `lang`.
- The `*` rule becomes `font-family: inherit` in the `base` layer, so font
  classes work and children follow their parent.
- The ten Palatino `@font-face` rules, whose files don't exist, go, with
  `font-display`.

### Radii

- The reference scale gets 6. The semantic roles take the values in the design,
  with new roles `tag`, `sheet` and `circle`.
- Each plain radius class becomes a role. `check-design-token-usage.mjs` then
  fails on `rounded-sm` to `rounded-3xl`, `rounded-full` and `rounded-[…]`, so a
  new one can't come in.
- The quote highlight is a `quote` colour in the token files, with one value for
  light and one for dark, the same in every theme.

### Layouts

- The 960 px and 640 px limits are container queries on the sheet, so folding
  the sidebar or zooming counts, not the window's width. The order in the page
  is the reading order in both layouts.
- `ReviewView` (929 lines) becomes `ReviewList`, `ReviewItemPane` and
  `ReviewDecision` around one `useReviewSelection` hook. Paging, refresh,
  editing and the checks' logic stay.
- **Selection** is by item id. When the selected item leaves the list, the next
  one is selected.
- **Opening one draft:** the address gets `run`, as Playbooks has:
  `/gtm?view=review&run=<run id>`. Review reads that run's item, sets the status
  filter to the item's status, selects it, and drops `run` from the address. An
  item older than the 100 shown sits on top of the list until another is chosen.
  A deleted one leaves the first item selected.
- **After approving:** Review waits for the decision and then for the Space's
  pending list to be read again. Nothing left means the full scene; anything
  left, or a failed read, means the result in place. This is decided once, so a
  draft arriving later doesn't change the screen. The approved item is kept in
  the page's own state, not saved.
- Home reads the playbooks with `usePlaybooks()`. Its headline counts each
  account being researched once.

## Alternatives

- **Two full pictures, swapped:** 330 kB and two decoded pictures in memory, and
  a glow would still need its own layer.
- **A video or canvas scene:** a player or drawing code, more power use, and
  nothing the requirements ask for.
- **Frame colours as fixed classes:** the top bar, rail and sidebar hold shared
  buttons, tags and menus, which would each need a second version.
- **Generating the frame's rule at build time:** saves 36 ms at start, but adds
  230 kB and a second path beside the engine. It's the fallback if Home misses
  V-16.
- **The font packages:** two new dependencies for four files; V-16 says none.
- **A new endpoint for one review item:** the `run_id` filter already does it.

## Consequences

- Text marked as code, such as model names and commands, shows in a code
  typeface at last. The design system always said so; the old rule hid it.
- About 140 files change by a class name only, so this lands as a commit of its
  own that a reviewer can check by the role table.
- A new part of the frame must carry `data-frame`, or it shows the theme's
  colours over the picture. A test lists the frame's parts and checks each.
- The app grows by about 260 kB before compression.

### Tried first

In Chromium, on this development computer, outside the app:

- Building the frame's colours takes 36 ms after the first theme, and nothing
  when built again. Adding the rule to three parts of a page with 3,180 rows
  takes 6 ms, and turning it off under 1 ms. The rest of the page keeps its
  colours.
- The dark picture is 145 kB and the overlay 16 kB. Together they differ from
  the lit picture by 1.6 of 255 on average. The dark windows' edges are rough
  when enlarged, so that picture is cleaned up before it ships.
- 5 seconds of glow as a CSS animation used 7 ms of the page's main thread. That
  missed the graphics process: in the real app the animation used a whole core.
  The test stage replaced it with a timer, which uses 3.4% of one.
- In the app's compiled styles, `font-code` and `font-text` both give Inter
  today. With the `*` rule in the `base` layer, a serif title, its children, a button,
  an input and code each got the right typeface, and Japanese switched both.

Not tried: start time in the real app, Windows and macOS, and graphics cost
outside the main thread. V-5 and V-16 are measured there in the test stage.
