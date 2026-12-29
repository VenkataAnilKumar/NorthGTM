# Phase 14: the cinematic look

The landing page's look in the app. Plan:
[phase-14.md](../../docs/07-implementation/phases/phase-14.md).

- Started by the owner 2026-12-29, after a private six-screen mock-up.
- Owner answers 2026-12-29: the whole app takes the frame, type and shape, and
  Home, account pages, Review and Set up GTM get new layouts; the full-scene
  approval shows when nothing is left to review; the scene is on by default in
  every theme with an off switch; buttons become squarer everywhere.
- Requirements V-1 to V-18 written and reviewed 2026-12-29. Found on the way:
  white text on the picture's glow has a contrast of 3.8:1 or less, so the scene
  needs its own dark layer; the two typefaces have Latin letters only; the app
  opens at 1,440 × 810, shorter than the mock-up; `src/style/index.css` loads
  Palatino files that were never shipped.
- Requirements approved by the owner 2026-12-29.
- Design approved by the owner 2026-12-29. Nine
  screens on the private canvas "NorthGTM app redesign". A 72% dark layer keeps
  frame text at 5.2:1 over any part of the picture; Review shows one item at a
  time in three columns from 960 px; all radii move one step, not only buttons.
- Architecture approved by the owner 2026-12-29 (ADR 0016). App
  only: no Brain, server or saved-data change. Scene is one dark picture plus a
  small lit-windows overlay; frame colours are the NorthGTM dark theme applied
  to `data-frame` parts; the `* { font-family }` rule must go first.
- Built 2026-12-29, seven steps, one commit each. The guideline and its viewer
  now describe the new look.
- `:lang()` with a list of languages does nothing in the app's Chromium. Use one
  `:lang()` for each.
- Tested 2026-12-29; results in the plan's section 5. Six faults fixed, two of
  them also in 1.1.0 (weak focus marks, text fading under the pointer). V-18's new
  pictures come from the final build.
- Measure an animation's cost over all of the app's processes. The page's main
  thread showed 7 ms while the graphics process used a whole core.
- Reviewed 2026-12-29: 4 findings, in the plan's section 6, all fixed.
  All are in Review: Space switch, rejection reason, sidebar click during an
  edit, and the status filter after Open in Review.
- Read the test run's exit code, not only its counts: a stray error had made
  the app suite fail since the scene was added, with every test passing.
- Docs step done 2026-12-29: new pictures, guides, feature list and release notes
  under "Unreleased". Waiting for the owner to accept the phase.
- The README and landing page show the new look, which release 1.1.0 doesn't
  have. Merge to `main` close to the next release.
- An edit is stored with its run, not its review item: restore both to undo one
  in test data.
