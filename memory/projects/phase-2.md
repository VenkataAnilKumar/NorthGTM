# Phase 2: GTM-first UI (first release)

**Status:** All four parts built 2026-12-07; exit criteria not yet verified on a real machine.
**Spec:** [UI build plan](../../docs/05-design/ui-build-plan.md);
[roadmap](../../docs/07-implementation/roadmap.md#phase-2-gtm-first-ui-first-release).

| Part | Scope                                                                                     | Status           |
| ---- | ----------------------------------------------------------------------------------------- | ---------------- |
| 1    | Home; app opens on Home; pending Review count in the sidebar                              | Built 2026-12-07 |
| 2    | Space GTM settings; runs, accounts and review scoped to a Space; No Space group; ADR 0002 | Built 2026-12-07 |
| 3    | Account Sessions; Researcher and Writer presets                                           | Built 2026-12-07 |
| 4    | GTM onboarding and empty states                                                           | Built 2026-12-07 |

## Exit criteria

- A fresh start opens on Home.
- A banned phrase set in a Space blocks approval of a draft that uses it; two
  Spaces show different accounts and review items.
- A Session started from an account page reopens from the same page.
- A new user with Ollama running reaches a draft in Review in under 15 minutes
  without leaving onboarding and Home.
- Light and dark themes, 200% zoom and keyboard checks pass.

## How it was built

- Parts 1 to 3 were built by agents in separate worktrees and merged by the
  lead. Locale JSON conflicts were resolved as a union of keys.
- Scoping rule after the merge: Home, the sidebar pending count and Review show
  the current Space's own items. No Space items appear only in the No Space
  group on Accounts and Review until moved. Space and No Space runs are
  fetched with separate 200-row limits.
- Account Sessions are linked in a `session_links` table in the GTM SQLite
  file. Researcher and Writer presets live in `src/lib/agentRolePresets.ts`
  (ids `researcher`, `writer`); the Researcher has Search only.
- Space settings: [ADR 0002](../../docs/architecture/0002-space-gtm-settings.md).

## Part 4 notes

- Setup lives on GTM Home (3 steps: model, Space basics, first research), not
  in the install-time onboarding, which runs before the Brain is ready.
- Only the status (`new`, `active`, `skipped`, `done`) is stored, in
  localStorage `northgtm.gtm.onboarding`; progress is read from real state.

## Open

- Verify the exit criteria on the owner's machine: Ollama to a draft in Review
  in under 15 minutes; light, dark, 200% zoom and keyboard.
- Drafts to C-level contacts can never be approved (nothing above C-level in
  **Write by hand from**). Owner's call: keep, or add an "off" setting.

- App rail Home opens GTM Home since Phase 2.5 (decided 2026-12-08).
- Ollama test in a CPU-only container, 2026-12-08: setup to a draft in Review
  works (3B: 1 min 46 s per run; 7B: 3 min 27 s with longer limits). Fixed
  the engine so Ollama can call tools with a structured output. Not reached:
  a brief citing live pages (container fetch blocked, issue 62) or Approve.
  Issues 60 to 64 (60 and 64 closed the same day). Themes, zoom and
  keyboard still unchecked.
- Same day, later: issue 61 closed (local limits: 30 min run, 10 min call,
  2,048 tokens, homepage opened first). 3B run against a local homepage copy:
  about 3 min, 4 of 5 claims real, all checks pass. Issue 63 open: small
  models still mix up prospect and offer. 7B not rerun.
- Issue 62 closed with owner's choice B (2026-12-08): research uses the
  Settings > General > Network Proxy value (`NORTHGTM_GTM_FETCH_PROXY`), else
  connects directly. Live 3B run on sentry.io cited the real page; draft hit
  the 2,048-token cap (issue 65, closed the same day: one retry).
