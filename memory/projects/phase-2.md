# Phase 2: GTM-first UI (first release)

**Status:** In progress since 2026-12-07.
**Spec:** [UI build plan](../../docs/05-design/ui-build-plan.md);
[roadmap](../../docs/07-implementation/roadmap.md#phase-2-gtm-first-ui-first-release).

| Part | Scope                                                                                     | Status           |
| ---- | ----------------------------------------------------------------------------------------- | ---------------- |
| 1    | Home; app opens on Home; pending Review count in the sidebar                              | Built 2026-12-07 |
| 2    | Space GTM settings; runs, accounts and review scoped to a Space; No Space group; ADR 0002 | Built 2026-12-07 |
| 3    | Account Sessions; Researcher and Writer presets                                           | Built 2026-12-07 |
| 4    | GTM onboarding and empty states                                                           | In progress      |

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

## Open

- Should the app rail's Home open GTM Home? Today it opens Sessions. Owner's
  call.
- No in-app, real-model, theme or zoom check yet; needs the owner's machine.
