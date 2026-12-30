# Decisions and owner rules

## Owner rules (standing)

- CAMEL-AI is the only agent framework.
- Built on Eigent and CAMEL-AI; `LICENSE` credits both (owner, 2026-12-17).
  No other reference to Eigent in code or docs, no upstream headers. Licence:
  Apache 2.0 (decision 9).
- Local-first; no hosted domain. Repo: `github.com/VenkataAnilKumar/NorthGTM`.
  Only the landing page in `site/` is on the web, on GitHub Pages
  (2026-12-28).
- Free and open-source dependencies only.
- Use agents and skills for multi-part work.
- Every phase: requirements → design → architecture → implementation → test →
  review, in `docs/07-implementation/phases/phase-<n>.md`; owner approves the
  first three before code (2026-12-09,
  [phase process](../../docs/07-implementation/phase-process.md)).
- Never build AI slop: no speculative code, fake data, filler or hype copy,
  unchecked doc facts, uncited agent claims, or unrun checks reported as run
  (2026-12-09; full rule in `CLAUDE.md`).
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
| 4   | Campaign = a named list of accounts in a Space; runs for it recorded against it                                 | 2026-12-09 |
| 5   | Sending: IMAP drafts folder first (person presses send), then Gmail/Graph OAuth; no ESPs, no LinkedIn           | 2026-12-09 |
| 6   | Research: self-hosted metasearch + headless browser by default; commercial search API optional, user-keyed      | 2026-12-09 |
| 7   | Data: public web by default; providers as optional user-keyed connectors; none bundled                          | 2026-12-09 |
| 8   | CRM: CSV import in Phase 3, HubSpot read-only in Phase 6; write-back after sending is stable                    | 2026-12-09 |
| 9   | Licence: keep Apache 2.0; another licence only after legal review                                               | 2026-12-09 |
| 10  | Packaging: wheels installed into bundled Python at build time; smoke test on 3 OSes                             | 2026-12-09 |
| 11  | First release: founders and small B2B sales teams                                                               | 2026-12-07 |
| 12  | Metrics: local exportable metrics view + user studies; events only opt-in, off by default                       | 2026-12-09 |
| 13  | Business model: free for now; remove credit/subscription calls (issue 37)                                       | 2026-12-09 |

Decisions 1 to 13 are made. Pricing gets a new decision when it comes up.

## Product direction (2026-12-07)

- No agent-platform feature is removed; each becomes a GTM feature. The
  mapping and phases are in `docs/05-design/platform-to-gtm-map.md`
  (proposed phase 2.5 for the GTM shell).
- Settings → Models hides the hosted-model, credits and account card in
  local-only builds (commit 387f6c3); the code stays and the card becomes
  local **Usage** in phase 2.5.

## Release decisions

- The first release is 1.0.0 and runs from source; installers come in a later
  release (owner, 2026-12-23). `installers.yml` is started by hand, on
  `main`, and makes a draft release. Publishing the draft creates the tag
  (owner, 2026-12-28).
- Release 1.1.0, the first with installers, was published 2026-12-28. Order for
  a release: `main` to the prepared commit, start **Installers** on `main`,
  publish the draft.
- To prepare a release: also set the supported version in `SECURITY.md`, and test
  an update from the last published version on Ubuntu.
- If the **Landing page** workflow fails to find its upload, start a new run. A
  rerun fails too, as the run then holds two uploads.
- The owner decides when a draft is published, then starts
  `publish-release.yml` on `main` or asks a session to start it (owner,
  2026-12-28).
- A cloud session can't push tags, and the owner changes repository settings in
  the browser.
- Phase 14 (owner, 2026-12-29): the cinematic look covers the whole app; the
  scene can be turned off in **Appearance**; the full-scene approval shows only
  when nothing is left to review; buttons are squarer, not pills.

## Engineering decisions

- Platform server API, Postgres and Redis bind to `127.0.0.1`
  (`NORTHGTM_API_BIND` to change the API), because
  `/api/v1/user/auto-login` returns a token without credentials.
- `ProviderOut` keeps returning `api_key`; the desktop app needs it.
- Fetch input guard withholds every run input except `company_domain` from
  fetched URLs; chosen over a host allowlist, which would break research.
