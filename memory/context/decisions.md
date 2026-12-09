# Decisions and owner rules

## Owner rules (standing)

- CAMEL-AI is the only agent framework.
- No reference to any project this code came from, in code or docs. The owner
  will write the NorthGTM licence (decision 9, open).
- Local-first; no hosted domain. Repo: `github.com/VenkataAnilKumar/NorthGTM`.
- Free and open-source dependencies only.
- Use agents and skills for multi-part work.
- No pull request unless the owner asks.
- Docs read like a shipping product's help centre
  ([writing rules](../../docs/writing-rules.md)); review notes live only in the
  [review log](../../docs/07-implementation/review-log.md).

## Product decisions

Full records: [open decisions](../../docs/07-implementation/open-decisions.md).

| #   | Decision                                                                                                        | Date       |
| --- | --------------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | Space GTM settings in the GTM SQLite store keyed by `space_id`; schema in `libs/contracts`; bundle export later | 2026-12-07 |
| 2   | Pre-Space GTM items show in a "No Space" group with a move action                                               | 2026-12-07 |
| 3   | Everyone lands on Home; Sessions stay in the sidebar                                                            | 2026-12-07 |
| 6   | Research: self-hosted metasearch + headless browser by default; commercial search API optional, user-keyed      | 2026-12-09 |
| 7   | Data: public web by default; providers as optional user-keyed connectors; none bundled                          | 2026-12-09 |
| 11  | First release: founders and small B2B sales teams                                                               | 2026-12-07 |

Still open: 4 (what a campaign is), 5 (sending), 8 (CRM), 9 (licence), 10 (packaging), 12 (measuring success). No
decision yet covers the business model; the app calls credit and subscription
endpoints that `server/` doesn't serve.

## Product direction (2026-12-07)

- No agent-platform feature is removed; each becomes a GTM feature. The
  mapping and phases are in `docs/05-design/platform-to-gtm-map.md`
  (proposed phase 2.5 for the GTM shell).
- Settings → Models hides the hosted-model, credits and account card in
  local-only builds (commit 387f6c3); the code stays and the card becomes
  local **Usage** in phase 2.5.

## Engineering decisions

- Platform server API, Postgres and Redis bind to `127.0.0.1`
  (`NORTHGTM_API_BIND` to change the API), because
  `/api/v1/user/auto-login` returns a token without credentials.
- `ProviderOut` keeps returning `api_key`; the desktop app needs it.
- Fetch input guard withholds every run input except `company_domain` from
  fetched URLs; chosen over a host allowlist, which would break research.
