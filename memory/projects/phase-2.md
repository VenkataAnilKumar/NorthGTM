# Phase 2: GTM-first UI (first release)

**Status:** In progress since 2026-12-07.
**Spec:** [UI build plan](../../docs/05-design/ui-build-plan.md);
[roadmap](../../docs/07-implementation/roadmap.md#phase-2-gtm-first-ui-first-release).

| Part | Scope                                                                                     | Status           |
| ---- | ----------------------------------------------------------------------------------------- | ---------------- |
| 1    | Home; app opens on Home; pending Review count in the sidebar                              | Built 2026-12-07 |
| 2    | Space GTM settings; runs, accounts and review scoped to a Space; No Space group; ADR 0002 | In progress      |
| 3    | Account Sessions; Researcher and Writer presets                                           | In progress      |
| 4    | GTM onboarding and empty states                                                           | After 1 and 2    |

## Exit criteria

- A fresh start opens on Home.
- A banned phrase set in a Space blocks approval of a draft that uses it; two
  Spaces show different accounts and review items.
- A Session started from an account page reopens from the same page.
- A new user with Ollama running reaches a draft in Review in under 15 minutes
  without leaving onboarding and Home.
- Light and dark themes, 200% zoom and keyboard checks pass.

## Notes

- Parts 1 to 3 are built by agents in separate worktrees and merged by the lead.
- Real-model and browser checks need the owner's machine.
