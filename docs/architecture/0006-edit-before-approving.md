# ADR 0006: Edit before approving

- **Status:** Proposed (2026-12-15)
- **Date:** 2026-12-15
- **Deciders:** project owner
- **Scope:** how a person's edit to a pending review item is stored,
  checked, shown, decided and exported. Plan:
  [Phase 4.5](../07-implementation/phases/phase-4-5.md).

## Context

A completed run stores one `PlaybookRun` as JSON in
`playbook_runs.result_json`, holding the brief and one output: `draft`,
`sequence`, `battlecard` or `launch_kit`. Its review item stores a
`ReviewItem` in `review_items.item_json`, with the checks Approve reads.
`check_output` (`libs/gtm/runner.py`) checks whichever output the run has;
`GtmStore._recheck_pending` calls it through `recheck_output` when the send
policy changes. `GtmStore.decide` approves or rejects inside one
`BEGIN IMMEDIATE` transaction. Review shows `ReviewItemView`s polled every few
seconds. The Claims cited check already fails a claim that isn't in the brief
or has no source.

## Decision

### 1. The edit lives beside the original on the run

`PlaybookRun` gains an optional `edit: OutputEdit`:

| Field                                              | Meaning                                                       |
| -------------------------------------------------- | ------------------------------------------------------------- |
| `draft` / `sequence` / `battlecard` / `launch_kit` | The edited output, same type as the original; exactly one set |
| `editor`                                           | The name from **Reviewing as**                                |
| `edited_at`                                        | When it was saved                                             |

The original fields are never written after the run completes (E-8). A save
replaces `edit`; **Discard edit** sets it to `None`. Runs stored without the
field load with `edit=None` (E-14). A helper `current_output(run)` returns the
edit when there is one, otherwise the original; `check_output` uses it, so a
save, a discard and a policy recheck all check the current version (E-6,
E-10, E-13).

### 2. What a person can change: `libs/gtm/edit.py`

The request carries only the editable fields, using the models the writers
already answer with: a new `DraftEdit` (`subject`, `body`, `claim_ids`),
`SequenceAnswer`, `BattlecardAnswer` and a `LaunchKitEdit` (`email`,
`one_pager`, `slides`). `apply_edit(run, change, editor, at, contact, policy)`:

- builds the edited output from the original with those fields replaced, so
  ids, account, contact, channel, sequence days, provenance and the
  battlecard's stored `offer` can't change (E-2, E-3);
- refuses, naming the field, a text field that is empty after trimming
  (E-15), a subject on a LinkedIn draft, a sequence that isn't 3 emails, and a
  battlecard fact section holding a claim the original section didn't
  (removal only, E-3);
- runs `check_output` on the result and returns the run with `edit` set and
  the review item's checks replaced.

Counts over a limit aren't refused here; the checks fail them (E-16). Picking
only supported claims is the form's rule; the Brain relies on Claims cited,
which fails any other claim (E-5). `discard_edit` clears `edit` and rechecks.

### 3. Revisions stop stale saves and approvals

`ReviewItem` gains `revision: int = 0`, raised by every save and discard. The
save, discard, approve and reject requests carry the revision the app last
loaded; `GtmStore` compares it inside the same `BEGIN IMMEDIATE` transaction
and refuses a mismatch with `ReviewError` (409, "changed after you opened
it"). A decided item refuses a save or discard as today's decisions do
(E-11). Approve and reject without a revision are refused, so no client
approves text it hasn't loaded.

### 4. Brain

- `GtmStore.save_edit(item_id, revision, change)` reads the item and run,
  applies `apply_edit` or `discard_edit`, and writes both rows in one
  transaction. `_recheck_pending` needs no change beyond `check_output`.
- `PUT /gtm/review-items/{id}/edit` with `{editor, revision, output}` and
  `POST /gtm/review-items/{id}/edit/discard` with `{editor, revision}` (a
  body on `DELETE` isn't reliable across clients) return the
  `ReviewItemView`. 404 for an unknown item, 409 for a decided item or a
  stale revision, 422 naming the field for an invalid edit.
- `ApproveBody` and `RejectBody` gain `revision`.
- `ReviewItemView` keeps `draft` / `sequence` / `battlecard` / `launch_kit`
  as the current version, and gains `original` (the model's output, set only
  when edited) and `edited_by` / `edited_at`. Run endpoints return
  `PlaybookRun` with `edit`, and the app shows `current_output`.
- Exports render `current_output`; the battlecard `.md` adds "Edited by
  {name} on {date}." after the approval line and escapes edited text like
  model text; the deck's **Sources** slide comes from the current slides'
  claims (E-12).

### 5. Contracts and app

`northgtm-contracts` regenerates `playbook-run` and `review-item` schemas;
`types.ts` and its key maps follow. The app's API layer gains `saveEdit` and
`discardEdit` and passes `revision` to approve and reject. The form state lives
in the review card, keyed by item id, so a poll that replaces the view
doesn't reset it.

## Options rejected

- **Edit stored on the review item.** The run is where exports, the account
  page and rechecks read the output; storing it on the item would split the
  current version across two rows.
- **Overwrite the original and keep it in an audit table.** Every reader would
  need a join to show the original, and a bug in the write path would lose
  what the model wrote.
- **A full history of saves.** Out of scope (owner decision); one field.
- **Free JSON patches.** A patch can touch ids, the contact or the stored Offer;
  explicit edit models can't.

## Risks

- **An edit can state a fact no claim supports.** The checks see claim ids,
  not meaning. "Edited by {name}" and the visible original are the safeguard,
  as the owner chose.
- **Approve and reject now need a revision.** Only this app calls them; its
  calls change in the same commit.
- **Lost unsaved text** when leaving Review, accepted in the design.
