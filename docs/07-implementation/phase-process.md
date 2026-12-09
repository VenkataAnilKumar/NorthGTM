# How a phase is built

Status: Process · Updated: 2026-12-09

Every [roadmap](./roadmap.md) phase, and every part of a phase, goes through
six stages in order: requirements, design, architecture, implementation, test
and review. A stage ends when its output is committed. Implementation starts
only after the owner has approved the first three.

| #   | Stage          | Output                                                        | Done when                                                       |
| --- | -------------- | ------------------------------------------------------------- | --------------------------------------------------------------- |
| 1   | Requirements   | Requirements section of the phase plan; PRD and story updates | Every requirement is testable and traces to a story or decision |
| 2   | Design         | Design section of the phase plan; screen and copy changes     | Every requirement has a screen, flow or behaviour               |
| 3   | Architecture   | An ADR in `docs/architecture/`; architecture section          | Components, data, contracts and risks are named; owner approves |
| 4   | Implementation | Code and tests on the working branch, in small commits        | Every requirement is built; nothing outside the plan is built   |
| 5   | Test           | Test section of the phase plan, filled with results           | Every exit criterion has a passing check or a named gap         |
| 6   | Review         | Review-log entry; product docs, roadmap and memory updated    | Code review done; the owner accepts the phase                   |

## The phase plan

Each phase has one plan at `docs/07-implementation/phases/phase-<n>.md`, with
one section per stage. Later stages add to it; they don't rewrite earlier
sections. A change to an approved requirement, design or architecture goes
back to that stage and is approved again.

## 1. Requirements

- Start from the roadmap's goal and exit criteria for the phase, the
  [PRD](../04-specs/prd.md), the [user stories](../04-specs/user-stories.md)
  and the [decisions](./open-decisions.md) the phase depends on.
- Write each requirement so a test can prove it, with its limits as numbers.
- List what the phase doesn't do.
- An open question that blocks a requirement becomes a decision in
  [open decisions](./open-decisions.md) before the stage ends.

## 2. Design

- Read [`docs/design-system/design.md`](../design-system/design.md) and the
  [terminology contract](../product-terminology.md) before any UI work.
- Describe each screen, state (empty, loading, error, long content) and flow,
  and the exact user-facing copy.
- Reuse primitives from `src/components/ui`; name any new component and why.
- Turn, don't remove: each platform feature the phase touches keeps a GTM use
  (see the [platform to GTM map](../05-design/platform-to-gtm-map.md)).

## 3. Architecture

- Record structural choices in an ADR: context, decision, options rejected,
  consequences.
- Name the components, data stored, API and schema changes (`libs/contracts`),
  import boundaries, security and privacy effects, and failure handling.
- GTM library code reaches CAMEL-AI only through `libs/engine`.
- New dependencies must be free and open source, and are listed with why.
- The owner approves requirements, design and architecture before
  implementation starts.

## 4. Implementation

- Build only what the plan names. Work found along the way that isn't in the
  plan goes in the review log as an open issue.
- Write tests with the code. Keep commits small and verified; say in each
  what wasn't checked.
- For multi-part work, give agents disjoint files or separate worktrees.

## 5. Test

- Run the checks in `CLAUDE.md` for every area the phase touched.
- Check each exit criterion in the running app, with a real or local model
  where the phase involves research or drafting.
- For UI: light and dark themes, 200% zoom and keyboard use.
- Record each result as passed, failed or not checked, with the reason.

## 6. Review

- Review the phase's changes for correctness and against the plan
  (`/code-review`), and fix what it finds or log it.
- Remove anything that is AI slop: code no requirement needs, placeholder or
  fake data, filler or hype copy, unchecked facts in docs. The rule is in
  `CLAUDE.md`.
- Add a review-log entry: done, checked, not checked.
- Update product docs to describe only what works, the release notes, the
  roadmap status and `memory/`.
- The owner accepts the phase; then the next phase starts at requirements.
