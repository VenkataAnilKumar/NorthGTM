# ADR 0002: Space GTM settings and runs without a Space

- **Status:** Accepted
- **Date:** 2026-12-07
- **Deciders:** project owner
- **Scope:** where a Space's ICP, offer, brand voice and send policy live;
  how runs and review items belong to a Space; when draft checks run again

## Context

Phase 2 Part 2 of the [UI build plan](../05-design/ui-build-plan.md) makes a
Space a GTM workspace. Before this change every run used the send policy in
its own request, and the UI sent an empty one, so every draft was checked
against the defaults. Runs and review items had no Space, so every Space
showed the same accounts.

Spaces themselves live on the platform server. GTM runs, briefs, drafts and
review items live in the Brain's GTM SQLite store. The two
[open decisions](../07-implementation/open-decisions.md) this ADR records:

1. Where Space GTM settings live (decided 2026-12-07: option C).
2. Where runs created before Space settings appear (decided 2026-12-07:
   option B).

## Decision

### 1. Settings in the GTM store, keyed by `space_id`

- One row per Space in a new `space_settings` table: `space_id` (primary
  key), the settings as JSON, a `revision` that goes up by one on each save,
  and `updated_at`.
- The schema is `SpaceSettings` in `libs/gtm`, exported as
  `libs/contracts/schemas/space-settings.schema.json`. Fields:
  - `icp.persona` (up to 200 characters), `icp.target_companies` (up to
    2,000)
  - `offer` (up to 500)
  - `brand_voice.tone` (up to 2,000), `brand_voice.example_email` (up to
    5,000)
  - `send_policy`: `max_words` 10 to 500 (default 90), `banned_phrases` (up
    to 100, each up to 200 characters; spaces collapsed, repeats dropped
    ignoring case), `human_owned_from` (default `vp`)
- A Space with nothing saved reads as the defaults, at revision 0.
- The Brain does not check that a Space exists on the platform server. It
  accepts any `space_id` of 1 to 200 letters, digits, `_`, `.`, `:` or `-`,
  starting with a letter or digit. Nor does it know a Space's state, so
  read-only (archived or legacy) Spaces are read-only in the UI only.
- Bundle export and import of these settings come later.

### 2. A nullable `space_id` on runs and review items

- `playbook_runs` and `review_items` gain a `space_id` column. The migration
  is additive: on open, the store adds the column where it is missing and
  leaves existing rows at `NULL`. Nothing is assigned to a Space silently.
- A run started with `space_id` records it on the run and its review item.
- Lists take `space_id` and `no_space`: neither returns everything,
  `space_id` returns that Space, `no_space` returns rows without a Space,
  and both return the two together.
- In a Space, the GTM screen lists the Space's accounts and, apart from
  them, a **No Space** group with **Move to** the Space. Review lists only
  the Space's items. With no Space, everything is listed as before.
- Moving is `POST /gtm/spaces/{space_id}/runs/move` with up to 500 run ids.
  It is all or nothing: an unknown id fails with 404, a run in another Space
  with 409, and runs already in the Space are left as they are.

### 3. Starting a run in a Space

- `POST /gtm/playbook-runs` takes an optional `space_id`. With it, the Brain
  loads the Space's settings and uses its send policy. Sending `send_policy`
  as well is refused, so a run's checks never disagree with its Space.
- The Space's persona and offer fill the `persona` and `angle` inputs only
  where the request leaves them empty.
- The Researcher prompt gets the ICP; the Writer prompt gets the ICP and the
  brand voice. The example email guides style and length only; the prompt
  tells the Writer never to reuse its facts, names or claims.
- The prompt version is now 2. Each run's `produced_by.context_versions`
  records `prompt` and `space_settings` as `<space_id>@<revision>`, the
  revision when the run started.
- The stored request is the effective one: it holds the send policy at the
  start. The draft's checks follow the re-check rule below, so a save during
  the run can change them.

### 4. Re-check rule

A pending draft's checks always follow its Space's current send policy:

- When a run finishes, its draft is checked against the policy saved at that
  moment, read in the same transaction. A policy saved while the run was
  researching applies.
- Saving settings checks every pending draft in the Space again, in the same
  transaction, and returns the count as `rechecked`.
- Moving runs into a Space checks their pending drafts against its policy.
- Approved and rejected items keep the checks they were decided on.
- Brand voice, ICP and offer changes affect new runs only. Drafts are not
  rewritten.

Failing checks block **Approve** as before, so a banned phrase saved in a
Space blocks approval of a pending draft that uses it.

## API

| Method and path                         | Body or query                               | Returns                                                            |
| --------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------ |
| `GET /gtm/spaces/{space_id}/settings`   | none                                        | Settings with `space_id`, `revision`, `updated_at`                 |
| `PUT /gtm/spaces/{space_id}/settings`   | `SpaceSettings`                             | Saved settings plus `rechecked`                                    |
| `POST /gtm/spaces/{space_id}/runs/move` | `{"run_ids": [...]}` (1 to 500)             | `{"space_id", "moved", "rechecked"}`; 404 unknown, 409 other Space |
| `GET /gtm/playbook-runs`                | `limit`, `space_id`, `no_space`             | Runs, each with `space_id`                                         |
| `GET /gtm/review-items`                 | `status`, `space_id`, `no_space`            | Review items, each with `space_id`                                 |
| `POST /gtm/playbook-runs`               | optional `space_id`; `send_policy` optional | The run; `space_id` with `send_policy` is refused                  |

All routes use the existing local-control check. Invalid ids and bodies get
the Brain's usual validation reply (HTTP 200 with `code` 100).

## Options considered

### Where settings live

| Option                        | For                                                  | Against                                              |
| ----------------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| A. GTM SQLite store           | Matches the built store; one transaction with drafts | Not in Workspace Bundles                             |
| B. YAML in the Space folder   | Travels with bundles and Git                         | Reload and validation on read; no shared transaction |
| C. A now, bundle export later | A's transactions; bundles later                      | Export and import still to build                     |

C was chosen. Keeping settings and drafts in one SQLite file is what lets a
save re-check pending drafts atomically.

### Runs without a Space

| Option                       | Against                                 |
| ---------------------------- | --------------------------------------- |
| A. Show in every Space       | Two Spaces would show the same accounts |
| B. No Space group with move  | One more group on the screen            |
| C. Move into the first Space | Assigns data without the user choosing  |

B was chosen.

## Consequences

- Two Spaces show different accounts and review items.
- The send policy is set once per Space; the UI no longer sends one.
- Settings are not yet in Workspace Bundles, and a deleted Space leaves its
  settings row and runs in the store.
- Pending drafts in No Space keep the checks of the policy they ran with
  until they are moved.
- The Space GTM tab is in the desktop app only; the web build has no local
  Brain.
