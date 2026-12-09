# Phase 2.5: GTM shell

**Status:** All four parts built 2026-12-08; themes, 200% zoom and keyboard
checked 2026-12-09 (three fixes; issues 66 and 67 open).
**Spec:** [platform to GTM map](../../docs/05-design/platform-to-gtm-map.md);
[roadmap](../../docs/07-implementation/roadmap.md#phase-25-gtm-shell).
**Rule:** turn, don't remove. Every agent-platform feature becomes a GTM
feature.

| Part | Scope                                                                                                     | Status           |
| ---- | --------------------------------------------------------------------------------------------------------- | ---------------- |
| A    | App rail Home opens GTM Home; Session sidebar titled **Agents**, account Sessions first; run toasts       | Built 2026-12-08 |
| B    | GTM starters on the Session home; Researcher + Writer team default; account Sessions gated in the Brain   | Built 2026-12-08 |
| C    | Settings **GTM** group (Space GTM settings, Usage); **Agent roles**; GTM defaults; Advanced Space options | Built 2026-12-08 |
| D    | Ctrl+K finds accounts, claims, drafts; account Activity list; approver prefill                            | Built 2026-12-08 |

## Where things live

- `navigateHome` opens `/gtm?view=home` on desktop; `navigateSessions` opens
  the Session surface (the GTM sidebar's **Agents** entry).
- Run toasts: `src/features/gtm/runNotifications.ts`, mounted in
  `src/routers/WorkspaceSettingsRouteLayout.tsx` (components can't import
  features).
- Send gate: `backend/app/permission_policy/account_session.py`
  (`SEND_CAPABLE_TOOL_NAMES` plus a verb rule for MCP tools), called from
  `runtime.py`; fails closed when session links can't be read. Account
  Sessions are capped at **Ask me first**; a send asks every time and its
  approval covers one call.
- Usage: `GET /gtm/spaces/{space_id}/usage` (`GtmStore.space_usage`); model
  calls and tokens aren't recorded (review log issue 30).
- Settings GTM sections reach components through `SettingsGtmContext`, filled
  by `src/pages/Settings.tsx`. Global search sources are registered in
  `src/App.tsx`.
- GTM defaults for new Spaces: localStorage `northgtm.gtm.space-defaults`.

## Open

- Issues 45 and 51 to 59 closed 2026-12-08. The Gmail MCP server is pinned to
  1.1.11 (`GMAIL_MCP_PACKAGE`); a version bump needs the send gate's Gmail
  names checked again.
- Live-data check with a model on a real machine. Not checked: screen
  reader, forced colors, reduced motion, non-default color themes.
